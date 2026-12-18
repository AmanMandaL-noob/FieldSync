const selection = process.env.EXPO_PUBLIC_BACKEND?.trim().toLowerCase();
export const mode =
  selection === 'mongodb' ? 'mongodb' : !selection || selection === 'mock' ? 'mock' : 'firebase';
export const invalidMode = !!selection && !['mock', 'firebase', 'mongodb'].includes(selection);
export const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
