import { getAdminAuth } from './firebase.mjs';
import { getAdminEmail, getSiteUrl } from './env.mjs';

function resolveAllowedOrigin(event) {
  const origin = event?.headers?.origin || event?.headers?.Origin || '';
  if (!origin) return '*';
  const configured = getSiteUrl();
  if (
    origin === configured ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.endsWith('.netlify.app')
  ) {
    return origin;
  }
  return configured;
}

export function json(statusCode, body, event = null, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': resolveAllowedOrigin(event),
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  };
}

export function handlePreflight(event) {
  if (event.httpMethod === 'OPTIONS') {
    return json(204, {}, event);
  }
  return null;
}

export function parseJsonBody(event, maxBytes = 650000) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    const err = new Error('Request payload is too large.');
    err.statusCode = 413;
    throw err;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON payload.');
    err.statusCode = 400;
    throw err;
  }
}

export function getClientIp(event) {
  const headers = event?.headers || {};
  const raw =
    headers['x-nf-client-connection-ip'] ||
    headers['X-Nf-Client-Connection-Ip'] ||
    headers['x-forwarded-for'] ||
    headers['X-Forwarded-For'] ||
    headers['client-ip'] ||
    'unknown';
  return String(raw).split(',')[0].trim().slice(0, 64);
}

export async function requireAuth(event) {
  const authHeader = event?.headers?.authorization || event?.headers?.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    const err = new Error('Authentication required. Please sign in.');
    err.statusCode = 401;
    throw err;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    const err = new Error('Missing authentication token.');
    err.statusCode = 401;
    throw err;
  }
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    const adminEmail = getAdminEmail();
    const isAdmin =
      Boolean(decoded.admin) ||
      (adminEmail && typeof decoded.email === 'string' && decoded.email.toLowerCase() === adminEmail);
    return { ...decoded, isAdmin };
  } catch {
    const err = new Error('Session expired or invalid. Please sign in again.');
    err.statusCode = 401;
    throw err;
  }
}

export async function optionalAuth(event) {
  const authHeader = event?.headers?.authorization || event?.headers?.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  try {
    return await requireAuth(event);
  } catch {
    return null;
  }
}

export async function requireAdmin(event) {
  const user = await requireAuth(event);
  if (!user.isAdmin) {
    const err = new Error('Administrator access required.');
    err.statusCode = 403;
    throw err;
  }
  return user;
}

export function handleError(err, event) {
  const status = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
  const message =
    status >= 500
      ? 'A server error occurred. Please try again shortly.'
      : err?.message || 'Request failed.';
  if (status >= 500) {
    console.error('[ParkEasy API error]', err?.message || 'unknown error');
  }
  return json(status, { error: message }, event);
}
