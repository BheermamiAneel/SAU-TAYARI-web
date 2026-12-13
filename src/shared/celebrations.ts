import { DEFAULT_CELEBRATION_SETTINGS } from './seedDefaults';
import type { CelebrationSettings, UserPublic } from './types';

export type ActiveCelebrationKind = 'welcome' | 'new_year' | null;

export const NEW_YEAR_AUTO_CLOSE_MS = 7000;

const CAMPAIGN_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const CAMPAIGN_STORAGE_PREFIX = 'sau_tayari_celebration_campaign_';
const LOGIN_CELEBRATION_SESSION_KEY = 'sau_tayari_login_celebration_session';
const PENDING_VERIFICATION_UID_KEY = 'sau_tayari_pending_verify_welcome_uid';
const MAX_NEW_YEAR_REVISION = 1_000_000;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface LoginCelebrationSession {
  uid: string;
  sessionId: string;
  handled: boolean;
}

function getDefaultSessionStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getDefaultLocalStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeRevision(raw: unknown): number | undefined {
  if (
    typeof raw === 'number' &&
    Number.isInteger(raw) &&
    raw >= 1 &&
    raw <= MAX_NEW_YEAR_REVISION
  ) {
    return raw;
  }
  return undefined;
}

export function normalizeCelebrationSettings(raw: unknown): CelebrationSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CELEBRATION_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const rawName =
    typeof obj.newYearCampaignName === 'string' ? obj.newYearCampaignName.trim() : '';
  const rawId = typeof obj.newYearCampaignId === 'string' ? obj.newYearCampaignId.trim() : '';
  const newYearRevision = normalizeRevision(obj.newYearRevision);

  return {
    welcomeEnabled:
      typeof obj.welcomeEnabled === 'boolean'
        ? obj.welcomeEnabled
        : DEFAULT_CELEBRATION_SETTINGS.welcomeEnabled,
    newYearEnabled:
      typeof obj.newYearEnabled === 'boolean'
        ? obj.newYearEnabled
        : DEFAULT_CELEBRATION_SETTINGS.newYearEnabled,
    newYearCampaignName:
      rawName.length >= 1 && rawName.length <= 100
        ? rawName
        : DEFAULT_CELEBRATION_SETTINGS.newYearCampaignName,
    newYearCampaignId: CAMPAIGN_ID_RE.test(rawId)
      ? rawId
      : DEFAULT_CELEBRATION_SETTINGS.newYearCampaignId,
    ...(newYearRevision !== undefined ? { newYearRevision } : {}),
  };
}

export function validateCelebrationSettingsInput(
  input: CelebrationSettings,
): { ok: true; value: CelebrationSettings } | { ok: false; error: string } {
  const name = input.newYearCampaignName.trim();
  const id = input.newYearCampaignId.trim();
  const rev = normalizeRevision(input.newYearRevision);

  if (name.length < 1 || name.length > 100) {
    return {
      ok: false,
      error: 'Campaign name must be between 1 and 100 characters.',
    };
  }
  if (!CAMPAIGN_ID_RE.test(id)) {
    return {
      ok: false,
      error:
        'Campaign ID must be 1-128 characters using only letters, numbers, hyphens (-), or underscores (_).',
    };
  }

  return {
    ok: true,
    value: {
      welcomeEnabled: Boolean(input.welcomeEnabled),
      newYearEnabled: Boolean(input.newYearEnabled),
      newYearCampaignName: name,
      newYearCampaignId: id,
      ...(rev !== undefined ? { newYearRevision: rev } : {}),
    },
  };
}

export function buildCelebrationSettingsForSave(
  previousRaw: unknown,
  validatedInput: CelebrationSettings,
): CelebrationSettings {
  const hasPrevious = Boolean(previousRaw && typeof previousRaw === 'object');
  const prevNorm = normalizeCelebrationSettings(previousRaw);
  const prevRevision = prevNorm.newYearRevision ?? 0;

  if (validatedInput.newYearEnabled) {
    const isFreshActivation =
      !hasPrevious ||
      !prevNorm.newYearEnabled ||
      prevNorm.newYearCampaignId !== validatedInput.newYearCampaignId;
    const nextRevision = isFreshActivation
      ? prevRevision >= MAX_NEW_YEAR_REVISION
        ? 1
        : Math.max(1, prevRevision + 1)
      : Math.max(1, prevRevision || 1);

    return {
      welcomeEnabled: validatedInput.welcomeEnabled,
      newYearEnabled: true,
      newYearCampaignName: validatedInput.newYearCampaignName,
      newYearCampaignId: validatedInput.newYearCampaignId,
      newYearRevision: nextRevision,
    };
  }

  return {
    welcomeEnabled: validatedInput.welcomeEnabled,
    newYearEnabled: false,
    newYearCampaignName: validatedInput.newYearCampaignName,
    newYearCampaignId: validatedInput.newYearCampaignId,
    ...(prevRevision >= 1 ? { newYearRevision: prevRevision } : {}),
  };
}

