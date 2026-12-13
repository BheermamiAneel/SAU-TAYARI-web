import assert from 'node:assert/strict';
import test from 'node:test';
import {
  areCelebrationSettingsEqual,
  buildCelebrationSettingsForSave,
  buildNewYearCampaignStorageKey,
  clearNewYearCampaignSeen,
  hasSeenNewYearCampaign,
  isCelebrationBlockedRoute,
  isEligibleForNewYearCelebration,
  isEligibleForWelcomeCelebration,
  loadLoginCelebrationSession,
  loadPendingVerificationUid,
  markLoginCelebrationSessionHandled,
  markNewYearCampaignSeen,
  normalizeCelebrationSettings,
  resolveAuthTransitionLoginSession,
  resolveNextCelebration,
  validateCelebrationSettingsInput,
  type LoginCelebrationSession,
  type StorageLike,
} from './celebrations';
import { DEFAULT_CELEBRATION_SETTINGS } from './seedDefaults';
import { mapUserDocRecord, reconcileUserProfile, type UserProfileRepo } from './authSync';
import type { UserPublic } from './types';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function makeStudent(overrides: Partial<UserPublic> = {}): UserPublic {
  return {
    id: 'student-1',
    fullName: 'Ayesha Khan',
    email: 'ayesha@sau.edu.pk',
    role: 'student',
    status: 'active',
    emailVerified: true,
    welcomeShown: true,
    createdAt: '2026-12-05T10:00:00.000Z',
    ...overrides,
  };
}

function makeLoginSession(
  uid = 'student-1',
  handled = false,
  sessionId = 'sess-1',
): LoginCelebrationSession {
  return { uid, sessionId, handled };
}

test('default celebration settings have Welcome ON and New Year 2027 OFF', () => {
  const defaults = normalizeCelebrationSettings(undefined);
  assert.equal(defaults.welcomeEnabled, true);
  assert.equal(defaults.newYearEnabled, false);
  assert.equal(defaults.newYearCampaignName, 'New Year 2027');
  assert.equal(defaults.newYearCampaignId, 'new-year-2027');
  assert.equal(areCelebrationSettingsEqual(defaults, DEFAULT_CELEBRATION_SETTINGS), true);
});

test('new student profile initializes welcomeShown = false while legacy profile without field stays undefined', async () => {
  let createdPayload: Record<string, unknown> | null = null;
  const repoForNew: UserProfileRepo = {
    getUserDoc: async () => null,
    createUserDoc: async (_uid, payload) => {
      createdPayload = payload;
    },
    updateUserDoc: async () => {},
    serverTimestampValue: () => '2026-12-05T10:00:00.000Z',
    toIsoString: (v) => String(v || ''),
  };

  const newProfile = await reconcileUserProfile({
    authUser: {
      uid: 'new-stu-1',
      email: 'new@sau.edu.pk',
      emailVerified: false,
      displayName: 'Bilal Ahmed',
    },
    repo: repoForNew,
  });

  assert.equal(createdPayload?.['welcomeShown'], false);
  assert.equal(newProfile.welcomeShown, false);

  const legacyMapped = mapUserDocRecord('legacy-stu-1', {
    uid: 'legacy-stu-1',
    fullName: 'Legacy Student',
    email: 'legacy@sau.edu.pk',
    role: 'student',
    status: 'active',
    emailVerified: true,
    attemptsCount: 4,
    createdAt: '2026-10-01T00:00:00.000Z',
  });
  assert.equal(legacyMapped.welcomeShown, undefined);
});

test('Welcome Celebration displays on verified student login regardless of legacy welcomeShown flag', () => {
  const settingsOn = { ...DEFAULT_CELEBRATION_SETTINGS, welcomeEnabled: true };
  const settingsOff = { ...DEFAULT_CELEBRATION_SETTINGS, welcomeEnabled: false };

  // Eligible even when welcomeShown is true or undefined (re-login & legacy accounts)
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ welcomeShown: true }),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', false),
    }),
    true,
  );
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ welcomeShown: undefined }),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', false),
    }),
    true,
  );

  // Blocked if login session is missing or already handled (refresh / navigation)
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent(),
      settings: settingsOn,
      loginSession: null,
    }),
    false,
  );
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent(),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', true),
    }),
    false,
  );

  // Unverified student must wait until verified
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ emailVerified: false }),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', false),
    }),
    false,
  );
  // Suspended student blocked
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ status: 'suspended' }),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', false),
    }),
    false,
  );
  // Admin account excluded from student welcome
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ role: 'admin' }),
      settings: settingsOn,
      loginSession: makeLoginSession('student-1', false),
    }),
    false,
  );
  // Disabled by admin
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent(),
      settings: settingsOff,
      loginSession: makeLoginSession('student-1', false),
    }),
    false,
  );
});

