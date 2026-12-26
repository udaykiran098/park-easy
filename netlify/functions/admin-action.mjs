import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAdmin } from './_lib/http.mjs';
import { notifyUser } from './_lib/notifications.mjs';
import { sanitizeText } from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    await requireAdmin(event);
    const body = parseJsonBody(event, 4096);
    const action = sanitizeText(body.action, 40);
    const id = sanitizeText(body.id, 80);
    const note = sanitizeText(body.note, 240);
    const nowUtc = new Date().toISOString();
    const db = getDb();

    if (action === 'verify_space' || action === 'reject_space' || action === 'unverify_space') {
      const ref = db.collection('spaces').doc(id);
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'Space not found.' }, event);
      const space = snap.data();

      const statusMap = {
        verify_space: 'verified',
        reject_space: 'rejected',
        unverify_space: 'pending',
      };
      const verificationStatus = statusMap[action];
      await ref.update({
        verificationStatus,
        verificationNote: note,
        verifiedAtUtc: verificationStatus === 'verified' ? nowUtc : null,
        updatedAtUtc: nowUtc,
      });

      await notifyUser({
        userId: space.ownerId,
        email: space.ownerEmail,
        name: space.ownerName,
        type: `space_${verificationStatus}`,
        title: `Listing ${verificationStatus}: ${space.title}`,
        message:
          verificationStatus === 'verified'
            ? `Your parking space "${space.title}" is now verified and live on ParkEasy!`
            : `Your listing "${space.title}" status was updated to ${verificationStatus}.${note ? ` Note: ${note}` : ''}`,
        link: '/owner',
      });

      return json(200, { ok: true, id, verificationStatus }, event);
    }

    if (action === 'update_payout') {
      const status = sanitizeText(body.status, 40);
      if (!['demo_processing', 'demo_paid', 'demo_rejected'].includes(status)) {
        return json(400, { error: 'Invalid Demo payout status.' }, event);
      }
      const ref = db.collection('payoutRequests').doc(id);
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'Payout request not found.' }, event);
      await ref.update({ status, updatedAtUtc: nowUtc });
      return json(200, { ok: true, id, status }, event);
    }

    return json(400, { error: 'Unknown admin action.' }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
