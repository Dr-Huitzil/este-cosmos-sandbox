// Firebase web app credentials
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAnCZHdMxh9QmQd4lOGvYLZ7ESbnMtD1jM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "studio-113912434-3e737.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "studio-113912434-3e737",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "studio-113912434-3e737.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "327382573548",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:327382573548:web:6c3d672bb47ca6c0ac60c9",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};
