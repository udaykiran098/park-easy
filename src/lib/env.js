// Public browser-safe configuration only. Never import server secrets here.
export const publicConfig = {
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  },
  cloudinaryCloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '',
  razorpayKeyId: import.meta.env.VITE_RAZORPAY_KEY_ID || '',
};

export const isDemoPhotoMode = !publicConfig.cloudinaryCloudName;
export const isDemoPaymentMode = !publicConfig.razorpayKeyId;
