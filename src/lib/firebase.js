import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { publicConfig } from './env.js';

let app = null;
let auth = null;

export function isFirebaseReady() {
  return Boolean(publicConfig.firebase.apiKey && publicConfig.firebase.projectId);
}

export function getFirebaseAuth() {
  if (!isFirebaseReady()) {
    throw new Error('Firebase web configuration is missing from environment variables.');
  }
  if (!app) {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(publicConfig.firebase);
  }
  if (!auth) {
    auth = getAuth(app);
  }
  return auth;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
