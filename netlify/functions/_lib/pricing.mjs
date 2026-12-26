export const PLATFORM_FEE_INR = 5;
export const HOLD_DURATION_MS = 5 * 60 * 1000;
export const FREE_CANCEL_WINDOW_MS = 60 * 60 * 1000;

export const ALLOWED_VEHICLES = ['car', 'suv', 'bike', 'ev'];
export const ALLOWED_AMENITIES = [
  'covered',
  'cctv',
  'security',
  'ev_charging',
  '24x7',
  'lighting',
  'washroom',
  'wide_entry',
];

export function formatIst(isoUtc) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: true,
    }).format(new Date(isoUtc));
  } catch {
    return isoUtc;
  }
}

export function calculatePrice(hourlyRate, durationHours) {
  const rate = Math.max(1, Math.round(Number(hourlyRate) || 0));
  const hours = Number(durationHours);
  if (!Number.isFinite(hours) || hours < 1 || hours > 168) {
    const err = new Error('Booking duration must be between 1 and 168 hours.');
    err.statusCode = 400;
    throw err;
  }
  const billableHours = Math.ceil(hours);
  const rentInr = rate * billableHours;
  const platformFeeInr = PLATFORM_FEE_INR;
  const totalInr = rentInr + platformFeeInr;
  return {
    hourlyRateInr: rate,
    billableHours,
    rentInr,
    platformFeeInr,
    totalInr,
    totalPaise: totalInr * 100,
  };
}

export function intervalsOverlap(aStartMs, aEndMs, bStartMs, bEndMs) {
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

export function getRateForVehicle(space, vehicleType) {
  const rates = space?.rates || {};
  const fallback = Number(space?.hourlyRate) || 0;
  const val = Number(rates[vehicleType]);
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

export function getCapacityForVehicle(space, vehicleType) {
  const cap = space?.capacity || {};
  const val = Number(cap[vehicleType]);
  if (Number.isFinite(val) && val >= 0) return val;
  return 0;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
