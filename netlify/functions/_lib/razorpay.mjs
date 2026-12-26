import crypto from 'node:crypto';
import { getEnv, isRazorpayConfigured } from './env.mjs';
import { safeEqualHex, signDemoPaymentToken } from './security.mjs';

function getAuthHeader() {
  const id = getEnv('RAZORPAY_KEY_ID');
  const secret = getEnv('RAZORPAY_KEY_SECRET');
  return `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`;
}

export async function createPaymentOrder({ bookingId, amountInr, amountPaise }) {
  if (!isRazorpayConfigured()) {
    const orderId = `demo_order_${bookingId.slice(0, 12)}_${Date.now()}`;
    return {
      mode: 'demo',
      orderId,
      amountInr,
      amountPaise,
      currency: 'INR',
      keyId: null,
      demoConfirmToken: signDemoPaymentToken({
        bookingId,
        orderId,
        amountInr,
        status: 'paid',
      }),
      demoDeclineToken: signDemoPaymentToken({
        bookingId,
        orderId,
        amountInr,
        status: 'declined',
      }),
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: bookingId.slice(0, 40),
      notes: { bookingId, platform: 'ParkEasy' },
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    console.error('[Razorpay order error]', res.status, txt.slice(0, 200));
    const err = new Error('Could not create payment order. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  const order = await res.json();
  return {
    mode: 'razorpay_test',
    orderId: order.id,
    amountInr,
    amountPaise: order.amount,
    currency: order.currency || 'INR',
    keyId: getEnv('RAZORPAY_KEY_ID'),
  };
}

export function verifyRazorpayPaymentSignature({ orderId, paymentId, signature }) {
  const secret = getEnv('RAZORPAY_KEY_SECRET');
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqualHex(expected, signature);
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const secret = getEnv('RAZORPAY_WEBHOOK_SECRET');
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

export async function issueRefund({ paymentMode, paymentId, amountPaise, reason }) {
  if (paymentMode === 'demo' || !isRazorpayConfigured() || !paymentId) {
    return {
      refunded: true,
      refundId: `demo_rfnd_${Date.now()}`,
      mode: 'demo',
      reason,
    };
  }

  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      notes: { reason: String(reason || 'ParkEasy automated refund').slice(0, 120) },
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    console.error('[Razorpay refund error]', res.status, txt.slice(0, 200));
    return { refunded: false, refundId: null, mode: 'razorpay_test', reason };
  }

  const data = await res.json();
  return { refunded: true, refundId: data.id, mode: 'razorpay_test', reason };
}
