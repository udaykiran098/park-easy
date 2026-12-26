import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 2048);
    const spaceId = String(body.spaceId || '').trim();
    if (!spaceId) return json(400, { error: 'Space ID is required.' }, event);

    const db = getDb();
    const favRef = db.collection('users').doc(auth.uid).collection('favourites').doc(spaceId);
    const snap = await favRef.get();

    if (snap.exists) {
      await favRef.delete();
      return json(200, { ok: true, saved: false, spaceId }, event);
    }

    await favRef.set({ spaceId, createdAtUtc: new Date().toISOString() });
    return json(200, { ok: true, saved: true, spaceId }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