export function areCelebrationSettingsEqual(
  a: CelebrationSettings | undefined,
  b: CelebrationSettings | undefined,
): boolean {
  const normA = normalizeCelebrationSettings(a);
  const normB = normalizeCelebrationSettings(b);
  return (
    normA.welcomeEnabled === normB.welcomeEnabled &&
    normA.newYearEnabled === normB.newYearEnabled &&
    normA.newYearCampaignName === normB.newYearCampaignName &&
    normA.newYearCampaignId === normB.newYearCampaignId &&
    (normA.newYearRevision ?? 0) === (normB.newYearRevision ?? 0)
  );
}

/**
 * Routes where no celebration modal should ever interrupt the user:
 * - Active mock test / live exam sessions (/test/:id/live)
 * - Test instruction screen right before entering an exam (/test/:id/instructions)
 * - Authentication & email verification routes (/login, /register, /verify-email, /auth/action)
 * - Admin management workspace (/admin, /admin/*)
 */
export function isCelebrationBlockedRoute(pathname: string): boolean {
  const clean = pathname.trim().toLowerCase();
  if (!clean) return false;
  if (/^\/test\/[^/]+\/(live|instructions)(\/|$)/.test(clean)) {
    return true;
  }
  if (
    clean === '/login' ||
    clean === '/register' ||
    clean === '/verify-email' ||
    clean === '/auth/action'
  ) {
    return true;
  }
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return true;
  }
  return false;
}

export function buildNewYearCampaignStorageKey(
  campaignId: string,
  userId?: string | null,
  revision?: number,
): string {
  const cleanCampaign = CAMPAIGN_ID_RE.test(campaignId.trim())
    ? campaignId.trim()
    : DEFAULT_CELEBRATION_SETTINGS.newYearCampaignId;
  const scope = userId && userId.trim() ? `user_${userId.trim()}` : 'device';
  const rev = normalizeRevision(revision);
  return rev !== undefined
    ? `${CAMPAIGN_STORAGE_PREFIX}${cleanCampaign}_r${rev}_${scope}`
    : `${CAMPAIGN_STORAGE_PREFIX}${cleanCampaign}_${scope}`;
}

export function hasSeenNewYearCampaign(
  campaignId: string,
  userId?: string | null,
  storage: StorageLike | null = getDefaultLocalStorage(),
  revision?: number,
): boolean {
  if (!storage) return false;
  try {
    const scopedKey = buildNewYearCampaignStorageKey(campaignId, userId, revision);
    return storage.getItem(scopedKey) === '1';
  } catch {
    return false;
  }
}

export function markNewYearCampaignSeen(
  campaignId: string,
  userId?: string | null,
  storage: StorageLike | null = getDefaultLocalStorage(),
  revision?: number,
): void {
  if (!storage) return;
  try {
    const scopedKey = buildNewYearCampaignStorageKey(campaignId, userId, revision);
    storage.setItem(scopedKey, '1');
  } catch {
    // Non-fatal if storage is disabled or full
  }
}

export function clearNewYearCampaignSeen(
  campaignId: string,
  userId?: string | null,
  storage: StorageLike | null = getDefaultLocalStorage(),
  revision?: number,
): void {
  if (!storage) return;
  try {
    const keys = [
      buildNewYearCampaignStorageKey(campaignId, userId, undefined),
      ...(revision !== undefined
        ? [buildNewYearCampaignStorageKey(campaignId, userId, revision)]
        : []),
    ];
    for (const key of keys) {
      if (typeof storage.removeItem === 'function') {
        storage.removeItem(key);
      } else {
        storage.setItem(key, '');
      }
    }
  } catch {
    // Ignore storage removal errors
  }
}

