import { getAdminAuth, getDb } from './_lib/firebase.mjs';
import { getAdminEmail } from './_lib/env.mjs';
import { getClientIp, handleError, handlePreflight, json, parseJsonBody } from './_lib/http.mjs';
import {
  enforceRateLimit,
  hashOtp,
  isValidEmail,
  safeEqualHex,
  sanitizeText,
  sha256Hex,
} from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const body = parseJsonBody(event, 4096);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const code = sanitizeText(body.code, 12).replace(/\s+/g, '');

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return json(400, { error: 'Please enter your email and a valid 6-digit code.' }, event);
    }

    const ip = getClientIp(event);
    await enforceRateLimit(`otp_verify_ip:${ip}`, 20, 15 * 60 * 1000);

    const db = getDb();
    const challengeRef = db.collection('otpChallenges').doc(sha256Hex(email).slice(0, 48));
    const expectedHash = hashOtp(email, code, 'login');
    const now = Date.now();

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(challengeRef);
      if (!snap.exists) {
        return { ok: false, status: 400, error: 'No active code found. Please request a new code.' };
      }
      const data = snap.data();
      if (data.used) {
        return { ok: false, status: 400, error: 'This code has already been used. Please request a new code.' };
      }
      if (now > (data.expiresAtMs || 0)) {
        tx.update(challengeRef, { used: true });
        return { ok: false, status: 400, error: 'This code has expired. Please request a new code.' };
      }
      if ((data.attempts || 0) >= (data.maxAttempts || 5)) {
        return { ok: false, status: 429, error: 'Too many invalid attempts. Please request a new code.' };
      }

      if (!safeEqualHex(expectedHash, data.otpHash)) {
        const nextAttempts = (data.attempts || 0) + 1;
        tx.update(challengeRef, { attempts: nextAttempts });
        const left = Math.max(0, (data.maxAttempts || 5) - nextAttempts);
        return {
          ok: false,
          status: 400,
          error:
            left > 0
              ? `Invalid code. ${left} attempt${left === 1 ? '' : 's'} remaining.`
              : 'Invalid code. Maximum attempts reached; please request a new code.',
        };
      }

      tx.update(challengeRef, {
        used: true,
        verifiedAtUtc: new Date(now).toISOString(),
      });
      return { ok: true };
    });

    if (!result.ok) {
      return json(result.status, { error: result.error }, event);
    }

    const adminAuth = getAdminAuth();
    let userRecord;
    try {
      userRecord = await adminAuth.getUserByEmail(email);
    } catch {
      userRecord = await adminAuth.createUser({
        email,
        emailVerified: true,
        displayName: email.split('@')[0],
      });
    }

    const isAdmin = Boolean(getAdminEmail() && email === getAdminEmail());
    const claims = { ...(userRecord.customClaims || {}) };
    if (isAdmin && !claims.admin) {
      claims.admin = true;
      await adminAuth.setCustomUserClaims(userRecord.uid, claims);
    }

    const nowUtc = new Date().toISOString();
    const userRef = db.collection('users').doc(userRecord.uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      await userRef.set({
        uid: userRecord.uid,
        email,
        name: userRecord.displayName || email.split('@')[0],
        photoURL: userRecord.photoURL || '',
        isAdmin,
        authProvider: 'email_otp',
        createdAtUtc: nowUtc,
        updatedAtUtc: nowUtc,
      });
    } else {
      await userRef.set(
        {
          email,
          isAdmin: isAdmin || Boolean(userSnap.data().isAdmin),
          updatedAtUtc: nowUtc,
        },
        { merge: true }
      );
    }

    const customToken = await adminAuth.createCustomToken(userRecord.uid, isAdmin ? { admin: true } : {});
    return json(200, { ok: true, customToken, isAdmin }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
