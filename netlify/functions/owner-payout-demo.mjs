import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';

// Status-only Demo payout request. NEVER collects or stores bank account / UPI details.
export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 2048);
    const db = getDb();

    const [bookingsSnap, payoutsSnap] = await Promise.all([
      db.collection('bookings').where('ownerId', '==', auth.uid).get(),
      db.collection('payoutRequests').where('ownerId', '==', auth.uid).get(),
    ]);

    const earnedTotal = bookingsSnap.docs
      .map((d) => d.data())
      .filter((b) => ['confirmed', 'checked_in', 'completed'].includes(b.status) && b.paymentStatus === 'paid')
      .reduce((sum, b) => sum + (Number(b.rentInr) || 0), 0);

    const requestedTotal = payoutsSnap.docs
      .map((d) => d.data())
      .filter((p) => p.status !== 'demo_rejected')
      .reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);

    const available = Math.max(0, earnedTotal - requestedTotal);
    const amountInr = Math.floor(Number(body.amountInr) || available);

    if (available <= 0) {
      return json(400, { error: 'No earnings available for a Demo payout request yet.' }, event);
    }
    if (amountInr <= 0 || amountInr > available) {
      return json(400, { error: `Amount must be between ₹1 and ₹${available}.` }, event);
    }

    const nowUtc = new Date().toISOString();
    const docRef = db.collection('payoutRequests').doc();
    const payout = {
      ownerId: auth.uid,
      ownerEmail: (auth.email || '').toLowerCase(),
      ownerName: auth.name || auth.email || 'Host',
      amountInr,
      mode: 'demo',
      status: 'demo_requested',
      note: 'Demo status-only request. No bank or UPI details collected.',
      createdAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    };

    await docRef.set(payout);
    return json(201, { ok: true, payout: { id: docRef.id, ...payout } }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
