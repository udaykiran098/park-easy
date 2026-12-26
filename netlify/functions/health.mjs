import { handlePreflight, json } from './_lib/http.mjs';
import { isBrevoConfigured, isCloudinaryConfigured, isRazorpayConfigured } from './_lib/env.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;

  return json(
    200,
    {
      ok: true,
      serverTimeUtc: new Date().toISOString(),
      modes: {
        photo: isCloudinaryConfigured() ? 'cloudinary' : 'demo',
        payment: isRazorpayConfigured() ? 'razorpay_test' : 'demo',
        email: isBrevoConfigured() ? 'brevo' : 'unconfigured',
      },
    },
    event
  );
}
