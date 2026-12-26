import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, requireAdmin } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    await requireAdmin(event);
    const db = getDb();

    const [spacesSnap, usersSnap, bookingsSnap, payoutsSnap] = await Promise.all([
      db.collection('spaces').get(),
      db.collection('users').get(),
      db.collection('bookings').get(),
      db.collection('payoutRequests').get(),
    ]);

    const byNewest = (a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || ''));

    return json(
      200,
      {
        ok: true,
        spaces: spacesSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest),
        users: usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest),
        bookings: bookingsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest),
        payouts: payoutsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest),
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
