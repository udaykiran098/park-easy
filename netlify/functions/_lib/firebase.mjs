import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getEnv } from './env.mjs';

let cachedApp = null;

export function getAdminApp() {
  if (cachedApp) return cachedApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    return cachedApp;
  }

  const projectId = getEnv('FIREBASE_PROJECT_ID') || getEnv('VITE_FIREBASE_PROJECT_ID');
  const clientEmail = getEnv('FIREBASE_CLIENT_EMAIL');
  const rawKey = getEnv('FIREBASE_PRIVATE_KEY');

  if (!projectId || !clientEmail || !rawKey) {
    throw new Error('Firebase Admin credentials are not configured on the server.');
  }

  const privateKey = rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');

  cachedApp = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
  return cachedApp;
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

export function getDb() {
  return getFirestore(getAdminApp());
}

export { FieldValue };
