import { getAdminEmail, getEnv, isBrevoConfigured } from './_lib/env.mjs';
import { sendBrevoEmail, wrapEmailHtml } from './_lib/brevo.mjs';
import { getClientIp, handleError, handlePreflight, json, parseJsonBody } from './_lib/http.mjs';
import { enforceRateLimit, isValidEmail, sanitizeText } from './_lib/security.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const ip = getClientIp(event);
    await enforceRateLimit(`contact:${ip}`, 5, 10 * 60 * 1000);

    const body = parseJsonBody(event, 16000);
    const name = sanitizeText(body.name, 80);
    const email = sanitizeText(body.email, 120).toLowerCase();
    const topic = sanitizeText(body.topic, 80) || 'General inquiry';
    const message = sanitizeText(body.message, 2000);

    if (name.length < 2 || !isValidEmail(email) || message.length < 10) {
      return json(
        400,
        { error: 'Please provide your name, a valid email address, and a message of at least 10 characters.' },
        event
      );
    }

    if (!isBrevoConfigured()) {
      return json(503, { error: 'Email delivery is not configured yet.' }, event);
    }

    const recipient = getAdminEmail() || getEnv('BREVO_SENDER_EMAIL');
    await sendBrevoEmail({
      toEmail: recipient,
      toName: 'ParkEasy Admin',
      subject: `[ParkEasy Contact] ${topic} — ${name}`,
      htmlContent: wrapEmailHtml(`New Contact Inquiry: ${topic}`, [
        `From: ${name} (${email})`,
        `Topic: ${topic}`,
        message,
      ]),
      textContent: `From: ${name} (${email})\nTopic: ${topic}\n\n${message}`,
    });

    return json(200, { ok: true, message: 'Message sent successfully.' }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
