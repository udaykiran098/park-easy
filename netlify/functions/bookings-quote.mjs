import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody } from './_lib/http.mjs';
import {
  ALLOWED_VEHICLES,
  calculatePrice,
  formatIst,
  getCapacityForVehicle,
  getRateForVehicle,
} from './_lib/pricing.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const body = parseJsonBody(event, 4096);
    const spaceId = String(body.spaceId || '').trim();
    const vehicleType = String(body.vehicleType || 'car').toLowerCase();
    const startUtc = String(body.startUtc || '').trim();
    const durationHours = Number(body.durationHours);

    if (!spaceId) return json(400, { error: 'Space ID is required.' }, event);
    if (!ALLOWED_VEHICLES.includes(vehicleType)) {
      return json(400, { error: 'Invalid vehicle type.' }, event);
    }

    const startMs = Date.parse(startUtc);
    if (!Number.isFinite(startMs)) {
      return json(400, { error: 'Invalid booking start time.' }, event);
    }
    if (startMs < Date.now() - 5 * 60 * 1000) {
      return json(400, { error: 'Start time must be in the future.' }, event);
    }

    const db = getDb();
    const snap = await db.collection('spaces').doc(spaceId).get();
    if (!snap.exists) return json(404, { error: 'Parking space not found.' }, event);
    const space = snap.data();

    if (space.verificationStatus !== 'verified' || space.paused) {
      return json(400, { error: 'This parking space is not available for booking.' }, event);
    }

    const cap = getCapacityForVehicle(space, vehicleType);
    if (cap <= 0) {
      return json(400, { error: `This space does not accept ${vehicleType.toUpperCase()} vehicles.` }, event);
    }

    const rate = getRateForVehicle(space, vehicleType);
    const pricing = calculatePrice(rate, durationHours);
    const endMs = startMs + pricing.billableHours * 60 * 60 * 1000;
    const endUtc = new Date(endMs).toISOString();

    return json(
      200,
      {
        ok: true,
        quote: {
          spaceId,
          vehicleType,
          startUtc: new Date(startMs).toISOString(),
          endUtc,
          startIst: formatIst(new Date(startMs).toISOString()),
          endIst: formatIst(endUtc),
          ...pricing,
        },
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
