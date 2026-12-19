import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, db, isFirebaseConfigured } from './firebase';
import { UserProfile, UserRole } from '@/types/user';
import { doc, getDoc } from 'firebase/firestore';

type AuthListener = (profile: UserProfile | null) => void;
const authListeners = new Set<AuthListener>();

let currentUser: UserProfile | null = null;

function notifyListeners() {
  authListeners.forEach((fn) => fn(currentUser));
}

export const authService = {
  init() {
    if (auth && isFirebaseConfigured()) {
      onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser && !fbUser.isAnonymous) {
          const profile = await this.resolveUserProfile(fbUser);
          currentUser = profile.role === 'admin' ? profile : null;
          if (currentUser) {
            try {
              localStorage.setItem('messsync_admin_session', JSON.stringify(currentUser));
            } catch {}
          } else {
            try {
              localStorage.removeItem('messsync_admin_session');
            } catch {}
          }
        } else {
          // Anonymous student identity or signed out — never treated as admin
          currentUser = null;
          try {
            localStorage.removeItem('messsync_admin_session');
          } catch {}
        }
        notifyListeners();
      });
    }
  },

  async resolveUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
    let role: UserRole = 'student';

    if (fbUser.isAnonymous) {
      return {
        uid: fbUser.uid,
        email: null,
        displayName: 'Anonymous Student',
        role: 'student',
        createdAt: new Date().toISOString(),
      };
    }

    // 1. Authoritative check: Firebase Custom Claims (set via Firebase Admin SDK)
    try {
      const idTokenResult = await fbUser.getIdTokenResult(true);
      if (idTokenResult.claims.admin === true || idTokenResult.claims.role === 'admin') {
        role = 'admin';
      }
    } catch (err) {
      console.warn('[authService] Error fetching custom claims:', err);
    }

    // 2. Server-controlled Firestore role document: users/{uid}.role == 'admin'
    // No client-side email whitelist or domain wildcard is trusted.
    if (db && role !== 'admin') {
      try {
        const uDoc = await getDoc(doc(db, 'users', fbUser.uid));
        if (uDoc.exists() && uDoc.data().role === 'admin') {
          role = 'admin';
        }
      } catch (err) {
        console.warn('[authService] Error checking users collection:', err);
      }
    }

    return {
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName || fbUser.email?.split('@')[0],
      role,
      createdAt: new Date().toISOString(),
    };
  },

  async loginAdmin(email: string, pass: string): Promise<UserProfile> {
    const cleanEmail = email.trim().toLowerCase();

    if (!auth || !isFirebaseConfigured()) {
      throw new Error(
        'Firebase Authentication is not configured. Please check environment variables.'
      );
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
      const profile = await this.resolveUserProfile(cred.user);

      if (profile.role !== 'admin') {
        await signOut(auth);
        throw new Error(
          'Access denied. This account does not have administrator privileges in Firebase custom claims or users/{uid}.'
        );
      }

      currentUser = profile;
      try {
        localStorage.setItem('messsync_admin_session', JSON.stringify(profile));
      } catch {}
      notifyListeners();
      return profile;
    } catch (err: any) {
      console.warn('[authService] Firebase admin authentication failed:', err.message);
      throw new Error(err.message || 'Invalid administrator credentials.');
    }
  },

  async sendPasswordReset(email: string): Promise<void> {
    if (!auth || !isFirebaseConfigured()) {
      throw new Error('Firebase Authentication is not configured.');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your administrator email address first.');
    }
    await sendPasswordResetEmail(auth, cleanEmail);
  },

  async logout(): Promise<void> {
    if (auth && isFirebaseConfigured()) {
      try {
        await signOut(auth);
      } catch {}
    }
    currentUser = null;
    try {
      localStorage.removeItem('messsync_admin_session');
    } catch {}
    notifyListeners();
  },

  getCurrentUser(): UserProfile | null {
    return currentUser;
  },

  isAdmin(): boolean {
    return currentUser?.role === 'admin';
  },

  subscribe(listener: AuthListener): () => void {
    authListeners.add(listener);
    listener(currentUser);
    return () => authListeners.delete(listener);
  },
};
