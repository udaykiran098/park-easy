import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import { sanitizeText } from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 4096);
    const bookingId = sanitizeText(body.bookingId, 80);
    const rating = Math.round(Number(body.rating));
    const comment = sanitizeText(body.comment, 600);

    if (!bookingId || rating < 1 || rating > 5) {
      return json(400, { error: 'Provide a booking ID and a rating from 1 to 5.' }, event);
    }

    const db = getDb();
    const bookingRef = db.collection('bookings').doc(bookingId);
    const reviewRef = db.collection('reviews').doc(bookingId);
    const nowUtc = new Date().toISOString();

    await db.runTransaction(async (tx) => {
      const bSnap = await tx.get(bookingRef);
      if (!bSnap.exists) {
        const err = new Error('Booking not found.');
        err.statusCode = 404;
        throw err;
      }
      const b = bSnap.data();
      if (b.driverId !== auth.uid) {
        const err = new Error('Only the driver of this booking can leave a review.');
        err.statusCode = 403;
        throw err;
      }
      if (b.status !== 'completed') {
        const err = new Error('Reviews can only be submitted after booking completion.');
        err.statusCode = 400;
        throw err;
      }
      if (b.reviewed) {
        const err = new Error('You have already reviewed this booking.');
        err.statusCode = 409;
        throw err;
      }

      const spaceRef = db.collection('spaces').doc(b.spaceId);
      const sSnap = await tx.get(spaceRef);
      if (!sSnap.exists) {
        const err = new Error('Space not found.');
        err.statusCode = 404;
        throw err;
      }
      const s = sSnap.data();
      const ratingCount = (s.ratingCount || 0) + 1;
      const ratingSum = (s.ratingSum || 0) + rating;
      const ratingAvg = Number((ratingSum / ratingCount).toFixed(2));

      tx.set(reviewRef, {
        bookingId,
        spaceId: b.spaceId,
        driverId: auth.uid,
        driverName: b.driverName || 'Driver',
        rating,
        comment,
        createdAtUtc: nowUtc,
      });
      tx.update(bookingRef, { reviewed: true, updatedAtUtc: nowUtc });
      tx.update(spaceRef, { ratingCount, ratingSum, ratingAvg, updatedAtUtc: nowUtc });
    });

    return json(201, { ok: true, message: 'Thank you for your review!' }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
