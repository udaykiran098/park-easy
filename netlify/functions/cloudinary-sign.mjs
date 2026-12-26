import { createCloudinarySignature } from './_lib/cloudinary.mjs';
import { handleError, handlePreflight, json, requireAuth } from './_lib/http.mjs';

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' }, event);

  try {
    await requireAuth(event);
    const payload = createCloudinarySignature('parkeasy/spaces');
    return json(200, { ok: true, ...payload }, event);
  } catch (err) {
    return handleError(err, event);
  }
}
