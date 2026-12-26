// Razorpay Webhook Backup endpoint (server-to-server idempotent confirmation / late-payment refund)
import { getDb } from './_lib/firebase.mjs';
import { json } from './_lib/http.mjs';
import { issueRefund, verifyRazorpayWebhookSignature } from './_lib/razorpay.mjs';
import { notifyUser } from './_lib/notifications.mjs';

export async function handler(event) {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf8')
    : event.body || '';
  const sig = event.headers['x-razorpay-signature'] || event.headers['X-Razorpay-Signature'] || '';

  if (!verifyRazorpayWebhookSignature(rawBody, sig)) {
    return json(401, { error: 'Invalid webhook signature.' }, event);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { error: 'Invalid JSON.' }, event);
  }

  const eventType = payload?.event;
  if (eventType !== 'payment.captured' && eventType !== 'order.paid') {
    return json(200, { ok: true, ignored: true }, event);
  }

  const payment = payload?.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;
  const amountPaise = Number(payment?.amount || 0);

  if (!orderId) return json(200, { ok: true, ignored: true }, event);

  const db = getDb();
  const snap = await db.collection('bookings').where('paymentOrderId', '==', orderId).limit(1).get();
  if (snap.empty) return json(200, { ok: true, ignored: true }, event);

  const doc = snap.docs[0];
  const booking = doc.data();
  const now = Date.now();
  const nowUtc = new Date(now).toISOString();

  // Already confirmed or refunded -> idempotent no-op
  if (['confirmed', 'pending_owner', 'checked_in', 'completed', 'expired_refunded'].includes(booking.status)) {
    return json(200, { ok: true, idempotent: true }, event);
  }

  if (amountPaise !== booking.totalPaise) {
    const refund = await issueRefund({
      paymentMode: 'razorpay_test',
      paymentId,
      amountPaise,
      reason: 'Webhook detected amount mismatch',
    });
    await doc.ref.update({
      status: 'expired_refunded',
      paymentStatus: 'refunded',
      paymentId,
      refundId: refund.refundId,
      updatedAtUtc: nowUtc,
    });
    return json(200, { ok: true, refunded: true }, event);
  }

  if (booking.status === 'hold' && (booking.holdExpiresMs || 0) <= now) {
    const refund = await issueRefund({
      paymentMode: 'razorpay_test',
      paymentId,
      amountPaise: booking.totalPaise,
      reason: 'Webhook: late payment after 5-minute hold expired',
    });
    await doc.ref.update({
      status: 'expired_refunded',
      paymentStatus: 'refunded',
      paymentId,
      refundId: refund.refundId,
      updatedAtUtc: nowUtc,
    });
    await notifyUser({
      userId: booking.driverId,
      email: booking.driverEmail,
      name: booking.driverName,
      type: 'booking_refunded',
      title: `Late payment refunded (${booking.bookingCode})`,
      message: `Your payment reached us after the 5-minute hold expired. Refund ID: ${refund.refundId}.`,
      bookingId: doc.id,
    });
    return json(200, { ok: true, refunded: true }, event);
  }

  const nextStatus = booking.autoApprove ? 'confirmed' : 'pending_owner';
  await doc.ref.update({
    status: nextStatus,
    paymentStatus: 'paid',
    paymentId,
    paidAtUtc: nowUtc,
    confirmedByWebhook: true,
    updatedAtUtc: nowUtc,
  });

  return json(200, { ok: true, status: nextStatus }, event);
}
