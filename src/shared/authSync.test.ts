import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTHORIZED_ADMIN_EMAIL,
  hasAdminAccess,
  isAuthorizedAdminEmail,
} from './adminAuth';
import {
  buildAuthIdentitySnapshot,
  createAuthSessionCoordinator,
  reconcileUserProfile,
  type AuthSessionState,
  type RefreshableAuthUserLike,
  type UserProfileRepo,
} from './authSync';

function makeMutableAuthUser(overrides: Partial<RefreshableAuthUserLike> = {}) {
  const user: RefreshableAuthUserLike & { reloadCalls: number; tokenRefreshCalls: number } = {
    uid: 'user-1',
    email: 'student@sau.edu.pk',
    emailVerified: false,
    displayName: 'Student One',
    reloadCalls: 0,
    tokenRefreshCalls: 0,
    reload: async () => {
      user.reloadCalls += 1;
    },
    getIdToken: async (force?: boolean) => {
      if (force) user.tokenRefreshCalls += 1;
      return 'tok-123';
    },
    ...overrides,
  };
  return user;
}

function makeInMemoryRepo(initialDoc: Record<string, unknown> | null): UserProfileRepo & {
  createCount: number;
  updateCount: number;
  lastUpdate: Record<string, unknown> | null;
} {
  let docData = initialDoc ? { ...initialDoc } : null;
  const repo = {
    createCount: 0,
    updateCount: 0,
    lastUpdate: null as Record<string, unknown> | null,
    getUserDoc: async () => (docData ? { ...docData } : null),
    createUserDoc: async (_uid: string, payload: Record<string, unknown>) => {
      repo.createCount += 1;
      docData = { ...payload };
    },
    updateUserDoc: async (_uid: string, updates: Record<string, unknown>) => {
      repo.updateCount += 1;
      repo.lastUpdate = { ...updates };
      docData = { ...(docData || {}), ...updates };
    },
    serverTimestampValue: () => '2026-11-24T00:00:00.000Z',
    toIsoString: (v: unknown) =>
      typeof v === 'string' && v ? v : '2026-11-24T00:00:00.000Z',
  };
  return repo;
}

test('1-3: suspended profile skips updateDoc even with mismatched emailVerified/role and maps suspended', async () => {
  const repo = makeInMemoryRepo({
    uid: 'stu-susp-1',
    fullName: 'Suspended Student',
    email: 'student@sau.edu.pk',
    role: 'student',
    status: 'suspended',
    emailVerified: false,
    attemptsCount: 2,
    createdAt: '2026-11-01T00:00:00.000Z',
  });

  const authUser = makeMutableAuthUser({
    uid: 'stu-susp-1',
    email: 'student@sau.edu.pk',
    emailVerified: true,
  });

  const profile = await reconcileUserProfile({
    authUser,
    explicitFullName: 'Attempted Rename',
    repo,
  });

  assert.equal(repo.updateCount, 0);
  assert.equal(repo.createCount, 0);
  assert.equal(profile.status, 'suspended');
  assert.equal(profile.emailVerified, true);
  assert.equal(hasAdminAccess(profile, buildAuthIdentitySnapshot(authUser)), false);
});

test('1 & 4: already-signed-in suspended account on reload is immediately signed out, never active in state, and avoids sign-out loops', async () => {
  const repo = makeInMemoryRepo({
    uid: 'stu-susp-2',
    fullName: 'Suspended On Reload',
    email: 'student2@sau.edu.pk',
    role: 'student',
    status: 'suspended',
    emailVerified: false,
    attemptsCount: 0,
    createdAt: '2026-11-01T00:00:00.000Z',
  });

  const authUser = makeMutableAuthUser({
    uid: 'stu-susp-2',
    email: 'student2@sau.edu.pk',
    emailVerified: true,
  });

  const appliedStates: Array<AuthSessionState<RefreshableAuthUserLike>> = [];
  let signOutCount = 0;

  const coordinator = createAuthSessionCoordinator<RefreshableAuthUserLike>({
    getCurrentAuthUser: () => authUser,
    syncProfile: (u) => reconcileUserProfile({ authUser: u, repo }),
    signOutAuth: async () => {
      signOutCount += 1;
      // Simulate duplicate auth event arriving while sign-out is completing
      await coordinator.handleAuthStateChanged(authUser);
      await coordinator.handleAuthStateChanged(null);
    },
    applyState: (state) => {
      appliedStates.push(state);
    },
  });

  await coordinator.handleAuthStateChanged(authUser);

  assert.equal(repo.updateCount, 0);
  assert.equal(signOutCount, 1);
  assert.ok(appliedStates.length >= 1);
  // Suspended account was NEVER applied as active in React state
  for (const s of appliedStates) {
    assert.equal(s.user, null);
    assert.equal(s.firebaseUser, null);
    assert.equal(s.authIdentity, null);
    assert.equal(s.authReady, true);
  }
});

