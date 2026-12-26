import { getDb } from './_lib/firebase.mjs';
import { sendBrevoEmail, wrapEmailHtml } from './_lib/brevo.mjs';
import { getClientIp, handleError, handlePreflight, json, parseJsonBody } from './_lib/http.mjs';
import {
  enforceRateLimit,
  generateOtpCode,
  hashOtp,
  isValidEmail,
  sanitizeText,
  sha256Hex,
} from './_lib/security.mjs';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const body = parseJsonBody(event, 4096);
    const email = sanitizeText(body.email, 160).toLowerCase();

    if (!isValidEmail(email)) {
      return json(400, { error: 'Please enter a valid email address.' }, event);
    }

    const ip = getClientIp(event);
    await enforceRateLimit(`otp_send_ip:${ip}`, 10, 15 * 60 * 1000);
    await enforceRateLimit(`otp_send_email:${email}`, 5, 15 * 60 * 1000);

    const db = getDb();
    const challengeRef = db.collection('otpChallenges').doc(sha256Hex(email).slice(0, 48));
    const existing = await challengeRef.get();
    const now = Date.now();

    if (existing.exists) {
      const data = existing.data();
      const elapsed = now - (data.lastSentMs || 0);
      if (elapsed < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return json(
          429,
          { error: `Please wait ${waitSec} seconds before requesting another code.`, retryAfterSec: waitSec },
          event
        );
      }
    }

    // Secure random 6-digit code — NEVER returned, NEVER logged.
    const code = generateOtpCode();
    const otpHash = hashOtp(email, code, 'login');

    await challengeRef.set({
      emailHash: sha256Hex(email),
      otpHash,
      attempts: 0,
      maxAttempts: 5,
      used: false,
      lastSentMs: now,
      expiresAtMs: now + OTP_EXPIRY_MS,
      expiresAtUtc: new Date(now + OTP_EXPIRY_MS).toISOString(),
      updatedAtUtc: new Date(now).toISOString(),
    });

    await sendBrevoEmail({
      toEmail: email,
      toName: email.split('@')[0],
      subject: 'Your ParkEasy sign-in code',
      htmlContent: wrapEmailHtml(
        'Sign in to ParkEasy',
        [
          'Use the 6-digit verification code below to sign in to your ParkEasy account.',
          'This code expires in 5 minutes and can only be used once. Do not share it with anyone.',
        ],
        { label: 'Verification Code', value: code }
      ),
      textContent: `Your ParkEasy verification code is ${code}. It expires in 5 minutes and can only be used once.`,
    });

    return json(
      200,
      {
        ok: true,
        expiresInSec: 300,
        resendAfterSec: 60,
        message: 'A 6-digit verification code has been sent to your email.',
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
