import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import { issueRefund, verifyRazorpayPaymentSignature } from './_lib/razorpay.mjs';
import { safeEqualHex, signDemoPaymentToken } from './_lib/security.mjs';
import { notifyUser } from './_lib/notifications.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 8192);
    const bookingId = String(body.bookingId || '').trim();
    const orderId = String(body.orderId || '').trim();
    const paymentId = String(body.paymentId || '').trim();
    const signature = String(body.signature || '').trim();
    const demoOutcome = String(body.demoOutcome || 'paid').trim();

    if (!bookingId || !orderId) {
      return json(400, { error: 'Booking ID and order ID are required.' }, event);
    }

    const db = getDb();
    const ref = db.collection('bookings').doc(bookingId);
    const snap = await ref.get();
    if (!snap.exists) return json(404, { error: 'Booking not found.' }, event);
    const booking = snap.data();

    if (booking.driverId !== auth.uid && !auth.isAdmin) {
      return json(403, { error: 'You cannot verify another user’s booking.' }, event);
    }

    if (booking.paymentOrderId !== orderId) {
      return json(400, { error: 'Payment order ID does not match this booking.' }, event);
    }

    if (booking.status === 'confirmed' || booking.status === 'pending_owner') {
      return json(200, { ok: true, alreadyVerified: true, booking: { id: snap.id, ...booking } }, event);
    }

    const now = Date.now();
    const nowUtc = new Date(now).toISOString();

    // Verify signature (Demo HMAC or Razorpay HMAC-SHA256)
    let verified = false;
    let isDeclined = false;

    if (booking.paymentMode === 'demo') {
      if (demoOutcome === 'declined') {
        const expected = signDemoPaymentToken({
          bookingId,
          orderId,
          amountInr: booking.totalInr,
          status: 'declined',
        });
        verified = safeEqualHex(expected, signature);
        isDeclined = true;
      } else {
        const expected = signDemoPaymentToken({
          bookingId,
          orderId,
          amountInr: booking.totalInr,
          status: 'paid',
        });
        verified = safeEqualHex(expected, signature);
      }
    } else {
      if (Number(body.amountPaise) !== booking.totalPaise) {
        return json(400, { error: 'Payment amount mismatch.' }, event);
      }
      verified = verifyRazorpayPaymentSignature({ orderId, paymentId, signature });
    }

    if (!verified) {
      return json(400, { error: 'Payment signature verification failed.' }, event);
    }

    // Handle declined demo payment -> immediate test/demo refund status
    if (isDeclined) {
      const refund = await issueRefund({
        paymentMode: booking.paymentMode,
        paymentId: `demo_pay_${Date.now()}`,
        amountPaise: booking.totalPaise,
        reason: 'Payment declined in demo checkout',
      });
      await ref.update({
        status: 'payment_failed',
        paymentStatus: 'refunded',
        refundId: refund.refundId,
        refundReason: refund.reason,
        updatedAtUtc: nowUtc,
      });
      return json(
        200,
        {
          ok: true,
          status: 'payment_failed',
          refund,
          message: 'Payment was declined and automatically marked refunded (Demo).',
        },
        event
      );
    }

    // Late payment after 5-min hold expired -> auto refund in test/demo mode
    if (booking.status === 'hold' && (booking.holdExpiresMs || 0) <= now) {
      const refund = await issueRefund({
        paymentMode: booking.paymentMode,
        paymentId: paymentId || `demo_pay_${Date.now()}`,
        amountPaise: booking.totalPaise,
        reason: 'Late payment after 5-minute slot hold expired',
      });
      await ref.update({
        status: 'expired_refunded',
        paymentStatus: 'refunded',
        paymentId: paymentId || `demo_pay_${Date.now()}`,
        refundId: refund.refundId,
        refundReason: refund.reason,
        updatedAtUtc: nowUtc,
      });
      await notifyUser({
        userId: booking.driverId,
        email: booking.driverEmail,
        name: booking.driverName,
        type: 'booking_refunded',
        title: `Hold expired — refund issued (${booking.bookingCode})`,
        message: `Your payment arrived after the 5-minute hold expired for "${booking.spaceTitle}". A full ${booking.paymentMode === 'demo' ? 'Demo' : 'test'} refund (${refund.refundId}) of ₹${booking.totalInr} has been initiated.`,
        bookingId,
      });
      return json(
        409,
        {
          ok: false,
          status: 'expired_refunded',
          refund,
          error: `Your 5-minute hold expired before payment completed. A full refund (${refund.refundId}) was issued.`,
        },
        event
      );
    }

    const nextStatus = booking.autoApprove ? 'confirmed' : 'pending_owner';
    const finalPaymentId = paymentId || `demo_pay_${Date.now()}`;

    await ref.update({
      status: nextStatus,
      paymentStatus: 'paid',
      paymentId: finalPaymentId,
      paidAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    });

    await notifyUser({
      userId: booking.driverId,
      email: booking.driverEmail,
      name: booking.driverName,
      type: nextStatus === 'confirmed' ? 'booking_confirmed' : 'booking_pending',
      title:
        nextStatus === 'confirmed'
          ? `Booking confirmed (${booking.bookingCode})`
          : `Booking awaiting host approval (${booking.bookingCode})`,
      message: `${booking.spaceTitle} from ${booking.startIst} to ${booking.endIst}. Total paid: ₹${booking.totalInr} (Rent ₹${booking.rentInr} + ₹${booking.platformFeeInr} fee).`,
      bookingId,
    });

    await notifyUser({
      userId: booking.ownerId,
      email: booking.ownerEmail,
      name: booking.ownerName,
      type: 'owner_new_booking',
      title: `New booking for ${booking.spaceTitle} (${booking.bookingCode})`,
      message: `${booking.driverName} booked ${booking.vehicleType.toUpperCase()} parking from ${booking.startIst} to ${booking.endIst} (₹${booking.rentInr} rent). Status: ${nextStatus === 'confirmed' ? 'Confirmed (auto-approved)' : 'Action required: Accept or Decline'}.`,
      bookingId,
      link: '/owner',
    });

    return json(
      200,
      {
        ok: true,
        status: nextStatus,
        booking: {
          id: snap.id,
          ...booking,
          status: nextStatus,
          paymentStatus: 'paid',
          paymentId: finalPaymentId,
          paidAtUtc: nowUtc,
        },
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
