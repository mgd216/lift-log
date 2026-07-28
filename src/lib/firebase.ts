import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCdYhPx5KyKvZ484lbGp9gyC6UApUv81S0",
  authDomain: "simplegym-c41dd.firebaseapp.com",
  projectId: "simplegym-c41dd",
  storageBucket: "simplegym-c41dd.appspot.com",
  messagingSenderId: "734336171206",
  appId: "1:734336171206:web:9fac017a31a9422c4c6bc7"
};

// Singleton pattern for Next.js SSR compatibility
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
