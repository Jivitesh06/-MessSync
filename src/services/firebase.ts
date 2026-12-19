import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  Firestore,
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'YOUR_API_KEY' &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'YOUR_PROJECT_ID'
  );
}

const ADMIN_APP_NAME = 'messsync-admin';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

// Isolated secondary Firebase instance for admin authentication & privileged writes.
// Keeps the student's persistent anonymous rating UID completely untouched across admin login/logout.
let adminApp: FirebaseApp | null = null;
let adminAuth: Auth | null = null;
let adminDb: Firestore | null = null;

if (isFirebaseConfigured()) {
  try {
    const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
    app = existingDefault ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);

    // Ensure student anonymous Auth UID persists across refreshes and iOS PWA restarts
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('[MessSync] Auth persistence setup note:', err);
    });

    // Primary Firestore with multi-tab offline persistence for public menus & student ratings
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }

    storage = getStorage(app);

    // Secondary isolated Admin Firebase instance (memory cache avoids IndexedDB lock contention)
    const existingAdmin = getApps().find((a) => a.name === ADMIN_APP_NAME);
    adminApp = existingAdmin || initializeApp(firebaseConfig, ADMIN_APP_NAME);
    adminAuth = getAuth(adminApp);
    setPersistence(adminAuth, browserLocalPersistence).catch((err) => {
      console.warn('[MessSync] Admin Auth persistence setup note:', err);
    });
    try {
      adminDb = initializeFirestore(adminApp, {
        localCache: memoryLocalCache(),
      });
    } catch {
      adminDb = getFirestore(adminApp);
    }

    console.log('[MessSync] Connected to Firebase successfully:', firebaseConfig.projectId);
  } catch (err) {
    console.warn('[MessSync] Firebase initialization error. Falling back to local offline engine:', err);
  }
} else {
  console.info('[MessSync] Running in local offline/IndexedDB mode. Add Firebase credentials to .env to connect to Cloud Firestore.');
}

export { app, auth, db, storage, adminApp, adminAuth, adminDb };