export function loadLoginCelebrationSession(
  storage: StorageLike | null = getDefaultSessionStorage(),
): LoginCelebrationSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(LOGIN_CELEBRATION_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LoginCelebrationSession>;
    if (
      typeof parsed?.uid === 'string' &&
      parsed.uid.trim() &&
      typeof parsed.sessionId === 'string' &&
      parsed.sessionId.trim()
    ) {
      return {
        uid: parsed.uid.trim(),
        sessionId: parsed.sessionId.trim(),
        handled: Boolean(parsed.handled),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLoginCelebrationSession(
  session: LoginCelebrationSession,
  storage: StorageLike | null = getDefaultSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(LOGIN_CELEBRATION_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Non-fatal
  }
}

export function markLoginCelebrationSessionHandled(
  uid: string,
  sessionId: string,
  storage: StorageLike | null = getDefaultSessionStorage(),
): LoginCelebrationSession {
  const next: LoginCelebrationSession = {
    uid,
    sessionId,
    handled: true,
  };
  saveLoginCelebrationSession(next, storage);
  return next;
}

export function clearLoginCelebrationSession(
  storage: StorageLike | null = getDefaultSessionStorage(),
): void {
  if (!storage) return;
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(LOGIN_CELEBRATION_SESSION_KEY);
    } else {
      storage.setItem(LOGIN_CELEBRATION_SESSION_KEY, '');
    }
  } catch {
    // Ignore
  }
}

export function loadPendingVerificationUid(
  storage: StorageLike | null = getDefaultSessionStorage(),
): string | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(PENDING_VERIFICATION_UID_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function savePendingVerificationUid(
  uid: string,
  storage: StorageLike | null = getDefaultSessionStorage(),
): void {
  if (!storage || !uid.trim()) return;
  try {
    storage.setItem(PENDING_VERIFICATION_UID_KEY, uid.trim());
  } catch {
    // Non-fatal
  }
}

export function clearPendingVerificationUid(
  storage: StorageLike | null = getDefaultSessionStorage(),
): void {
  if (!storage) return;
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(PENDING_VERIFICATION_UID_KEY);
    } else {
      storage.setItem(PENDING_VERIFICATION_UID_KEY, '');
    }
  } catch {
    // Ignore
  }
}

/**
 * Resolves session-aware login celebration trigger across auth transitions:
 * - Genuine signed-out -> signed-in (or account switch / email verification completion)
 *   creates an unhandled `LoginCelebrationSession` so Welcome displays once for that login.
 * - Page refresh during an active login session (auth-state initialization) or duplicate
 *   auth callbacks preserve handled state and NEVER re-trigger Welcome.
 * - Logout / sign-out / suspended accounts clear session state cleanly.
 */
export function resolveAuthTransitionLoginSession(params: {
  event: 'auth_state_changed' | 'explicit_login' | 'explicit_register' | 'refresh_user' | 'logout';
  isInitialAuthBootstrap: boolean;
  previousUid: string | null;
  previousEmailVerified: boolean;
  nextUser: {
    uid: string;
    emailVerified: boolean;
    status?: 'active' | 'suspended';
  } | null;
  existingSession: LoginCelebrationSession | null;
  pendingVerificationUid: string | null;
  createSessionId: () => string;
  storage?: StorageLike | null;
}): LoginCelebrationSession | null {
  const {
    event,
    isInitialAuthBootstrap,
    previousUid,
    previousEmailVerified,
    nextUser,
    existingSession,
    pendingVerificationUid,
    createSessionId,
    storage = getDefaultSessionStorage(),
  } = params;

  if (event === 'logout' || !nextUser || nextUser.status === 'suspended') {
    clearLoginCelebrationSession(storage);
    clearPendingVerificationUid(storage);
    return null;
  }

  const uid = nextUser.uid;
  const emailVerified = Boolean(nextUser.emailVerified);

  if (!emailVerified) {
    savePendingVerificationUid(uid, storage);
    clearLoginCelebrationSession(storage);
    return null;
  }

  if (pendingVerificationUid === uid) {
    clearPendingVerificationUid(storage);
    const created: LoginCelebrationSession = {
      uid,
      sessionId: createSessionId(),
      handled: false,
    };
    saveLoginCelebrationSession(created, storage);
    return created;
  }

  if (event === 'explicit_register') {
    clearPendingVerificationUid(storage);
    const created: LoginCelebrationSession = {
      uid,
      sessionId: createSessionId(),
      handled: false,
    };
    saveLoginCelebrationSession(created, storage);
    return created;
  }

  if (event === 'explicit_login') {
    if (existingSession && existingSession.uid === uid && previousUid === uid) {
      return existingSession;
    }
    clearPendingVerificationUid(storage);
    const created: LoginCelebrationSession = {
      uid,
      sessionId: createSessionId(),
      handled: false,
    };
    saveLoginCelebrationSession(created, storage);
    return created;
  }

  if (event === 'refresh_user') {
    if (previousUid === uid && !previousEmailVerified) {
      clearPendingVerificationUid(storage);
      const created: LoginCelebrationSession = {
        uid,
        sessionId: createSessionId(),
        handled: false,
      };
      saveLoginCelebrationSession(created, storage);
      return created;
    }
    return existingSession && existingSession.uid === uid ? existingSession : null;
  }

  // event === 'auth_state_changed'
  if (isInitialAuthBootstrap) {
    if (existingSession && existingSession.uid === uid) {
      return existingSession;
    }
    return null;
  }

  if (previousUid !== uid || (previousUid === uid && !previousEmailVerified)) {
    clearPendingVerificationUid(storage);
    const created: LoginCelebrationSession = {
      uid,
      sessionId: createSessionId(),
      handled: false,
    };
    saveLoginCelebrationSession(created, storage);
    return created;
  }

  return existingSession && existingSession.uid === uid ? existingSession : null;
}

