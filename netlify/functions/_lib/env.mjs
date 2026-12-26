// Server-side environment accessor for Netlify Functions and Node scripts.
// Never import this file from frontend src/ code.

export function getEnv(name, fallback = '') {
  const val = process.env[name];
  if (typeof val === 'string') return val.trim();
  return fallback;
}

export function isTruthy(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

export function getAdminEmail() {
  return getEnv('ADMIN_EMAIL').toLowerCase();
}

export function getSiteUrl() {
  const raw = getEnv('SITE_URL', 'http://localhost:8888');
  return raw.replace(/\/+$/, '');
}

export function isRazorpayConfigured() {
  return isTruthy(getEnv('RAZORPAY_KEY_ID')) && isTruthy(getEnv('RAZORPAY_KEY_SECRET'));
}

export function isCloudinaryConfigured() {
  return (
    isTruthy(getEnv('CLOUDINARY_CLOUD_NAME')) &&
    isTruthy(getEnv('CLOUDINARY_API_KEY')) &&
    isTruthy(getEnv('CLOUDINARY_API_SECRET'))
  );
}

export function isBrevoConfigured() {
  return isTruthy(getEnv('BREVO_API_KEY')) && isTruthy(getEnv('BREVO_SENDER_EMAIL'));
}