test('5: active student logs in / restores persisted session normally and syncs emailVerified', async () => {
  const repo = makeInMemoryRepo({
    uid: 'stu-act-1',
    fullName: 'Active Student',
    email: 'active@sau.edu.pk',
    role: 'student',
    status: 'active',
    emailVerified: false,
    attemptsCount: 1,
    createdAt: '2026-11-01T00:00:00.000Z',
  });

  const authUser = makeMutableAuthUser({
    uid: 'stu-act-1',
    email: 'active@sau.edu.pk',
    emailVerified: true,
  });

  let currentState: AuthSessionState<RefreshableAuthUserLike> = {
    firebaseUser: null,
    authIdentity: null,
    user: null,
    authReady: false,
  };
  let signOutCount = 0;

  const coordinator = createAuthSessionCoordinator<RefreshableAuthUserLike>({
    getCurrentAuthUser: () => authUser,
    syncProfile: (u) => reconcileUserProfile({ authUser: u, repo }),
    signOutAuth: async () => {
      signOutCount += 1;
    },
    applyState: (state) => {
      currentState = state;
    },
  });

  await coordinator.handleAuthStateChanged(authUser);

  assert.equal(signOutCount, 0);
  assert.equal(repo.updateCount, 1);
  assert.equal(currentState.authReady, true);
  assert.equal(currentState.user?.status, 'active');
  assert.equal(currentState.user?.role, 'student');
  assert.equal(currentState.user?.emailVerified, true);
  assert.equal(hasAdminAccess(currentState.user, currentState.authIdentity), false);
});

test('6 & 7: refreshing email verification updates immutable authIdentity snapshot and isAdmin immediately despite in-place Firebase User mutation', async () => {
  const repo = makeInMemoryRepo({
    uid: 'admin-1',
    fullName: 'Aneel Bheermani',
    email: AUTHORIZED_ADMIN_EMAIL,
    role: 'student',
    status: 'active',
    emailVerified: false,
    attemptsCount: 0,
    createdAt: '2026-11-01T00:00:00.000Z',
  });

  // Mutable singleton FirebaseUser-like object (same reference before & after reload)
  const mutableAdminUser = makeMutableAuthUser({
    uid: 'admin-1',
    email: 'AneelBheermani@gmail.com',
    emailVerified: false,
    displayName: 'Aneel Bheermani',
  });
  mutableAdminUser.reload = async () => {
    mutableAdminUser.reloadCalls += 1;
    // Firebase JS SDK mutates emailVerified in place on the same user object
    mutableAdminUser.emailVerified = true;
  };

  let state: AuthSessionState<RefreshableAuthUserLike> = {
    firebaseUser: null,
    authIdentity: null,
    user: null,
    authReady: false,
  };

  const coordinator = createAuthSessionCoordinator<RefreshableAuthUserLike>({
    getCurrentAuthUser: () => mutableAdminUser,
    syncProfile: (u) => reconcileUserProfile({ authUser: u, repo }),
    signOutAuth: async () => {},
    applyState: (next) => {
      state = next;
    },
  });

  // Step 1: initial unverified admin session
  await coordinator.handleAuthStateChanged(mutableAdminUser);
  const firstIdentityRef = state.authIdentity;
  assert.ok(firstIdentityRef);
  assert.equal(firstIdentityRef.emailVerified, false);
  assert.equal(hasAdminAccess(state.user, state.authIdentity), false);
  assert.equal(
    Boolean(
      state.authIdentity &&
        isAuthorizedAdminEmail(state.authIdentity.email) &&
        state.authIdentity.emailVerified !== true,
    ),
    true,
  );

  // Step 2: refreshUser() reloads same mutable object and forces ID token refresh
  const refreshedProfile = await coordinator.refreshCurrentUser(state.user);

  assert.equal(mutableAdminUser.reloadCalls, 1);
  assert.equal(mutableAdminUser.tokenRefreshCalls, 1);
  // Same FirebaseUser reference, but BRAND NEW immutable authIdentity object reference
  assert.equal(state.firebaseUser, mutableAdminUser);
  assert.notEqual(state.authIdentity, firstIdentityRef);
  assert.equal(state.authIdentity?.emailVerified, true);
  assert.equal(refreshedProfile?.role, 'admin');
  assert.equal(repo.lastUpdate?.role, 'admin');
  assert.equal(hasAdminAccess(state.user, state.authIdentity), true);
  assert.equal(
    Boolean(
      state.authIdentity &&
        isAuthorizedAdminEmail(state.authIdentity.email) &&
        state.authIdentity.emailVerified !== true,
    ),
    false,
  );
});

