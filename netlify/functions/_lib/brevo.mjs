import { getEnv, isBrevoConfigured } from './env.mjs';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function wrapEmailHtml(title, paragraphs = [], highlightBox = null) {
  const bodyHtml = paragraphs
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#2c4235;">${escapeHtml(p)}</p>`)
    .join('');

  const boxHtml = highlightBox
    ? `<div style="margin:20px 0;padding:18px;border-radius:12px;background:#e8f5ec;border:1px solid #c3e4cd;text-align:center;">
         <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f5132;margin-bottom:6px;">${escapeHtml(highlightBox.label)}</div>
         <div style="font-size:28px;font-weight:800;letter-spacing:0.14em;color:#14281d;font-family:monospace;">${escapeHtml(highlightBox.value)}</div>
       </div>`
    : '';

  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f5f8f6;font-family:Inter,Arial,sans-serif;color:#14281d;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #d8e4dc;border-radius:16px;overflow:hidden;">
    <div style="background:#15803d;padding:18px 24px;color:#ffffff;">
      <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">ParkEasy</div>
      <div style="font-size:12px;opacity:0.9;">Find Parking. Book in Seconds. List Your Space &amp; Earn.</div>
    </div>
    <div style="padding:26px 24px;">
      <h1 style="margin:0 0 14px;font-size:20px;color:#14281d;">${escapeHtml(title)}</h1>
      ${bodyHtml}
      ${boxHtml}
      <hr style="border:0;border-top:1px solid #e5ede8;margin:22px 0 14px;" />
      <p style="margin:0;font-size:12px;color:#647c6e;">This automated email was sent by ParkEasy. If you did not request it, you can safely ignore it.</p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendBrevoEmail({ toEmail, toName = '', subject, htmlContent, textContent }) {
  if (!isBrevoConfigured()) {
    throw new Error('Brevo email service is not configured.');
  }

  const apiKey = getEnv('BREVO_API_KEY');
  const senderEmail = getEnv('BREVO_SENDER_EMAIL');
  const senderName = getEnv('BREVO_SENDER_NAME', 'ParkEasy');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: toEmail, name: toName || toEmail }],
      subject,
      htmlContent,
      textContent,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('[Brevo API error]', res.status, errText.slice(0, 200));
    const err = new Error('Could not send email right now. Please verify Brevo sender settings and try again.');
    err.statusCode = 502;
    throw err;
  }

  return true;
}
