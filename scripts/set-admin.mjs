// One-time admin script: grants Firebase Auth custom claim { admin: true } to ADMIN_EMAIL from .env.
// Usage: npm.cmd run set-admin
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.trim().startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (process.env[key]) continue;
    const val = line.slice(eq + 1).trim().replace(/^"|"$/g, '');
    process.env[key] = val;
  }
}

loadDotEnv(path.resolve('.env'));

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

if (!projectId || !clientEmail || !privateKey || !adminEmail) {
  console.error('Missing FIREBASE_* credentials or ADMIN_EMAIL in .env');
  process.exit(1);
}

initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});

const auth = getAuth();
const db = getFirestore();

try {
  const user = await auth.getUserByEmail(adminEmail);
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: adminEmail,
      isAdmin: true,
      updatedAtUtc: new Date().toISOString(),
    },
    { merge: true }
  );
  console.log(`Admin claim granted to ${adminEmail} (uid: ${user.uid}). Sign out and sign back in to refresh token.`);
} catch (err) {
  console.error(`Could not set admin claim for ${adminEmail}. Make sure you have signed in once first.`);
  console.error(err.message);
  process.exit(1);
}
