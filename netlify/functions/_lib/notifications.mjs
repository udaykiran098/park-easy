import { getDb } from './firebase.mjs';
import { isBrevoConfigured } from './env.mjs';
import { sendBrevoEmail, wrapEmailHtml } from './brevo.mjs';

export async function notifyUser({
  userId,
  email,
  name,
  type,
  title,
  message,
  bookingId = null,
  link = '/bookings',
  sendEmail = true,
}) {
  const db = getDb();
  const nowUtc = new Date().toISOString();

  if (userId) {
    try {
      await db.collection('notifications').add({
        userId,
        type,
        title,
        message,
        bookingId,
        link,
        read: false,
        createdAtUtc: nowUtc,
      });
    } catch (err) {
      console.error('[Notify in-app error]', err?.message);
    }
  }

  if (sendEmail && email && isBrevoConfigured()) {
    try {
      await sendBrevoEmail({
        toEmail: email,
        toName: name || email,
        subject: `ParkEasy: ${title}`,
        htmlContent: wrapEmailHtml(title, [message, 'Open ParkEasy to view full details and IST timings.']),
        textContent: `${title}\n\n${message}`,
      });
    } catch {
      // Email failure must never roll back a confirmed booking or transaction.
    }
  }
}