/**
 * Welcome Celebration displays on EVERY verified student login (including re-login
 * after logout or login on another device) when enabled by Admin, without relying
 * on any permanent account-level flag (`welcomeShown`).
 */
export function isEligibleForWelcomeCelebration(params: {
  user: UserPublic | null | undefined;
  settings: CelebrationSettings;
  loginSession: LoginCelebrationSession | null | undefined;
}): boolean {
  const { user, settings, loginSession } = params;
  if (!settings.welcomeEnabled) return false;
  if (!user) return false;
  if (user.role !== 'student') return false;
  if (user.status !== 'active') return false;
  if (user.emailVerified !== true) return false;
  if (!loginSession || loginSession.uid !== user.id || loginSession.handled) return false;
  return true;
}

/**
 * New Year 2027 eligibility:
 * - Must be enabled by Admin (`newYearEnabled === true`).
 * - Shows once per student account/device for the active `(newYearCampaignId, newYearRevision)`.
 * - For signed-in accounts, waits until active + emailVerified so unverified
 *   accounts complete verification cleanly first.
 * - Also supports first-visit landing homepage (`/`) for public devices when logged out.
 */
export function isEligibleForNewYearCelebration(params: {
  user: UserPublic | null | undefined;
  pathname: string;
  settings: CelebrationSettings;
  hasSeenCampaign: boolean;
}): boolean {
  const { user, pathname, settings, hasSeenCampaign } = params;
  if (!settings.newYearEnabled) return false;
  if (hasSeenCampaign) return false;
  if (isCelebrationBlockedRoute(pathname)) return false;

  if (user) {
    if (user.status !== 'active') return false;
    if (user.emailVerified !== true) return false;
    return true;
  }

  return pathname === '/';
}

/**
 * Centralized Celebration Priority & Conflict Prevention Controller:
 * - Never returns two celebrations at once.
 * - Never triggers while data/auth isn't ready, while an overlay is already active,
 *   or during a visit that already showed a celebration.
 * - Never interrupts active exam / auth / admin routes.
 * - New Year takes priority over Welcome when both are eligible.
 */
export function resolveNextCelebration(params: {
  authReady: boolean;
  siteDataReady: boolean;
  user: UserPublic | null | undefined;
  pathname: string;
  settings: CelebrationSettings;
  hasSeenNewYearCampaign: boolean;
  shownThisVisit: boolean;
  loginSession: LoginCelebrationSession | null | undefined;
}): ActiveCelebrationKind {
  const {
    authReady,
    siteDataReady,
    user,
    pathname,
    settings,
    hasSeenNewYearCampaign: seenCampaign,
    shownThisVisit,
    loginSession,
  } = params;

  if (!authReady || !siteDataReady) return null;
  if (shownThisVisit) return null;
  if (isCelebrationBlockedRoute(pathname)) return null;

  if (
    isEligibleForNewYearCelebration({
      user,
      pathname,
      settings,
      hasSeenCampaign: seenCampaign,
    })
  ) {
    return 'new_year';
  }

  if (
    isEligibleForWelcomeCelebration({
      user,
      settings,
      loginSession,
    })
  ) {
    return 'welcome';
  }

  return null;
}