test('repeated login triggers Welcome again, logout triggers nothing, and refresh/navigation do not duplicate', () => {
  const sessionStorage = createMemoryStorage();
  let seq = 0;
  const nextId = () => `sess-${++seq}`;

  // 1. Initial bootstrap signed out
  const bootOut = resolveAuthTransitionLoginSession({
    event: 'auth_state_changed',
    isInitialAuthBootstrap: true,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: null,
    existingSession: loadLoginCelebrationSession(sessionStorage),
    pendingVerificationUid: loadPendingVerificationUid(sessionStorage),
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(bootOut, null);

  // 2. First login -> Welcome eligible
  const login1 = resolveAuthTransitionLoginSession({
    event: 'explicit_login',
    isInitialAuthBootstrap: false,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'stu-1', emailVerified: true, status: 'active' },
    existingSession: bootOut,
    pendingVerificationUid: loadPendingVerificationUid(sessionStorage),
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(login1?.uid, 'stu-1');
  assert.equal(login1?.handled, false);

  // 3. Celebrated once -> marked handled in sessionStorage
  const handled1 = markLoginCelebrationSessionHandled('stu-1', login1!.sessionId, sessionStorage);
  assert.equal(handled1.handled, true);

  // 4. Page refresh during active login session -> must NOT re-trigger
  const afterRefresh = resolveAuthTransitionLoginSession({
    event: 'auth_state_changed',
    isInitialAuthBootstrap: true,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'stu-1', emailVerified: true, status: 'active' },
    existingSession: loadLoginCelebrationSession(sessionStorage),
    pendingVerificationUid: loadPendingVerificationUid(sessionStorage),
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(afterRefresh?.handled, true);
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ id: 'stu-1' }),
      settings: DEFAULT_CELEBRATION_SETTINGS,
      loginSession: afterRefresh,
    }),
    false,
  );

  // 5. Cold open of already-logged-in session (empty sessionStorage, bootstrap=true) -> NO trigger
  const freshTabStorage = createMemoryStorage();
  const coldPersisted = resolveAuthTransitionLoginSession({
    event: 'auth_state_changed',
    isInitialAuthBootstrap: true,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'stu-1', emailVerified: true, status: 'active' },
    existingSession: null,
    pendingVerificationUid: null,
    createSessionId: nextId,
    storage: freshTabStorage,
  });
  assert.equal(coldPersisted, null);

  // 6. Student logs out -> clears session, no celebration
  const afterLogout = resolveAuthTransitionLoginSession({
    event: 'logout',
    isInitialAuthBootstrap: false,
    previousUid: 'stu-1',
    previousEmailVerified: true,
    nextUser: null,
    existingSession: afterRefresh,
    pendingVerificationUid: null,
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(afterLogout, null);
  assert.equal(loadLoginCelebrationSession(sessionStorage), null);

  // 7. Student logs in again -> Welcome triggers again!
  const login2 = resolveAuthTransitionLoginSession({
    event: 'explicit_login',
    isInitialAuthBootstrap: false,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'stu-1', emailVerified: true, status: 'active' },
    existingSession: afterLogout,
    pendingVerificationUid: loadPendingVerificationUid(sessionStorage),
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(login2?.uid, 'stu-1');
  assert.equal(login2?.handled, false);
  assert.notEqual(login2?.sessionId, login1?.sessionId);
  assert.equal(
    isEligibleForWelcomeCelebration({
      user: makeStudent({ id: 'stu-1' }),
      settings: DEFAULT_CELEBRATION_SETTINGS,
      loginSession: login2,
    }),
    true,
  );
});

test('unverified registration waits until email verification completes across refresh/action link', () => {
  const sessionStorage = createMemoryStorage();
  let seq = 0;
  const nextId = () => `sess-${++seq}`;

  const reg = resolveAuthTransitionLoginSession({
    event: 'explicit_register',
    isInitialAuthBootstrap: false,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'new-1', emailVerified: false, status: 'active' },
    existingSession: null,
    pendingVerificationUid: null,
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(reg, null);
  assert.equal(loadPendingVerificationUid(sessionStorage), 'new-1');

  // After verification link reloads page (initial bootstrap with emailVerified: true) -> Welcome triggers!
  const afterVerify = resolveAuthTransitionLoginSession({
    event: 'auth_state_changed',
    isInitialAuthBootstrap: true,
    previousUid: null,
    previousEmailVerified: false,
    nextUser: { uid: 'new-1', emailVerified: true, status: 'active' },
    existingSession: loadLoginCelebrationSession(sessionStorage),
    pendingVerificationUid: loadPendingVerificationUid(sessionStorage),
    createSessionId: nextId,
    storage: sessionStorage,
  });
  assert.equal(afterVerify?.uid, 'new-1');
  assert.equal(afterVerify?.handled, false);
  assert.equal(loadPendingVerificationUid(sessionStorage), null);
});

test('priority controller shows New Year over Welcome when both are enabled and never shows two at once', () => {
  const bothOn = {
    ...DEFAULT_CELEBRATION_SETTINGS,
    welcomeEnabled: true,
    newYearEnabled: true,
    newYearRevision: 1,
  };
  const student = makeStudent({ emailVerified: true });
  const loginSess = makeLoginSession(student.id, false);

  // Both eligible -> New Year wins priority; Welcome does NOT run
  const firstPick = resolveNextCelebration({
    authReady: true,
    siteDataReady: true,
    user: student,
    pathname: '/dashboard',
    settings: bothOn,
    hasSeenNewYearCampaign: false,
    shownThisVisit: false,
    loginSession: loginSess,
  });
  assert.equal(firstPick, 'new_year');

  // Same visit after New Year dismissed -> shownThisVisit & handled loginSession suppress double-modal
  const sameVisit = resolveNextCelebration({
    authReady: true,
    siteDataReady: true,
    user: student,
    pathname: '/dashboard',
    settings: bothOn,
    hasSeenNewYearCampaign: true,
    shownThisVisit: true,
    loginSession: makeLoginSession(student.id, true),
  });
  assert.equal(sameVisit, null);

  // Next login after New Year disabled -> Welcome shows on fresh login!
  const nextLoginWelcomeOnly = resolveNextCelebration({
    authReady: true,
    siteDataReady: true,
    user: student,
    pathname: '/dashboard',
    settings: { ...bothOn, newYearEnabled: false },
    hasSeenNewYearCampaign: true,
    shownThisVisit: false,
    loginSession: makeLoginSession(student.id, false, 'sess-2'),
  });
  assert.equal(nextLoginWelcomeOnly, 'welcome');
});

test('never interrupts active live tests, test instructions, auth routes, or admin console', () => {
  const bothOn = {
    ...DEFAULT_CELEBRATION_SETTINGS,
    welcomeEnabled: true,
    newYearEnabled: true,
  };
  const student = makeStudent({ emailVerified: true });
  const loginSess = makeLoginSession(student.id, false);

  const blockedPaths = [
    '/test/mock-1/live',
    '/test/past-2025/instructions',
    '/login',
    '/register',
    '/verify-email',
    '/auth/action',
    '/admin',
    '/admin/mcq-upload',
  ];

  for (const path of blockedPaths) {
    assert.equal(isCelebrationBlockedRoute(path), true, `Expected blocked route: ${path}`);
    assert.equal(
      resolveNextCelebration({
        authReady: true,
        siteDataReady: true,
        user: student,
        pathname: path,
        settings: bothOn,
        hasSeenNewYearCampaign: false,
        shownThisVisit: false,
        loginSession: loginSess,
      }),
      null,
      `Expected null celebration on ${path}`,
    );
  }

  assert.equal(isCelebrationBlockedRoute('/dashboard'), false);
  assert.equal(isCelebrationBlockedRoute('/mock-tests'), false);
  assert.equal(isCelebrationBlockedRoute('/notes/library'), false);
});

test('New Year campaign revisioning & reset ensure OFF->ON re-enablement is never blocked by old localStorage', () => {
  const storage = createMemoryStorage();

  // First activation: OFF -> ON creates revision 1
  const act1 = buildCelebrationSettingsForSave(undefined, {
    welcomeEnabled: true,
    newYearEnabled: true,
    newYearCampaignName: 'New Year 2027',
    newYearCampaignId: 'new-year-2027',
  });
  assert.equal(act1.newYearRevision, 1);
  assert.equal(hasSeenNewYearCampaign('new-year-2027', 'stu-a', storage, act1.newYearRevision), false);

  // Student sees activation 1
  markNewYearCampaignSeen('new-year-2027', 'stu-a', storage, act1.newYearRevision);
  assert.equal(hasSeenNewYearCampaign('new-year-2027', 'stu-a', storage, act1.newYearRevision), true);
  // Another student still sees activation 1
  assert.equal(hasSeenNewYearCampaign('new-year-2027', 'stu-b', storage, act1.newYearRevision), false);

  // Admin disables New Year (keeps revision 1)
  const disabled = buildCelebrationSettingsForSave(act1, {
    welcomeEnabled: true,
    newYearEnabled: false,
    newYearCampaignName: 'New Year 2027',
    newYearCampaignId: 'new-year-2027',
  });
  assert.equal(disabled.newYearEnabled, false);
  assert.equal(disabled.newYearRevision, 1);

  // Admin enables New Year again -> revision increments to 2!
  const act2 = buildCelebrationSettingsForSave(disabled, {
    welcomeEnabled: true,
    newYearEnabled: true,
    newYearCampaignName: 'New Year 2027',
    newYearCampaignId: 'new-year-2027',
  });
  assert.equal(act2.newYearRevision, 2);
  // Even without visiting while OFF, stu-a's old localStorage flag for rev 1 does NOT block rev 2!
  assert.equal(hasSeenNewYearCampaign('new-year-2027', 'stu-a', storage, act2.newYearRevision), false);

  // clearNewYearCampaignSeen also wipes unversioned/versioned keys cleanly
  markNewYearCampaignSeen('new-year-2027', 'stu-a', storage, undefined);
  clearNewYearCampaignSeen('new-year-2027', 'stu-a', storage, act2.newYearRevision);
  assert.equal(hasSeenNewYearCampaign('new-year-2027', 'stu-a', storage, undefined), false);

  assert.notEqual(
    buildNewYearCampaignStorageKey('new-year-2027', 'stu-a', 1),
    buildNewYearCampaignStorageKey('new-year-2027', 'stu-a', 2),
  );
});

test('campaign input validation rejects empty names and unsafe campaign IDs', () => {
  assert.equal(
    validateCelebrationSettingsInput({
      welcomeEnabled: true,
      newYearEnabled: true,
      newYearCampaignName: '  New Year 2028  ',
      newYearCampaignId: 'new-year-2028',
    }).ok,
    true,
  );
  assert.equal(
    validateCelebrationSettingsInput({
      welcomeEnabled: true,
      newYearEnabled: true,
      newYearCampaignName: '   ',
      newYearCampaignId: 'new-year-2028',
    }).ok,
    false,
  );
  assert.equal(
    validateCelebrationSettingsInput({
      welcomeEnabled: true,
      newYearEnabled: true,
      newYearCampaignName: 'New Year 2028',
      newYearCampaignId: 'invalid space/id!',
    }).ok,
    false,
  );
});

test('public homepage New Year display works when logged out on / only, while unverified users wait', () => {
  const nyOnly = {
    ...DEFAULT_CELEBRATION_SETTINGS,
    welcomeEnabled: false,
    newYearEnabled: true,
    newYearRevision: 1,
  };

  assert.equal(
    isEligibleForNewYearCelebration({
      user: null,
      pathname: '/',
      settings: nyOnly,
      hasSeenCampaign: false,
    }),
    true,
  );
  assert.equal(
    isEligibleForNewYearCelebration({
      user: null,
      pathname: '/announcements',
      settings: nyOnly,
      hasSeenCampaign: false,
    }),
    false,
  );
  assert.equal(
    isEligibleForNewYearCelebration({
      user: makeStudent({ emailVerified: false }),
      pathname: '/dashboard',
      settings: nyOnly,
      hasSeenCampaign: false,
    }),
    false,
  );
});