test('8: logout during in-flight auth sync or refresh cancels stale state updates without race conditions', async () => {
  let resolveSlowSync!: () => void;
  const slowSyncPromise = new Promise<void>((resolve) => {
    resolveSlowSync = resolve;
  });

  const authUser = makeMutableAuthUser({
    uid: 'admin-race-1',
    email: AUTHORIZED_ADMIN_EMAIL,
    emailVerified: true,
  });

  let currentAuthUser: RefreshableAuthUserLike | null = authUser;
  let state: AuthSessionState<RefreshableAuthUserLike> = {
    firebaseUser: null,
    authIdentity: null,
    user: null,
    authReady: false,
  };

  const coordinator = createAuthSessionCoordinator<RefreshableAuthUserLike>({
    getCurrentAuthUser: () => currentAuthUser,
    syncProfile: async () => {
      await slowSyncPromise;
      return {
        id: authUser.uid,
        fullName: 'Aneel',
        email: AUTHORIZED_ADMIN_EMAIL,
        role: 'admin',
        status: 'active',
        emailVerified: true,
        createdAt: '2026-11-24T00:00:00.000Z',
      };
    },
    signOutAuth: async () => {
      currentAuthUser = null;
    },
    applyState: (next) => {
      state = next;
    },
  });

  // Start slow onAuthStateChanged resolution
  const pendingAuth = coordinator.handleAuthStateChanged(authUser);

  // User clicks Logout before Firestore sync resolves
  await coordinator.logout();
  assert.equal(state.user, null);
  assert.equal(state.authIdentity, null);
  assert.equal(hasAdminAccess(state.user, state.authIdentity), false);

  // Now slow sync resolves; stale epoch must NOT resurrect logged-in admin state
  resolveSlowSync();
  await pendingAuth;

  assert.equal(state.user, null);
  assert.equal(state.firebaseUser, null);
  assert.equal(state.authIdentity, null);
  assert.equal(state.authReady, true);
  assert.equal(hasAdminAccess(state.user, state.authIdentity), false);
});

test('isActiveAuthenticatedStudent permits only authenticated active accounts and rejects logged-out or suspended accounts', async () => {
  const { isActiveAuthenticatedStudent } = await import('./authSync');

  assert.equal(isActiveAuthenticatedStudent(null), false);
  assert.equal(isActiveAuthenticatedStudent(undefined), false);
  assert.equal(
    isActiveAuthenticatedStudent({
      id: 'stu-1',
      fullName: 'Active Student',
      email: 'student@sau.edu.pk',
      role: 'student',
      status: 'active',
      emailVerified: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    }),
    true,
  );
  assert.equal(
    isActiveAuthenticatedStudent({
      id: 'adm-1',
      fullName: 'Active Admin',
      email: AUTHORIZED_ADMIN_EMAIL,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    }),
    true,
  );
  assert.equal(
    isActiveAuthenticatedStudent({
      id: 'stu-susp',
      fullName: 'Suspended Student',
      email: 'susp@sau.edu.pk',
      role: 'student',
      status: 'suspended',
      emailVerified: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    }),
    false,
  );
});
