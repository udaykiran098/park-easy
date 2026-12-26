import crypto from 'node:crypto';
import { getEnv, isCloudinaryConfigured } from './env.mjs';

export function createCloudinarySignature(folder = 'parkeasy/spaces') {
  if (!isCloudinaryConfigured()) {
    return { mode: 'demo' };
  }

  const cloudName = getEnv('CLOUDINARY_CLOUD_NAME');
  const apiKey = getEnv('CLOUDINARY_API_KEY');
  const apiSecret = getEnv('CLOUDINARY_API_SECRET');
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  return {
    mode: 'cloudinary',
    cloudName,
    apiKey,
    folder,
    timestamp,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}
