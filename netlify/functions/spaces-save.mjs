import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, parseJsonBody, requireAuth } from './_lib/http.mjs';
import { ALLOWED_AMENITIES } from './_lib/pricing.mjs';
import { sanitizeText } from './_lib/security.mjs';
import { notifyUser } from './_lib/notifications.mjs';
import { getAdminEmail } from './_lib/env.mjs';

function validatePhotos(photos) {
  if (!Array.isArray(photos)) return [];
  const valid = [];
  for (const raw of photos.slice(0, 4)) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    const isHttps = trimmed.startsWith('https://res.cloudinary.com/') || trimmed.startsWith('https://');
    const isDemoDataUrl =
      /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
      trimmed.length <= 160000;
    if (isHttps || isDemoDataUrl) {
      valid.push({
        url: trimmed,
        mode: isDemoDataUrl ? 'demo' : 'cloudinary',
      });
    }
  }
  return valid;
}

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST' && event.httpMethod !== 'PUT') {
    return json(405, { error: 'Method not allowed.' }, event);
  }

  try {
    const auth = await requireAuth(event);
    const body = parseJsonBody(event, 700000);
    const db = getDb();
    const nowUtc = new Date().toISOString();

    // Quick pause/resume toggle
    if (body.action === 'toggle_pause' && body.id) {
      const ref = db.collection('spaces').doc(String(body.id));
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'Space not found.' }, event);
      const data = snap.data();
      if (data.ownerId !== auth.uid && !auth.isAdmin) {
        return json(403, { error: 'You do not own this listing.' }, event);
      }
      const paused = !data.paused;
      await ref.update({ paused, updatedAtUtc: nowUtc });
      return json(200, { ok: true, id: snap.id, paused }, event);
    }

    const title = sanitizeText(body.title, 90);
    const description = sanitizeText(body.description, 800);
    const address = sanitizeText(body.address, 240);
    const city = sanitizeText(body.city, 80);
    const landmark = sanitizeText(body.landmark, 120);
    const instructions = sanitizeText(body.instructions, 400);
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (title.length < 4) return json(400, { error: 'Title must be at least 4 characters.' }, event);
    if (address.length < 5) return json(400, { error: 'Please provide a complete address.' }, event);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return json(400, { error: 'Please pin a valid location on the map.' }, event);
    }

    const capacity = {
      car: Math.max(0, Math.min(200, Math.floor(Number(body.capacity?.car) || 0))),
      suv: Math.max(0, Math.min(200, Math.floor(Number(body.capacity?.suv) || 0))),
      bike: Math.max(0, Math.min(500, Math.floor(Number(body.capacity?.bike) || 0))),
      ev: Math.max(0, Math.min(200, Math.floor(Number(body.capacity?.ev) || 0))),
    };

    const totalSlots = capacity.car + capacity.suv + capacity.bike + capacity.ev;
    if (totalSlots <= 0) {
      return json(400, { error: 'Add at least 1 parking slot for car, SUV, bike, or EV.' }, event);
    }

    const rates = {
      car: Math.max(0, Math.min(5000, Math.round(Number(body.rates?.car) || 0))),
      suv: Math.max(0, Math.min(5000, Math.round(Number(body.rates?.suv) || 0))),
      bike: Math.max(0, Math.min(2000, Math.round(Number(body.rates?.bike) || 0))),
      ev: Math.max(0, Math.min(5000, Math.round(Number(body.rates?.ev) || 0))),
    };

    const hourlyRate = rates.car || rates.suv || rates.ev || rates.bike;
    if (hourlyRate <= 0) {
      return json(400, { error: 'Set an hourly rate greater than ₹0 for your enabled vehicle types.' }, event);
    }

    const amenities = Array.isArray(body.amenities)
      ? [...new Set(body.amenities.filter((a) => ALLOWED_AMENITIES.includes(a)))]
      : [];

    const photos = validatePhotos(body.photos);
    const autoApprove = Boolean(body.autoApprove);

    const ownerSnap = await db.collection('users').doc(auth.uid).get();
    const ownerName = ownerSnap.exists ? ownerSnap.data().name : auth.name || auth.email || 'Host';

    if (body.id) {
      const ref = db.collection('spaces').doc(String(body.id));
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'Space not found.' }, event);
      const existing = snap.data();
      if (existing.ownerId !== auth.uid && !auth.isAdmin) {
        return json(403, { error: 'You do not own this listing.' }, event);
      }
      const updated = {
        title,
        description,
        address,
        city,
        landmark,
        instructions,
        lat,
        lng,
        capacity,
        rates,
        hourlyRate,
        amenities,
        photos,
        autoApprove,
        updatedAtUtc: nowUtc,
      };
      await ref.update(updated);
      return json(200, { ok: true, id: snap.id, space: { id: snap.id, ...existing, ...updated } }, event);
    }

    const docRef = db.collection('spaces').doc();
    const newSpace = {
      ownerId: auth.uid,
      ownerName,
      ownerEmail: (auth.email || '').toLowerCase(),
      title,
      description,
      address,
      city,
      landmark,
      instructions,
      lat,
      lng,
      capacity,
      rates,
      hourlyRate,
      amenities,
      photos,
      autoApprove,
      paused: false,
      verificationStatus: 'pending',
      ratingSum: 0,
      ratingCount: 0,
      ratingAvg: null,
      createdAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    };

    await docRef.set(newSpace);

    // Notify admin if configured
    const adminEmail = getAdminEmail();
    if (adminEmail) {
      await notifyUser({
        userId: null,
        email: adminEmail,
        name: 'ParkEasy Admin',
        type: 'listing_submitted',
        title: 'New space awaiting verification',
        message: `${ownerName} submitted "${title}" (${city || address}). Review it in the Admin dashboard.`,
        link: '/admin',
      });
    }

    return json(201, { ok: true, id: docRef.id, space: { id: docRef.id, ...newSpace } }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
