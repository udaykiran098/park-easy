import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, requireAuth } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const scope = (event.queryStringParameters?.scope || 'driver').toLowerCase();
    const db = getDb();

    let snap;
    if (scope === 'owner') {
      snap = await db.collection('bookings').where('ownerId', '==', auth.uid).get();
    } else if (scope === 'admin') {
      if (!auth.isAdmin) return json(403, { error: 'Admin access required.' }, event);
      snap = await db.collection('bookings').get();
    } else {
      snap = await db.collection('bookings').where('driverId', '==', auth.uid).get();
    }

    const bookings = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')));

    return json(200, { ok: true, bookings }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
