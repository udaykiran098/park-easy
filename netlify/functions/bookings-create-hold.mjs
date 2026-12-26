import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import {
  ALLOWED_VEHICLES,
  calculatePrice,
  formatIst,
  getCapacityForVehicle,
  getRateForVehicle,
  HOLD_DURATION_MS,
  intervalsOverlap,
} from './_lib/pricing.mjs';
import { createPaymentOrder } from './_lib/razorpay.mjs';
import { generateBookingCode, sanitizeText } from './_lib/security.mjs';

const BLOCKING_STATUSES = ['hold', 'pending_owner', 'confirmed', 'checked_in'];

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 4096);

    const spaceId = sanitizeText(body.spaceId, 80);
    const vehicleType = sanitizeText(body.vehicleType || 'car', 20).toLowerCase();
    const vehicleNumber = sanitizeText(body.vehicleNumber || '', 24).toUpperCase();
    const startMs = Date.parse(String(body.startUtc || ''));
    const durationHours = Number(body.durationHours);

    if (!spaceId) return json(400, { error: 'Space ID is required.' }, event);
    if (!ALLOWED_VEHICLES.includes(vehicleType)) {
      return json(400, { error: 'Invalid vehicle type.' }, event);
    }
    if (!Number.isFinite(startMs) || startMs < Date.now() - 5 * 60 * 1000) {
      return json(400, { error: 'Please select a future start date and time.' }, event);
    }

    const db = getDb();
    const spaceRef = db.collection('spaces').doc(spaceId);
    const bookingRef = db.collection('bookings').doc();
    const now = Date.now();
    const holdExpiresMs = now + HOLD_DURATION_MS;
    const nowUtc = new Date(now).toISOString();
    const holdExpiresUtc = new Date(holdExpiresMs).toISOString();

    const userSnap = await db.collection('users').doc(auth.uid).get();
    const driverName = userSnap.exists ? userSnap.data().name : auth.name || auth.email || 'Driver';

    // Firestore transaction prevents double-booking and places a 5-minute atomic hold.
    const txResult = await db.runTransaction(async (tx) => {
      const spaceSnap = await tx.get(spaceRef);
      if (!spaceSnap.exists) {
        const err = new Error('Parking space not found.');
        err.statusCode = 404;
        throw err;
      }
      const space = spaceSnap.data();

      if (space.verificationStatus !== 'verified' || space.paused) {
        const err = new Error('This space is currently unavailable for booking.');
        err.statusCode = 400;
        throw err;
      }

      if (space.ownerId === auth.uid) {
        const err = new Error('You cannot book your own parking space.');
        err.statusCode = 400;
        throw err;
      }

      const capacity = getCapacityForVehicle(space, vehicleType);
      if (capacity <= 0) {
        const err = new Error(`This space does not support ${vehicleType.toUpperCase()} parking.`);
        err.statusCode = 400;
        throw err;
      }

      const rate = getRateForVehicle(space, vehicleType);
      const pricing = calculatePrice(rate, durationHours);
      const endMs = startMs + pricing.billableHours * 60 * 60 * 1000;

      // Query bookings for this space within the transaction
      const existingQuery = db.collection('bookings').where('spaceId', '==', spaceId);
      const existingSnap = await tx.get(existingQuery);

      let overlappingCount = 0;
      for (const doc of existingSnap.docs) {
        const b = doc.data();
        if (!BLOCKING_STATUSES.includes(b.status)) continue;
        if (b.vehicleType !== vehicleType) continue;
        // Expired unpaid holds do not block new drivers
        if (b.status === 'hold' && (b.holdExpiresMs || 0) <= now) continue;
        if (intervalsOverlap(startMs, endMs, b.startMs || 0, b.endMs || 0)) {
          overlappingCount++;
        }
      }

      if (overlappingCount >= capacity) {
        const err = new Error(
          'No slots available for the selected time window. Please choose another time or duration.'
        );
        err.statusCode = 409;
        throw err;
      }

      const bookingCode = generateBookingCode();
      const startUtc = new Date(startMs).toISOString();
      const endUtc = new Date(endMs).toISOString();

      const bookingDoc = {
        bookingCode,
        spaceId,
        spaceTitle: space.title || 'Parking Space',
        spaceAddress: space.address || '',
        spaceCity: space.city || '',
        spaceLat: space.lat,
        spaceLng: space.lng,
        spacePhoto: space.photos?.[0]?.url || '',
        ownerId: space.ownerId,
        ownerName: space.ownerName || 'Host',
        ownerEmail: space.ownerEmail || '',
        autoApprove: Boolean(space.autoApprove),
        driverId: auth.uid,
        driverName,
        driverEmail: (auth.email || '').toLowerCase(),
        vehicleType,
        vehicleNumber,
        startUtc,
        endUtc,
        startMs,
        endMs,
        startIst: formatIst(startUtc),
        endIst: formatIst(endUtc),
        ...pricing,
        status: 'hold',
        paymentStatus: 'awaiting_payment',
        holdExpiresMs,
        holdExpiresUtc,
        reviewed: false,
        extensions: [],
        createdAtUtc: nowUtc,
        updatedAtUtc: nowUtc,
      };

      tx.set(bookingRef, bookingDoc);
      return bookingDoc;
    });

    const paymentOrder = await createPaymentOrder({
      bookingId: bookingRef.id,
      amountInr: txResult.totalInr,
      amountPaise: txResult.totalPaise,
    });

    await bookingRef.update({
      paymentMode: paymentOrder.mode,
      paymentOrderId: paymentOrder.orderId,
      updatedAtUtc: new Date().toISOString(),
    });

    return json(
      201,
      {
        ok: true,
        bookingId: bookingRef.id,
        booking: {
          id: bookingRef.id,
          ...txResult,
          paymentMode: paymentOrder.mode,
          paymentOrderId: paymentOrder.orderId,
        },
        paymentOrder,
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
