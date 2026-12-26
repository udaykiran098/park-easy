import { getDb } from './_lib/firebase.mjs';
import { getEnv } from './_lib/env.mjs';
import { handleError, handlePreflight, json } from './_lib/http.mjs';
import { sanitizeText, sha256Hex } from './_lib/security.mjs';

const MIN_INTERVAL_MS = 1100; // Strict >1 req/sec Nominatim policy
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

async function waitForNominatimSlot(db) {
  const ref = db.collection('rateLimits').doc('nominatim_global_slot');
  let waitMs = 0;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const nextAllowed = snap.exists ? snap.data().nextAllowedMs || 0 : 0;
    const scheduled = Math.max(now, nextAllowed);
    waitMs = Math.max(0, scheduled - now);
    tx.set(ref, { nextAllowedMs: scheduled + MIN_INTERVAL_MS });
  });

  if (waitMs > 4000) {
    const err = new Error('Map search is busy. Please wait a second and try again.');
    err.statusCode = 429;
    throw err;
  }
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const params = event.queryStringParameters || {};
    const q = sanitizeText(params.q || '', 160);
    const lat = params.lat ? Number(params.lat) : null;
    const lng = params.lng ? Number(params.lng) : null;

    const isReverse = Number.isFinite(lat) && Number.isFinite(lng) && !q;
    if (!isReverse && q.length < 3) {
      return json(400, { error: 'Please enter at least 3 characters to search.' }, event);
    }

    const cacheKey = isReverse
      ? `rev:${lat.toFixed(4)}:${lng.toFixed(4)}`
      : `fwd:${q.toLowerCase()}`;

    const db = getDb();
    const cacheRef = db.collection('geocodeCache').doc(sha256Hex(cacheKey).slice(0, 40));
    const cached = await cacheRef.get();
    if (cached.exists && Date.now() - (cached.data().savedMs || 0) < CACHE_TTL_MS) {
      return json(200, { ok: true, results: cached.data().results, cached: true }, event);
    }

    await waitForNominatimSlot(db);

    const contact = getEnv('NOMINATIM_CONTACT_EMAIL', 'support@parkeasy.app');
    const url = isReverse
      ? `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=16`
      : `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=5&q=${encodeURIComponent(q)}`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': `ParkEasyIndia/1.0 (${contact})`,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      return json(502, { error: 'Address lookup service is temporarily unavailable.' }, event);
    }

    const data = await res.json();
    const rawList = isReverse ? (data?.display_name ? [data] : []) : Array.isArray(data) ? data : [];
    const results = rawList.map((item) => ({
      displayName: item.display_name || '',
      lat: Number(item.lat),
      lng: Number(item.lon),
      city:
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.address?.state_district ||
        '',
    }));

    await cacheRef.set({
      results,
      savedMs: Date.now(),
      expiresAtUtc: new Date(Date.now() + CACHE_TTL_MS).toISOString(),
    });

    return json(200, { ok: true, results, cached: false }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
