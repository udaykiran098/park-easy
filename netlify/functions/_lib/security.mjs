import crypto from 'node:crypto';
import { getEnv } from './env.mjs';
import { getDb } from './firebase.mjs';

function getOtpSecret() {
  const secret = getEnv('OTP_HMAC_SECRET');
  if (!secret || secret.length < 16) {
    throw new Error('OTP_HMAC_SECRET is missing or too short on the server.');
  }
  return secret;
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function hashOtp(email, code, purpose = 'login') {
  const normalized = `${purpose}:${String(email).toLowerCase().trim()}:${String(code).trim()}`;
  return crypto.createHmac('sha256', getOtpSecret()).update(normalized).digest('hex');
}

export function signDemoPaymentToken({ bookingId, orderId, amountInr, status }) {
  const payload = `${bookingId}:${orderId}:${amountInr}:${status}`;
  return crypto.createHmac('sha256', getOtpSecret()).update(`demo_pay:${payload}`).digest('hex');
}

export function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeText(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function generateBookingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `PE-${out}`;
}

export async function enforceRateLimit(key, maxRequests, windowMs) {
  const db = getDb();
  const docRef = db.collection('rateLimits').doc(sha256Hex(key).slice(0, 40));
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() : null;
    if (!data || now - (data.windowStartMs || 0) >= windowMs) {
      tx.set(docRef, {
        windowStartMs: now,
        count: 1,
        expiresAtUtc: new Date(now + windowMs).toISOString(),
      });
      return;
    }
    if ((data.count || 0) >= maxRequests) {
      const waitSec = Math.max(1, Math.ceil((windowMs - (now - data.windowStartMs)) / 1000));
      const err = new Error(`Too many requests. Please try again in ${waitSec} seconds.`);
      err.statusCode = 429;
      throw err;
    }
    tx.update(docRef, { count: (data.count || 0) + 1 });
  });
}
