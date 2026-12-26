import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import {
  formatIst,
  FREE_CANCEL_WINDOW_MS,
  getCapacityForVehicle,
  getRateForVehicle,
  intervalsOverlap,
} from './_lib/pricing.mjs';
import { issueRefund } from './_lib/razorpay.mjs';
import { notifyUser } from './_lib/notifications.mjs';
import { sanitizeText } from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 4096);
    const bookingId = sanitizeText(body.bookingId, 80);
    const action = sanitizeText(body.action, 40);
    const codeInput = sanitizeText(body.bookingCode, 20).toUpperCase();
    const extraHours = Math.floor(Number(body.extraHours) || 0);

    if (!bookingId || !action) {
      return json(400, { error: 'Booking ID and action are required.' }, event);
    }

    const db = getDb();
    const ref = db.collection('bookings').doc(bookingId);
    const snap = await ref.get();
    if (!snap.exists) return json(404, { error: 'Booking not found.' }, event);
    const booking = snap.data();
    const now = Date.now();
    const nowUtc = new Date(now).toISOString();

    const isOwner = booking.ownerId === auth.uid || auth.isAdmin;
    const isDriver = booking.driverId === auth.uid || auth.isAdmin;

    if (action === 'owner_accept') {
      if (!isOwner) return json(403, { error: 'Owner permission required.' }, event);
      if (booking.status !== 'pending_owner') {
        return json(400, { error: 'Only pending bookings can be accepted.' }, event);
      }
      await ref.update({ status: 'confirmed', acceptedAtUtc: nowUtc, updatedAtUtc: nowUtc });
      await notifyUser({
        userId: booking.driverId,
        email: booking.driverEmail,
        name: booking.driverName,
        type: 'booking_confirmed',
        title: `Booking accepted (${booking.bookingCode})`,
        message: `${booking.ownerName} accepted your booking at "${booking.spaceTitle}" (${booking.startIst} – ${booking.endIst}).`,
        bookingId,
      });
      return json(200, { ok: true, status: 'confirmed' }, event);
    }

    if (action === 'owner_decline') {
      if (!isOwner) return json(403, { error: 'Owner permission required.' }, event);
      if (!['pending_owner', 'confirmed'].includes(booking.status)) {
        return json(400, { error: 'This booking cannot be declined now.' }, event);
      }
      const refund = await issueRefund({
        paymentMode: booking.paymentMode || 'demo',
        paymentId: booking.paymentId,
        amountPaise: booking.totalPaise,
        reason: 'Declined by space owner',
      });
      await ref.update({
        status: 'declined_refunded',
        paymentStatus: 'refunded',
        refundId: refund.refundId,
        refundReason: refund.reason,
        updatedAtUtc: nowUtc,
      });
      await notifyUser({
        userId: booking.driverId,
        email: booking.driverEmail,
        name: booking.driverName,
        type: 'booking_declined',
        title: `Booking declined & refunded (${booking.bookingCode})`,
        message: `Your request for "${booking.spaceTitle}" was declined. A full refund of ₹${booking.totalInr} (${refund.refundId}) has been initiated.`,
        bookingId,
      });
      return json(200, { ok: true, status: 'declined_refunded', refund }, event);
    }

    if (action === 'owner_checkin') {
      if (!isOwner) return json(403, { error: 'Owner permission required.' }, event);
      if (booking.status !== 'confirmed') {
        return json(400, { error: 'Only confirmed bookings can be checked in.' }, event);
      }
      if (!codeInput || codeInput !== String(booking.bookingCode || '').toUpperCase()) {
        return json(400, { error: 'Booking code does not match. Ask the driver for their PE- code.' }, event);
      }
      await ref.update({ status: 'checked_in', checkedInAtUtc: nowUtc, updatedAtUtc: nowUtc });
      await notifyUser({
        userId: booking.driverId,
        email: booking.driverEmail,
        name: booking.driverName,
        type: 'checked_in',
        title: `Checked in (${booking.bookingCode})`,
        message: `You have checked in at "${booking.spaceTitle}". Have a safe stay!`,
        bookingId,
        sendEmail: false,
      });
      return json(200, { ok: true, status: 'checked_in' }, event);
    }

    if (action === 'owner_complete') {
      if (!isOwner) return json(403, { error: 'Owner permission required.' }, event);
      if (!['confirmed', 'checked_in'].includes(booking.status)) {
        return json(400, { error: 'Only confirmed or checked-in bookings can be completed.' }, event);
      }
      await ref.update({ status: 'completed', completedAtUtc: nowUtc, updatedAtUtc: nowUtc });
      await notifyUser({
        userId: booking.driverId,
        email: booking.driverEmail,
        name: booking.driverName,
        type: 'booking_completed',
        title: `Booking completed (${booking.bookingCode})`,
        message: `Thanks for parking at "${booking.spaceTitle}". Share an honest review in My Bookings!`,
        bookingId,
      });
      return json(200, { ok: true, status: 'completed' }, event);
    }

    if (action === 'driver_cancel') {
      if (!isDriver) return json(403, { error: 'Driver permission required.' }, event);
      if (!['hold', 'pending_owner', 'confirmed'].includes(booking.status)) {
        return json(400, { error: 'This booking can no longer be cancelled.' }, event);
      }
      const msUntilStart = (booking.startMs || 0) - now;
      const isFreeCancel = booking.status === 'hold' || msUntilStart >= FREE_CANCEL_WINDOW_MS;

      let refund = null;
      if (booking.paymentStatus === 'paid' && isFreeCancel) {
        refund = await issueRefund({
          paymentMode: booking.paymentMode || 'demo',
          paymentId: booking.paymentId,
          amountPaise: booking.totalPaise,
          reason: 'Driver free cancellation (>= 1h before start)',
        });
      }

      await ref.update({
        status: 'cancelled',
        paymentStatus: refund ? 'refunded' : booking.paymentStatus === 'paid' ? 'no_refund_late_cancel' : 'cancelled',
        refundId: refund?.refundId || null,
        cancelledAtUtc: nowUtc,
        freeCancellation: isFreeCancel,
        updatedAtUtc: nowUtc,
      });

      await notifyUser({
        userId: booking.ownerId,
        email: booking.ownerEmail,
        name: booking.ownerName,
        type: 'booking_cancelled',
        title: `Booking cancelled (${booking.bookingCode})`,
        message: `${booking.driverName} cancelled their booking at "${booking.spaceTitle}" (${booking.startIst}).`,
        bookingId,
        link: '/owner',
      });

      return json(
        200,
        {
          ok: true,
          status: 'cancelled',
          freeCancellation: isFreeCancel,
          refund,
          message: isFreeCancel
            ? refund
              ? `Booking cancelled. Full refund (${refund.refundId}) of ₹${booking.totalInr} initiated.`
              : 'Hold released.'
            : 'Booking cancelled within 1 hour of start time. Per policy, this cancellation is non-refundable.',
        },
        event
      );
    }

    if (action === 'driver_extend') {
      if (!isDriver) return json(403, { error: 'Driver permission required.' }, event);
      if (!['confirmed', 'checked_in'].includes(booking.status)) {
        return json(400, { error: 'Only confirmed or checked-in bookings can be extended.' }, event);
      }
      if (extraHours < 1 || extraHours > 24) {
        return json(400, { error: 'Extension must be between 1 and 24 hours.' }, event);
      }

      const spaceRef = db.collection('spaces').doc(booking.spaceId);
      const extResult = await db.runTransaction(async (tx) => {
        const bSnap = await tx.get(ref);
        const sSnap = await tx.get(spaceRef);
        const bData = bSnap.data();
        const sData = sSnap.data();

        const oldEndMs = bData.endMs;
        const newEndMs = oldEndMs + extraHours * 60 * 60 * 1000;
        const cap = getCapacityForVehicle(sData, bData.vehicleType);

        const qSnap = await tx.get(db.collection('bookings').where('spaceId', '==', bData.spaceId));
        let conflicts = 0;
        for (const d of qSnap.docs) {
          if (d.id === bookingId) continue;
          const other = d.data();
          if (!['hold', 'pending_owner', 'confirmed', 'checked_in'].includes(other.status)) continue;
          if (other.vehicleType !== bData.vehicleType) continue;
          if (other.status === 'hold' && (other.holdExpiresMs || 0) <= now) continue;
          if (intervalsOverlap(oldEndMs, newEndMs, other.startMs || 0, other.endMs || 0)) {
            conflicts++;
          }
        }
        if (conflicts >= cap) {
          const err = new Error('Cannot extend: the next slot is already booked.');
          err.statusCode = 409;
          throw err;
        }

        const rate = bData.hourlyRateInr || getRateForVehicle(sData, bData.vehicleType);
        const extraRent = rate * extraHours;
        const newEndUtc = new Date(newEndMs).toISOString();
        const newEndIst = formatIst(newEndUtc);
        const extensions = [
          ...(Array.isArray(bData.extensions) ? bData.extensions : []),
          { extraHours, extraRentInr: extraRent, mode: bData.paymentMode || 'demo', addedAtUtc: nowUtc },
        ];

        tx.update(ref, {
          endMs: newEndMs,
          endUtc: newEndUtc,
          endIst: newEndIst,
          billableHours: (bData.billableHours || 0) + extraHours,
          rentInr: (bData.rentInr || 0) + extraRent,
          totalInr: (bData.totalInr || 0) + extraRent,
          totalPaise: ((bData.totalInr || 0) + extraRent) * 100,
          extensions,
          updatedAtUtc: nowUtc,
        });

        return { newEndUtc, newEndIst, extraRent, newTotalInr: (bData.totalInr || 0) + extraRent };
      });

      await notifyUser({
        userId: booking.ownerId,
        email: booking.ownerEmail,
        name: booking.ownerName,
        type: 'booking_extended',
        title: `Booking extended (${booking.bookingCode})`,
        message: `${booking.driverName} extended "${booking.spaceTitle}" by +${extraHours}h until ${extResult.newEndIst} (+₹${extResult.extraRent}).`,
        bookingId,
        link: '/owner',
      });

      return json(200, { ok: true, ...extResult }, event);
    }

    return json(400, { error: 'Unknown booking action.' }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
