import { apiFetch } from './api.js';

export const AMENITY_LIST = [
  { id: 'covered', label: 'Covered Roof' },
  { id: 'cctv', label: 'CCTV' },
  { id: 'security', label: 'Security Guard' },
  { id: 'ev_charging', label: 'EV Charging' },
  { id: '24x7', label: '24/7 Access' },
  { id: 'lighting', label: 'Well Lit' },
  { id: 'wide_entry', label: 'Wide Entry' },
  { id: 'washroom', label: 'Washroom' },
];

export const VEHICLE_LIST = [
  { id: 'car', label: 'Car (Hatch/Sedan)' },
  { id: 'suv', label: 'SUV / MUV' },
  { id: 'bike', label: 'Two-Wheeler' },
  { id: 'ev', label: 'EV' },
];

export const BOOKING_STATUS_META = {
  hold: { label: 'Hold (5m)', cls: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200' },
  pending_owner: { label: 'Awaiting Approval', cls: 'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200' },
  confirmed: { label: 'Confirmed', cls: 'bg-brand-tint text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]' },
  checked_in: { label: 'Checked In', cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200' },
  completed: { label: 'Completed', cls: 'bg-surface-muted text-ink-secondary' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200' },
  declined_refunded: { label: 'Declined & Refunded', cls: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200' },
  expired_refunded: { label: 'Expired & Refunded', cls: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200' },
  payment_failed: { label: 'Failed & Refunded', cls: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200' },
};

async function compressImageToDataUrl(file, maxWidth = 900, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        let url = canvas.toDataURL('image/webp', quality);
        if (!url.startsWith('data:image/webp') || url.length > 140000) {
          url = canvas.toDataURL('image/jpeg', 0.62);
        }
        if (url.length > 155000) {
          url = canvas.toDataURL('image/jpeg', 0.45);
        }
        resolve(url);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Signed Cloudinary upload when server keys exist, or clearly labelled Demo Photo Mode when skipped.
export async function uploadSpacePhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image must be smaller than 8 MB.');
  }

  const sign = await apiFetch('/api/cloudinary-sign', { method: 'POST' });

  if (sign.mode === 'demo') {
    const url = await compressImageToDataUrl(file);
    return { url, mode: 'demo' };
  }

  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', sign.apiKey);
  fd.append('timestamp', String(sign.timestamp));
  fd.append('signature', sign.signature);
  fd.append('folder', sign.folder);

  const res = await fetch(sign.uploadUrl, { method: 'POST', body: fd });
  if (!res.ok) throw new Error('Cloudinary upload failed. Please try again.');
  const data = await res.json();
  return { url: data.secure_url, mode: 'cloudinary' };
}
