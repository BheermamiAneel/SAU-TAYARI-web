import {
  isAuthorizedAdminEmail,
  normalizeAuthEmail,
  resolveAccountRole,
  type FirebaseAuthIdentity,
} from './adminAuth';
import type { UserPublic, UserStatus } from './types';

export interface AuthIdentitySnapshot {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
}

export interface AuthUserLike extends FirebaseAuthIdentity {
  uid: string;
  displayName?: string | null;
}

export interface RefreshableAuthUserLike extends AuthUserLike {
  reload: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

export interface UserProfileRepo {
  getUserDoc: (uid: string) => Promise<Record<string, unknown> | null>;
  createUserDoc: (uid: string, payload: Record<string, unknown>) => Promise<void>;
  updateUserDoc: (uid: string, updates: Record<string, unknown>) => Promise<void>;
  serverTimestampValue: () => unknown;
  toIsoString: (value: unknown) => string;
}

export function buildAuthIdentitySnapshot(
  authUser: AuthUserLike | null | undefined,
): AuthIdentitySnapshot | null {
  if (!authUser) return null;
  return {
    uid: authUser.uid,
    email: normalizeAuthEmail(authUser.email),
    emailVerified: authUser.emailVerified === true,
    displayName: typeof authUser.displayName === 'string' ? authUser.displayName.trim() : '',
  };
}

export function isActiveAuthenticatedStudent(
  user: UserPublic | null | undefined,
): user is UserPublic {
  return Boolean(user && user.status === 'active');
}

export function buildFallbackUserFromSnapshot(snapshot: AuthIdentitySnapshot): UserPublic {
  return {
    id: snapshot.uid,
    fullName: snapshot.displayName || snapshot.email.split('@')[0] || 'SAU Student',
    email: snapshot.email,
    role: resolveAccountRole(snapshot.email, snapshot.emailVerified),
    status: 'active',
    emailVerified: snapshot.emailVerified,
    createdAt: new Date().toISOString(),
  };
}

export function mapUserDocRecord(
  uid: string,
  data: Record<string, unknown>,
  authIdentity?: FirebaseAuthIdentity | null,
  toIsoString: (value: unknown) => string = (val) =>
    typeof val === 'string' && val.trim() ? val : new Date().toISOString(),
): UserPublic {
  const email = authIdentity?.email
    ? normalizeAuthEmail(authIdentity.email)
    : normalizeAuthEmail(typeof data.email === 'string' ? data.email : '');
  const emailVerified = authIdentity
    ? Boolean(authIdentity.emailVerified)
    : Boolean(data.emailVerified);
  const role = authIdentity
    ? resolveAccountRole(email, emailVerified)
    : data.role === 'admin' && isAuthorizedAdminEmail(email) && emailVerified
      ? 'admin'
      : 'student';

  return {
    id: uid,
    fullName: String(data.fullName || 'Student'),
    email,
    role,
    status: data.status === 'suspended' ? 'suspended' : 'active',
    emailVerified,
    ...(typeof data.welcomeShown === 'boolean' ? { welcomeShown: data.welcomeShown } : {}),
    createdAt: toIsoString(data.createdAt),
  };
}

export async function reconcileUserProfile(params: {
  authUser: AuthUserLike;
  explicitFullName?: string;
  repo: UserProfileRepo;
}): Promise<UserPublic> {
  const { authUser, explicitFullName, repo } = params;
  const email = normalizeAuthEmail(authUser.email);
  const desiredFullName = (
    explicitFullName ||
    authUser.displayName ||
    email.split('@')[0] ||
    'SAU Student'
  )
    .trim()
    .slice(0, 120);

  const existing = await repo.getUserDoc(authUser.uid);
  if (!existing) {
    const role = resolveAccountRole(email, Boolean(authUser.emailVerified));
    const newProfile = {
      uid: authUser.uid,
      fullName: desiredFullName.length >= 2 ? desiredFullName : 'SAU Student',
      email,
      role,
      status: 'active' as UserStatus,
      emailVerified: Boolean(authUser.emailVerified),
      attemptsCount: 0,
      welcomeShown: false,
      createdAt: repo.serverTimestampValue(),
      updatedAt: repo.serverTimestampValue(),
    };
    await repo.createUserDoc(authUser.uid, newProfile);
    return {
      id: authUser.uid,
      fullName: newProfile.fullName,
      email: newProfile.email,
      role,
      status: 'active',
      emailVerified: newProfile.emailVerified,
      welcomeShown: false,
      createdAt: new Date().toISOString(),
    };
  }

  // Suspended accounts cannot update users/{uid} under firestore.rules;
  // never attempt updateDoc and return the mapped suspended profile directly.
  if (existing.status === 'suspended') {
    return mapUserDocRecord(authUser.uid, existing, authUser, repo.toIsoString);
  }

  const updates: Record<string, unknown> = {};

  if (Boolean(existing.emailVerified) !== Boolean(authUser.emailVerified)) {
    updates.emailVerified = Boolean(authUser.emailVerified);
  }

  if (
    isAuthorizedAdminEmail(email) &&
    Boolean(authUser.emailVerified) &&
    existing.role !== 'admin'
  ) {
    updates.role = 'admin';
  }

  if (
    explicitFullName &&
    explicitFullName.trim().length >= 2 &&
    explicitFullName.trim() !== existing.fullName
  ) {
    updates.fullName = explicitFullName.trim().slice(0, 120);
  }

  if (Object.keys(updates).length > 0) {
    updates.updatedAt = repo.serverTimestampValue();
    await repo.updateUserDoc(authUser.uid, updates);
    return mapUserDocRecord(
      authUser.uid,
      { ...existing, ...updates },
      authUser,
      repo.toIsoString,
    );
  }

  return mapUserDocRecord(authUser.uid, existing, authUser, repo.toIsoString);
}

export interface AuthSessionState<TUser extends AuthUserLike = AuthUserLike> {
  firebaseUser: TUser | null;
  authIdentity: AuthIdentitySnapshot | null;
  user: UserPublic | null;
  authReady: boolean;
}

export interface AuthSessionEffects<TUser extends RefreshableAuthUserLike> {
  getCurrentAuthUser: () => TUser | null;
  syncProfile: (user: TUser, explicitFullName?: string) => Promise<UserPublic>;
  signOutAuth: () => Promise<void>;
  applyState: (state: AuthSessionState<TUser>) => void;
  getExplicitFullName?: () => string | undefined;
}

export function createAuthSessionCoordinator<TUser extends RefreshableAuthUserLike>(
  effects: AuthSessionEffects<TUser>,
) {
  let epoch = 0;
  let signingOutSuspendedUid: string | null = null;

  const invalidate = (): number => {
    epoch += 1;
    return epoch;
  };

  const clearState = () => {
    effects.applyState({
      firebaseUser: null,
      authIdentity: null,
      user: null,
      authReady: true,
    });
  };

  const signOutSuspended = async (uid: string) => {
    invalidate();
    if (signingOutSuspendedUid === uid) {
      clearState();
      return;
    }
    signingOutSuspendedUid = uid;
    clearState();
    try {
      await effects.signOutAuth();
    } catch {
      // ignore sign-out errors after local state has been cleared
    }
  };

  const handleAuthStateChanged = async (nextUser: TUser | null): Promise<void> => {
    if (!nextUser) {
      signingOutSuspendedUid = null;
      invalidate();
      clearState();
      return;
    }

    if (signingOutSuspendedUid === nextUser.uid) {
      return;
    }

    const myEpoch = invalidate();
    const snapshot = buildAuthIdentitySnapshot(nextUser);
    if (!snapshot) {
      clearState();
      return;
    }

    try {
      const profile = await effects.syncProfile(
        nextUser,
        effects.getExplicitFullName?.(),
      );
      if (myEpoch !== epoch) {
        return;
      }
      if (profile.status === 'suspended') {
        await signOutSuspended(nextUser.uid);
        return;
      }
      effects.applyState({
        firebaseUser: nextUser,
        authIdentity: snapshot,
        user: profile,
        authReady: true,
      });
    } catch {
      if (myEpoch !== epoch) {
        return;
      }
      effects.applyState({
        firebaseUser: nextUser,
        authIdentity: snapshot,
        user: buildFallbackUserFromSnapshot(snapshot),
        authReady: true,
      });
    }
  };

  const refreshCurrentUser = async (
    previousUser: UserPublic | null,
  ): Promise<UserPublic | null> => {
    const current = effects.getCurrentAuthUser();
    if (!current) {
      signingOutSuspendedUid = null;
      invalidate();
      clearState();
      return null;
    }

    const myEpoch = invalidate();
    try {
      await current.reload();
      await current.getIdToken(true);
      if (myEpoch !== epoch) {
        return null;
      }
      const refreshed = effects.getCurrentAuthUser();
      if (!refreshed) {
        signingOutSuspendedUid = null;
        clearState();
        return null;
      }

      const snapshot = buildAuthIdentitySnapshot(refreshed);
      if (!snapshot) {
        clearState();
        return null;
      }

      try {
        const profile = await effects.syncProfile(
          refreshed,
          effects.getExplicitFullName?.(),
        );
        if (myEpoch !== epoch) {
          return null;
        }
        if (profile.status === 'suspended') {
          await signOutSuspended(refreshed.uid);
          return null;
        }
        effects.applyState({
          firebaseUser: refreshed,
          authIdentity: snapshot,
          user: profile,
          authReady: true,
        });
        return profile;
      } catch {
        if (myEpoch !== epoch) {
          return null;
        }
        const fallback = buildFallbackUserFromSnapshot(snapshot);
        effects.applyState({
          firebaseUser: refreshed,
          authIdentity: snapshot,
          user: fallback,
          authReady: true,
        });
        return fallback;
      }
    } catch {
      return previousUser;
    }
  };

  const applyAuthenticatedUser = (authUser: TUser, profile: UserPublic) => {
    invalidate();
    signingOutSuspendedUid = null;
    const snapshot = buildAuthIdentitySnapshot(authUser);
    effects.applyState({
      firebaseUser: authUser,
      authIdentity: snapshot,
      user: profile,
      authReady: true,
    });
  };

  const markSuspendedSignOut = async (uid: string): Promise<void> => {
    await signOutSuspended(uid);
  };

  const logout = async (): Promise<void> => {
    invalidate();
    signingOutSuspendedUid = null;
    clearState();
    try {
      await effects.signOutAuth();
    } catch {
      // ignore sign-out errors after clearing local state
    }
  };

  return {
    handleAuthStateChanged,
    refreshCurrentUser,
    applyAuthenticatedUser,
    markSuspendedSignOut,
    logout,
    invalidateEpoch: invalidate,
  };
}
