import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type { UserRole } from '../types/geospatial';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'solar_company',
  'compound_rep',
  'developer',
]);

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  onboardingCompleted: boolean;
  onboardingStep: number;
}

export type AuthIntent = 'signup' | 'login';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (intent: AuthIntent) => Promise<UserProfile | null>;
  updateOnboardingProgress: (step: number, role?: UserRole) => Promise<void>;
  completeOnboarding: (role: UserRole) => Promise<void>;
  updateSavedRole: (role: UserRole) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  authReady: false,
  profileLoading: false,
  isSigningIn: false,
  authError: null,
  clearAuthError: () => {},
  signInWithGoogle: async () => null,
  updateOnboardingProgress: async () => {},
  completeOnboarding: async () => {},
  updateSavedRole: async () => {},
  signOutUser: async () => {},
});

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim().slice(0, 100);
  return cleaned.length > 0 ? cleaned : 'SolPool User';
}

function sanitizeRole(raw: unknown): UserRole {
  if (typeof raw === 'string' && VALID_ROLES.has(raw as UserRole)) {
    return raw as UserRole;
  }
  return 'solar_company';
}

function sanitizeStep(raw: unknown): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : 0;
  return Math.min(4, Math.max(0, num));
}

function assertValidUid(uid: string): boolean {
  return uid.length >= 1 && uid.length <= 128 && VALID_ID_REGEX.test(uid);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadOrCreateProfile = useCallback(async (firebaseUser: User): Promise<UserProfile> => {
    const uid = firebaseUser.uid;
    if (!assertValidUid(uid)) {
      throw new Error('Invalid user identifier.');
    }

    const docPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    if (snap.exists()) {
      const data = snap.data();
      const loaded: UserProfile = {
        uid,
        displayName: sanitizeDisplayName(
          typeof data.displayName === 'string' ? data.displayName : firebaseUser.displayName
        ),
        role: sanitizeRole(data.role),
        onboardingCompleted: Boolean(data.onboardingCompleted),
        onboardingStep: sanitizeStep(data.onboardingStep),
      };
      setProfile(loaded);
      return loaded;
    }

    const freshProfile: UserProfile = {
      uid,
      displayName: sanitizeDisplayName(firebaseUser.displayName),
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    };

    try {
      await setDoc(userRef, {
        ...freshProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }

    setProfile(freshProfile);
    return freshProfile;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        await loadOrCreateProfile(nextUser);
      } catch (err) {
        console.error('Failed to load SolPool profile:', err);
        // Keep local fallback profile so user is never locked out if offline
        setProfile({
          uid: nextUser.uid,
          displayName: sanitizeDisplayName(nextUser.displayName),
          role: 'solar_company',
          onboardingCompleted: false,
          onboardingStep: 0,
        });
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [loadOrCreateProfile]);

  const signInWithGoogle = useCallback(
    async (_intent: AuthIntent): Promise<UserProfile | null> => {
      setAuthError(null);
      setIsSigningIn(true);
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const loaded = await loadOrCreateProfile(result.user);
        return loaded;
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          setAuthError('Sign-in popup was closed before completing. Please try again.');
        } else if (code === 'auth/popup-blocked') {
          setAuthError('Your browser blocked the sign-in popup. Please allow popups for this site and try again.');
        } else {
          setAuthError('Could not complete sign-in right now. Please try again.');
        }
        return null;
      } finally {
        setIsSigningIn(false);
      }
    },
    [loadOrCreateProfile]
  );

  const updateOnboardingProgress = useCallback(
    async (step: number, role?: UserRole) => {
      if (!user || !assertValidUid(user.uid)) return;
      const safeStep = sanitizeStep(step);
      const safeRole = role ? sanitizeRole(role) : undefined;

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              onboardingStep: safeStep,
              ...(safeRole ? { role: safeRole } : {}),
            }
          : prev
      );

      const docPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          onboardingStep: safeStep,
          ...(safeRole ? { role: safeRole } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user]
  );

  const completeOnboarding = useCallback(
    async (role: UserRole) => {
      if (!user || !assertValidUid(user.uid)) return;
      const safeRole = sanitizeRole(role);

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              role: safeRole,
              onboardingStep: 4,
              onboardingCompleted: true,
            }
          : prev
      );

      const docPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          role: safeRole,
          onboardingStep: 4,
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user]
  );

  const updateSavedRole = useCallback(
    async (role: UserRole) => {
      if (!user || !assertValidUid(user.uid)) return;
      const safeRole = sanitizeRole(role);

      setProfile((prev) => (prev ? { ...prev, role: safeRole } : prev));

      const docPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          role: safeRole,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user]
  );

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authReady,
      profileLoading,
      isSigningIn,
      authError,
      clearAuthError,
      signInWithGoogle,
      updateOnboardingProgress,
      completeOnboarding,
      updateSavedRole,
      signOutUser,
    }),
    [
      user,
      profile,
      authReady,
      profileLoading,
      isSigningIn,
      authError,
      clearAuthError,
      signInWithGoogle,
      updateOnboardingProgress,
      completeOnboarding,
      updateSavedRole,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
