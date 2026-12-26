import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, optionalAuth } from './_lib/http.mjs';
import { getCapacityForVehicle, getRateForVehicle, haversineKm } from './_lib/pricing.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const db = getDb();
    const q = event.queryStringParameters || {};
    const mine = q.mine === 'true';

    if (mine) {
      const auth = await optionalAuth(event);
      if (!auth) return json(401, { error: 'Please sign in to view your spaces.' }, event);
      const snap = await db.collection('spaces').where('ownerId', '==', auth.uid).get();
      const spaces = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')));
      return json(200, { ok: true, spaces }, event);
    }

    const snap = await db
      .collection('spaces')
      .where('verificationStatus', '==', 'verified')
      .get();

    const vehicle = (q.vehicle || 'car').toLowerCase();
    const amenitiesReq = q.amenities
      ? q.amenities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const maxPrice = q.maxPrice ? Number(q.maxPrice) : null;
    const instantOnly = q.instant === 'true';
    const lat = q.lat ? Number(q.lat) : null;
    const lng = q.lng ? Number(q.lng) : null;
    const radiusKm = q.radiusKm ? Number(q.radiusKm) : null;
    const text = (q.text || '').trim().toLowerCase();
    const sort = q.sort || (Number.isFinite(lat) && Number.isFinite(lng) ? 'distance' : 'newest');

    let spaces = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((s) => !s.paused && s.status !== 'deleted');

    spaces = spaces
      .map((s) => {
        const distanceKm =
          Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(s.lat) && Number.isFinite(s.lng)
            ? Number(haversineKm(lat, lng, s.lat, s.lng).toFixed(2))
            : null;
        return {
          ...s,
          distanceKm,
          displayRate: getRateForVehicle(s, vehicle),
          availableCapacity: getCapacityForVehicle(s, vehicle),
        };
      })
      .filter((s) => {
        if (vehicle && s.availableCapacity <= 0) return false;
        if (Number.isFinite(maxPrice) && maxPrice > 0 && s.displayRate > maxPrice) return false;
        if (instantOnly && !s.autoApprove) return false;
        if (amenitiesReq.length > 0) {
          const list = Array.isArray(s.amenities) ? s.amenities : [];
          if (!amenitiesReq.every((a) => list.includes(a))) return false;
        }
        if (Number.isFinite(radiusKm) && radiusKm > 0 && s.distanceKm !== null && s.distanceKm > radiusKm) {
          return false;
        }
        if (text) {
          const hay = `${s.title || ''} ${s.address || ''} ${s.city || ''} ${s.landmark || ''}`.toLowerCase();
          if (!hay.includes(text)) return false;
        }
        return true;
      });

    if (sort === 'price_asc') {
      spaces.sort((a, b) => a.displayRate - b.displayRate);
    } else if (sort === 'price_desc') {
      spaces.sort((a, b) => b.displayRate - a.displayRate);
    } else if (sort === 'rating') {
      spaces.sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
    } else if (sort === 'distance') {
      spaces.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    } else {
      spaces.sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')));
    }

    return json(200, { ok: true, spaces }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
