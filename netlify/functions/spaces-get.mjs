import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, optionalAuth } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const id = (event.queryStringParameters?.id || '').trim();
    if (!id) return json(400, { error: 'Space ID is required.' }, event);

    const db = getDb();
    const doc = await db.collection('spaces').doc(id).get();
    if (!doc.exists) return json(404, { error: 'Parking space not found.' }, event);

    const space = { id: doc.id, ...doc.data() };
    const auth = await optionalAuth(event);
    const isOwnerOrAdmin = auth && (auth.uid === space.ownerId || auth.isAdmin);

    if ((space.verificationStatus !== 'verified' || space.paused) && !isOwnerOrAdmin) {
      return json(404, { error: 'This parking space is not currently available.' }, event);
    }

    const revSnap = await db.collection('reviews').where('spaceId', '==', id).get();
    const reviews = revSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')));

    return json(200, { ok: true, space, reviews }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
