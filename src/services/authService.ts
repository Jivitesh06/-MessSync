import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { adminAuth, adminDb, isFirebaseConfigured } from './firebase';
import { UserProfile, UserRole } from '@/types/user';
import { doc, getDoc } from 'firebase/firestore';

type AuthListener = (profile: UserProfile | null) => void;
const authListeners = new Set<AuthListener>();

let currentUser: UserProfile | null = null;
let initialized = false;
let logoutInFlight: Promise<void> | null = null;

function notifyListeners() {
  authListeners.forEach((fn) => fn(currentUser));
}

function clearCachedAdminSession() {
  try {
    localStorage.removeItem('messsync_admin_session');
  } catch {}
}

export const authService = {
  init() {
    if (initialized) return;
    initialized = true;

    if (adminAuth && isFirebaseConfigured()) {
      onAuthStateChanged(adminAuth, async (fbUser) => {
        if (fbUser && !fbUser.isAnonymous) {
          const profile = await this.resolveUserProfile(fbUser);
          currentUser = profile.role === 'admin' ? profile : null;
          if (currentUser) {
            try {
              localStorage.setItem('messsync_admin_session', JSON.stringify(currentUser));
            } catch {}
          } else {
            clearCachedAdminSession();
          }
        } else {
          // Signed out — never treated as admin
          currentUser = null;
          clearCachedAdminSession();
        }
        notifyListeners();
      });
    } else {
      currentUser = null;
      clearCachedAdminSession();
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

    // 1. Authoritative check: Firebase Custom Claims
    try {
      const idTokenResult = await fbUser.getIdTokenResult(true);
      if (idTokenResult.claims.admin === true || idTokenResult.claims.role === 'admin') {
        role = 'admin';
      }
    } catch (err) {
      console.warn('[authService] Error fetching custom claims:', err);
    }

    // 2. Server-controlled Firestore role document: users/{uid}.role == 'admin'
    if (adminDb && role !== 'admin') {
      try {
        const uDoc = await getDoc(doc(adminDb, 'users', fbUser.uid));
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

    if (!adminAuth || !isFirebaseConfigured()) {
      throw new Error('Administrator sign-in is currently unavailable.');
    }

    try {
      const cred = await signInWithEmailAndPassword(adminAuth, cleanEmail, pass);
      const profile = await this.resolveUserProfile(cred.user);

      if (profile.role !== 'admin') {
        await signOut(adminAuth);
        currentUser = null;
        clearCachedAdminSession();
        notifyListeners();
        throw new Error('Access denied. Authorized administrators only.');
      }

      currentUser = profile;
      try {
        localStorage.setItem('messsync_admin_session', JSON.stringify(profile));
      } catch {}
      notifyListeners();
      return profile;
    } catch (err: any) {
      console.warn('[authService] Admin authentication failed:', err?.code || err?.message);
      if (err?.message?.includes('Access denied')) {
        throw err;
      }
      if (
        err?.code === 'auth/invalid-credential' ||
        err?.code === 'auth/wrong-password' ||
        err?.code === 'auth/user-not-found'
      ) {
        throw new Error('Invalid email or password.');
      }
      if (err?.code === 'auth/too-many-requests') {
        throw new Error('Too many attempts. Please wait a moment and try again.');
      }
      if (err?.code === 'auth/network-request-failed') {
        throw new Error('Network error. Please check your connection and try again.');
      }
      throw new Error('Unable to sign in right now. Please try again.');
    }
  },

  async sendPasswordReset(email: string): Promise<void> {
    if (!adminAuth || !isFirebaseConfigured()) {
      throw new Error('Password reset is currently unavailable.');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your administrator email address first.');
    }
    await sendPasswordResetEmail(adminAuth, cleanEmail);
  },

  /**
   * Signs out ONLY the isolated admin Auth instance.
   * - Prevents duplicate concurrent sign-out requests.
   * - Does NOT swallow errors: if signOut fails, throws so UI never fakes logout.
   * - Clears admin state/cache and notifies all subscribers immediately.
   * - Student's persistent anonymous rating identity on default `auth` remains untouched!
   */
  async logout(): Promise<void> {
    if (logoutInFlight) return logoutInFlight;

    logoutInFlight = (async () => {
      try {
        if (adminAuth && isFirebaseConfigured()) {
          await signOut(adminAuth);
        }
        currentUser = null;
        clearCachedAdminSession();
        notifyListeners();
      } finally {
        logoutInFlight = null;
      }
    })();

    return logoutInFlight;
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
    return () => {
      authListeners.delete(listener);
    };
  },
};
