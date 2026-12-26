import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;

  try {
    const auth = await requireAuth(event);
    const db = getDb();

    if (event.httpMethod === 'GET') {
      const snap = await db.collection('notifications').where('userId', '==', auth.uid).get();
      const notifications = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')))
        .slice(0, 40);
      const unreadCount = notifications.filter((n) => !n.read).length;
      return json(200, { ok: true, notifications, unreadCount }, event);
    }

    if (event.httpMethod === 'POST') {
      const body = parseJsonBody(event, 2048);
      if (body.markAll) {
        const snap = await db
          .collection('notifications')
          .where('userId', '==', auth.uid)
          .where('read', '==', false)
          .get();
        const batch = db.batch();
        snap.docs.forEach((d) => batch.update(d.ref, { read: true }));
        await batch.commit();
        return json(200, { ok: true }, event);
      }
      if (body.id) {
        const ref = db.collection('notifications').doc(String(body.id));
        const doc = await ref.get();
        if (doc.exists && doc.data().userId === auth.uid) {
          await ref.update({ read: true });
        }
        return json(200, { ok: true }, event);
      }
      return json(400, { error: 'Specify id or markAll.' }, event);
    }

    return json(405, { error: 'Method not allowed.' }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
