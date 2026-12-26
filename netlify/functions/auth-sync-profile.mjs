import { getAdminAuth, getDb } from './_lib/firebase.mjs';
import { getAdminEmail } from './_lib/env.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import { sanitizeText } from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const authUser = await requireAuth(event);
    const body = parseJsonBody(event, 4096);
    const db = getDb();
    const adminAuth = getAdminAuth();
    const nowUtc = new Date().toISOString();

    const email = (authUser.email || '').toLowerCase();
    const isAdmin = Boolean(authUser.isAdmin || (getAdminEmail() && email === getAdminEmail()));

    if (isAdmin && !authUser.admin) {
      await adminAuth.setCustomUserClaims(authUser.uid, { admin: true });
    }

    const userRef = db.collection('users').doc(authUser.uid);
    const snap = await userRef.get();
    const existing = snap.exists ? snap.data() : {};

    const profile = {
      uid: authUser.uid,
      email,
      name: sanitizeText(body.name || existing.name || authUser.name || email.split('@')[0] || 'Driver', 80),
      phone: sanitizeText(body.phone ?? existing.phone ?? '', 20),
      photoURL: sanitizeText(authUser.picture || existing.photoURL || '', 400),
      isAdmin,
      createdAtUtc: existing.createdAtUtc || nowUtc,
      updatedAtUtc: nowUtc,
    };

    await userRef.set(profile, { merge: true });

    const favSnap = await userRef.collection('favourites').get();
    const favouriteIds = favSnap.docs.map((d) => d.id);

    return json(200, { ok: true, profile, favouriteIds }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
