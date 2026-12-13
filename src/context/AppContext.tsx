import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { mapFirebaseErrorMessage } from '../lib/firestoreErrors';
import {
  DEFAULT_SITE_SETTINGS,
  SEED_ANNOUNCEMENTS,
} from '../lib/defaultSeedData';
import {
  changeOwnPassword,
  fetchPublishedAnnouncements,
  fetchSiteSettingsAndBootstrapStatus,
  fetchStudentNotificationState,
  saveAdminCelebrationSettings,
  saveStudentNotificationState,
  syncUserProfileOnAuth,
  updateOwnProfileName,
} from '../lib/firestoreService';
import { clearAdminUserDirectoryCache } from '../lib/adminAnalyticsService';
import {
  invalidateCachePrefix,
  invalidateSessionQueryCaches,
} from '../lib/queryCache';
import {
  hasAdminAccess,
  isAuthorizedAdminEmail,
} from '../shared/adminAuth';
import {
  applyMarkAllAnnouncementsRead,
  applyMarkAnnouncementRead,
  createEmptyStudentNotificationState,
  getUnreadAnnouncementsCount,
  isAnnouncementReadForStudent,
  loadLocalStudentNotificationState,
  saveLocalStudentNotificationState,
  type StudentNotificationState,
} from '../shared/announcements';
import {
  clearPendingAuthRedirect,
} from '../shared/authRedirect';
import {
  createAuthSessionCoordinator,
  type AuthIdentitySnapshot,
} from '../shared/authSync';
import {
  buildVerificationActionCodeSettings,
  sendVerificationEmailWithSettings,
} from '../shared/emailVerification';
import {
  loadLoginCelebrationSession,
  loadPendingVerificationUid,
  markLoginCelebrationSessionHandled,
  resolveAuthTransitionLoginSession,
  type LoginCelebrationSession,
} from '../shared/celebrations';
import {
  loadNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPreferences,
} from '../utils/mobileStats';
import type {
  AnnouncementRecord,
  CelebrationSettings,
  SiteSettings,
  UserPublic,
} from '../shared/types';

interface AppContextValue {
  user: UserPublic | null;
  firebaseUser: FirebaseUser | null;
  isAdmin: boolean;
  isUnverifiedAdmin: boolean;
  authReady: boolean;
  siteSettings: SiteSettings;
  isSeeded: boolean;
  siteDataReady: boolean;
  siteDataError: string | null;
  announcements: AnnouncementRecord[];
  unreadAnnouncementsCount: number;
  isAnnouncementRead: (ann: AnnouncementRecord) => boolean;
  markAnnouncementRead: (announcementId: string) => Promise<void>;
  markAllAnnouncementsRead: () => Promise<void>;
  notificationPrefs: NotificationPreferences;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  refreshUser: () => Promise<UserPublic | null>;
  refreshSiteData: (force?: boolean) => Promise<void>;
  refreshSiteSettings: (force?: boolean) => Promise<SiteSettings>;
  saveCelebrationSettings: (next: CelebrationSettings) => Promise<CelebrationSettings>;
  loginCelebrationSession: LoginCelebrationSession | null;
  consumeLoginCelebrationSession: (uid: string, sessionId: string) => void;
  login: (email: string, password: string) => Promise<UserPublic>;
  register: (fullName: string, email: string, password: string) => Promise<UserPublic>;
  updateProfileName: (fullName: string) => Promise<UserPublic>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authIdentity, setAuthIdentity] = useState<AuthIdentitySnapshot | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [isSeeded, setIsSeeded] = useState(false);
  const [siteDataReady, setSiteDataReady] = useState(false);
  const [siteDataError, setSiteDataError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [notificationState, setNotificationState] = useState<StudentNotificationState | null>(null);
  const [loginCelebrationSession, setLoginCelebrationSession] =
    useState<LoginCelebrationSession | null>(() => loadLoginCelebrationSession());
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(() =>
    loadNotificationPrefs(),
  );
  const pendingFullNameRef = useRef<string | undefined>(undefined);
  const latestUserRef = useRef<UserPublic | null>(null);
  latestUserRef.current = user;
  const latestNotificationStateRef = useRef<StudentNotificationState | null>(null);
  latestNotificationStateRef.current = notificationState;
  const latestAnnouncementsRef = useRef<AnnouncementRecord[]>([]);
  latestAnnouncementsRef.current = announcements;
  const latestLoginSessionRef = useRef<LoginCelebrationSession | null>(null);
  latestLoginSessionRef.current = loginCelebrationSession;
  const lastAuthenticatedUidRef = useRef<string | null>(null);
  const initialAuthResolvedRef = useRef(false);
  const lastAuthTransitionUidRef = useRef<string | null>(null);
  const lastAuthTransitionVerifiedRef = useRef(false);
  const explicitAuthInFlightRef = useRef(false);

  const clearAccountSessionCaches = useCallback(() => {
    invalidateSessionQueryCaches();
    clearAdminUserDirectoryCache();
  }, []);

  const createLoginSessionId = useCallback(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `lsess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }, []);

  const applyLoginTransition = useCallback(
    (params: {
      event:
        | 'auth_state_changed'
        | 'explicit_login'
        | 'explicit_register'
        | 'refresh_user'
        | 'logout';
      isInitialAuthBootstrap: boolean;
      nextUser: {
        uid: string;
        emailVerified: boolean;
        status?: 'active' | 'suspended';
      } | null;
    }) => {
      const nextSession = resolveAuthTransitionLoginSession({
        event: params.event,
        isInitialAuthBootstrap: params.isInitialAuthBootstrap,
        previousUid: lastAuthTransitionUidRef.current,
        previousEmailVerified: lastAuthTransitionVerifiedRef.current,
        nextUser: params.nextUser,
        existingSession: latestLoginSessionRef.current ?? loadLoginCelebrationSession(),
        pendingVerificationUid: loadPendingVerificationUid(),
        createSessionId: createLoginSessionId,
      });

      if (
        params.event === 'logout' ||
        !params.nextUser ||
        params.nextUser.status === 'suspended'
      ) {
        lastAuthTransitionUidRef.current = null;
        lastAuthTransitionVerifiedRef.current = false;
      } else {
        lastAuthTransitionUidRef.current = params.nextUser.uid;
        lastAuthTransitionVerifiedRef.current = Boolean(params.nextUser.emailVerified);
      }
      setLoginCelebrationSession(nextSession);
      return nextSession;
    },
    [createLoginSessionId],
  );

  const consumeLoginCelebrationSession = useCallback((uid: string, sessionId: string) => {
    const handled = markLoginCelebrationSessionHandled(uid, sessionId);
    setLoginCelebrationSession(handled);
  }, []);

  const coordinator = useMemo(
    () =>
      createAuthSessionCoordinator<FirebaseUser>({
        getCurrentAuthUser: () => auth.currentUser,
        syncProfile: (fbUser, explicitFullName) =>
          syncUserProfileOnAuth(fbUser, explicitFullName),
        signOutAuth: () => signOut(auth),
        getExplicitFullName: () => pendingFullNameRef.current,
        applyState: (next) => {
          setFirebaseUser(next.firebaseUser);
          setAuthIdentity(next.authIdentity);
          setUser(next.user);
          setAuthReady(next.authReady);
        },
      }),
    [],
  );

  const isAdmin = hasAdminAccess(user, authIdentity);
  const isUnverifiedAdmin = Boolean(
    authIdentity &&
      isAuthorizedAdminEmail(authIdentity.email) &&
      authIdentity.emailVerified !== true,
  );

  useEffect(() => {
    setNotificationPrefs(loadNotificationPrefs(user?.id));
  }, [user?.id]);

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPreferences>) => {
      setNotificationPrefs((prev) => {
        const next = { ...prev, ...patch };
        saveNotificationPrefs(next, user?.id);
        return next;
      });
    },
    [user?.id],
  );

  const lastSiteRefreshMsRef = useRef<number>(0);

  const refreshSiteSettings = useCallback(async (force = true): Promise<SiteSettings> => {
    try {
      const { settings, isSeeded: seeded } = await fetchSiteSettingsAndBootstrapStatus(force);
      setSiteSettings(settings);
      setIsSeeded(seeded);
      setSiteDataError(null);
      lastSiteRefreshMsRef.current = Date.now();
      return settings;
    } catch (err) {
      const message = mapFirebaseErrorMessage(err);
      setSiteDataError(message);
      throw new Error(message);
    } finally {
      setSiteDataReady(true);
    }
  }, []);

  const refreshSiteData = useCallback(async (force = false) => {
    try {
      if (force) {
        invalidateCachePrefix('siteSettings:');
        invalidateCachePrefix('announcements:');
      }
      const [{ settings, isSeeded: seeded }, initialAnns] = await Promise.all([
        fetchSiteSettingsAndBootstrapStatus(force),
        fetchPublishedAnnouncements(100, true),
      ]);
      setSiteSettings(settings);
      setIsSeeded(seeded);
      setSiteDataError(null);
      const publishedAnns =
        !seeded && initialAnns.length === 0
          ? SEED_ANNOUNCEMENTS.filter((a) => a.isPublished && !a.isArchived)
          : initialAnns;
      setAnnouncements(publishedAnns);
      lastSiteRefreshMsRef.current = Date.now();
    } catch (err) {
      setSiteDataError(mapFirebaseErrorMessage(err));
    } finally {
      setSiteDataReady(true);
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<UserPublic | null> => {
    try {
      const uid = auth.currentUser?.uid || latestUserRef.current?.id;
      if (uid) {
        invalidateCachePrefix(`authSync:${uid}:`);
      }
      const refreshed = await coordinator.refreshCurrentUser(latestUserRef.current);
      if (refreshed) {
        applyLoginTransition({
          event: 'refresh_user',
          isInitialAuthBootstrap: false,
          nextUser: {
            uid: refreshed.id,
            emailVerified: refreshed.emailVerified,
            status: refreshed.status,
          },
        });
      } else if (!auth.currentUser) {
        applyLoginTransition({
          event: 'logout',
          isInitialAuthBootstrap: false,
          nextUser: null,
        });
      }
      return refreshed;
    } finally {
      setAuthReady(true);
    }
  }, [applyLoginTransition, coordinator]);

  useEffect(() => {
    void refreshSiteData(false);
    const handleOnline = () => {
      void refreshSiteData(true);
    };
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSiteRefreshMsRef.current >= 5 * 60_000
      ) {
        void refreshSiteData(false);
      }
    };
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const unsubscribe = onAuthStateChanged(auth, (nextFirebaseUser) => {
      const isBootstrap = !initialAuthResolvedRef.current;
      initialAuthResolvedRef.current = true;

      const nextUid = nextFirebaseUser?.uid ?? null;
      if (lastAuthenticatedUidRef.current && lastAuthenticatedUidRef.current !== nextUid) {
        clearAccountSessionCaches();
      }
      lastAuthenticatedUidRef.current = nextUid;

      if (explicitAuthInFlightRef.current) {
        return;
      }

      if (!nextFirebaseUser) {
        applyLoginTransition({
          event: 'logout',
          isInitialAuthBootstrap: isBootstrap,
          nextUser: null,
        });
        void coordinator.handleAuthStateChanged(null);
        return;
      }

      const uidChangedAfterBoot =
        !isBootstrap && lastAuthTransitionUidRef.current !== nextFirebaseUser.uid;
      void (async () => {
        if (uidChangedAfterBoot) {
          void refreshSiteSettings(true).catch(() => {});
        }
        await coordinator.handleAuthStateChanged(nextFirebaseUser);
        if (explicitAuthInFlightRef.current) return;
        const settled = latestUserRef.current;
        if (settled && settled.id === nextFirebaseUser.uid) {
          applyLoginTransition({
            event: 'auth_state_changed',
            isInitialAuthBootstrap: isBootstrap,
            nextUser: {
              uid: settled.id,
              emailVerified: settled.emailVerified,
              status: settled.status,
            },
          });
        } else if (!auth.currentUser) {
          applyLoginTransition({
            event: 'logout',
            isInitialAuthBootstrap: isBootstrap,
            nextUser: null,
          });
        }
      })();
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      coordinator.invalidateEpoch();
      unsubscribe();
    };
  }, [
    applyLoginTransition,
    clearAccountSessionCaches,
    coordinator,
    refreshSiteData,
    refreshSiteSettings,
  ]);

  // Strict per-student notification read/unread synchronization (one-time cached fetch + local instant load)
  useEffect(() => {
    if (!authReady || !user?.id) {
      setNotificationState(null);
      return;
    }

    const uid = user.id;
    const localState = loadLocalStudentNotificationState(uid);
    setNotificationState(localState || createEmptyStudentNotificationState(uid));

    let active = true;
    void fetchStudentNotificationState(uid).then((remoteState) => {
      if (!active) return;
      const hasRemoteUpdates =
        remoteState.readIds.length > 0 || remoteState.readAllBeforeMs > 0;
      if (hasRemoteUpdates) {
        setNotificationState(remoteState);
        saveLocalStudentNotificationState(remoteState);
      }
    });

    return () => {
      active = false;
    };
  }, [authReady, user?.id]);

  const isAnnouncementRead = useCallback(
    (ann: AnnouncementRecord): boolean => {
      if (!user?.id) return false;
      return isAnnouncementReadForStudent(ann, notificationState);
    },
    [notificationState, user?.id],
  );

  const unreadAnnouncementsCount = useMemo(() => {
    if (!user?.id) return 0;
    const visibleAnnouncements = notificationPrefs.announcementAlerts
      ? notificationPrefs.importantDeadlines
        ? announcements
        : announcements.filter((a) => !a.isImportant)
      : [];
    return getUnreadAnnouncementsCount(visibleAnnouncements, notificationState);
  }, [
    announcements,
    notificationPrefs.announcementAlerts,
    notificationPrefs.importantDeadlines,
    notificationState,
    user?.id,
  ]);

  const markAnnouncementRead = useCallback(
    async (announcementId: string) => {
      const uid = latestUserRef.current?.id;
      if (!uid || !announcementId) return;
      const targetAnn = latestAnnouncementsRef.current.find((a) => a.id === announcementId);
      if (
        targetAnn &&
        isAnnouncementReadForStudent(targetAnn, latestNotificationStateRef.current)
      ) {
        return;
      }
      const prevState = latestNotificationStateRef.current;
      const nextState = applyMarkAnnouncementRead(prevState, uid, announcementId);
      if (
        prevState &&
        prevState.readAllBeforeMs === nextState.readAllBeforeMs &&
        prevState.readIds.length === nextState.readIds.length &&
        prevState.readIds.includes(announcementId)
      ) {
        return;
      }
      setNotificationState(nextState);
      saveLocalStudentNotificationState(nextState);
      try {
        await saveStudentNotificationState(nextState);
      } catch {
        // Already persisted locally for this student UID
      }
    },
    [],
  );

  const markAllAnnouncementsRead = useCallback(async () => {
    const uid = latestUserRef.current?.id;
    if (!uid) return;
    const prevState = latestNotificationStateRef.current;
    const allReadAlready =
      latestAnnouncementsRef.current.length > 0 &&
      latestAnnouncementsRef.current.every((ann) => isAnnouncementReadForStudent(ann, prevState));
    if (allReadAlready) {
      return;
    }
    const nextState = applyMarkAllAnnouncementsRead(
      prevState,
      uid,
      latestAnnouncementsRef.current,
    );
    if (
      prevState &&
      nextState.readAllBeforeMs <= prevState.readAllBeforeMs &&
      nextState.readIds.length === prevState.readIds.length
    ) {
      return;
    }
    setNotificationState(nextState);
    saveLocalStudentNotificationState(nextState);
    try {
      await saveStudentNotificationState(nextState);
    } catch {
      // Already persisted locally for this student UID
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<UserPublic> => {
      explicitAuthInFlightRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (lastAuthenticatedUidRef.current && lastAuthenticatedUidRef.current !== cred.user.uid) {
          clearAccountSessionCaches();
        }
        lastAuthenticatedUidRef.current = cred.user.uid;
        const [profile, freshSite] = await Promise.all([
          syncUserProfileOnAuth(cred.user),
          fetchSiteSettingsAndBootstrapStatus(true).catch(() => null),
        ]);
        if (freshSite) {
          setSiteSettings(freshSite.settings);
          setIsSeeded(freshSite.isSeeded);
          setSiteDataError(null);
          setSiteDataReady(true);
          lastSiteRefreshMsRef.current = Date.now();
        }
        if (profile.status === 'suspended') {
          lastAuthenticatedUidRef.current = null;
          clearAccountSessionCaches();
          applyLoginTransition({
            event: 'logout',
            isInitialAuthBootstrap: false,
            nextUser: null,
          });
          await coordinator.markSuspendedSignOut(cred.user.uid);
          throw new Error(
            'Your student account has been suspended. Please contact the administrator.',
          );
        }
        applyLoginTransition({
          event: 'explicit_login',
          isInitialAuthBootstrap: false,
          nextUser: {
            uid: cred.user.uid,
            emailVerified: profile.emailVerified,
            status: profile.status,
          },
        });
        coordinator.applyAuthenticatedUser(cred.user, profile);
        return profile;
      } catch (err) {
        throw new Error(mapFirebaseErrorMessage(err));
      } finally {
        explicitAuthInFlightRef.current = false;
      }
    },
    [applyLoginTransition, clearAccountSessionCaches, coordinator],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<UserPublic> => {
      const cleanName = fullName.trim();
      pendingFullNameRef.current = cleanName;
      explicitAuthInFlightRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (lastAuthenticatedUidRef.current && lastAuthenticatedUidRef.current !== cred.user.uid) {
          clearAccountSessionCaches();
        }
        lastAuthenticatedUidRef.current = cred.user.uid;
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        const actionCodeSettings = buildVerificationActionCodeSettings({
          configuredPublicUrl: import.meta.env.VITE_PUBLIC_APP_URL,
          currentOrigin: typeof window !== 'undefined' ? window.location.origin : null,
        });
        await sendVerificationEmailWithSettings({
          user: cred.user,
          actionCodeSettings,
          sendWithSettings: (targetUser, settings) =>
            settings
              ? sendEmailVerification(targetUser, settings)
              : sendEmailVerification(targetUser),
        }).catch(() => {});
        const [profile, freshSite] = await Promise.all([
          syncUserProfileOnAuth(cred.user, cleanName),
          fetchSiteSettingsAndBootstrapStatus(true).catch(() => null),
        ]);
        if (freshSite) {
          setSiteSettings(freshSite.settings);
          setIsSeeded(freshSite.isSeeded);
          setSiteDataError(null);
          setSiteDataReady(true);
          lastSiteRefreshMsRef.current = Date.now();
        }
        applyLoginTransition({
          event: 'explicit_register',
          isInitialAuthBootstrap: false,
          nextUser: {
            uid: cred.user.uid,
            emailVerified: profile.emailVerified,
            status: profile.status,
          },
        });
        coordinator.applyAuthenticatedUser(cred.user, profile);
        return profile;
      } catch (err) {
        throw new Error(mapFirebaseErrorMessage(err));
      } finally {
        pendingFullNameRef.current = undefined;
        explicitAuthInFlightRef.current = false;
      }
    },
    [applyLoginTransition, clearAccountSessionCaches, coordinator],
  );

  const updateProfileName = useCallback(async (fullName: string): Promise<UserPublic> => {
    try {
      const updated = await updateOwnProfileName(fullName, latestUserRef.current);
      setUser(updated);
      return updated;
    } catch (err) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  }, []);

  const saveCelebrationSettings = useCallback(
    async (next: CelebrationSettings): Promise<CelebrationSettings> => {
      try {
        const res = await saveAdminCelebrationSettings(next);
        setSiteSettings(res.updatedSettings);
        setIsSeeded(true);
        setSiteDataError(null);
        setSiteDataReady(true);
        lastSiteRefreshMsRef.current = Date.now();
        return res.celebrations;
      } catch (err) {
        throw new Error(mapFirebaseErrorMessage(err));
      }
    },
    [],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      try {
        await changeOwnPassword(currentPassword, newPassword);
      } catch (err) {
        throw new Error(mapFirebaseErrorMessage(err));
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in first to resend a verification email.');
    }
    try {
      const actionCodeSettings = buildVerificationActionCodeSettings({
        configuredPublicUrl: import.meta.env.VITE_PUBLIC_APP_URL,
        currentOrigin: typeof window !== 'undefined' ? window.location.origin : null,
      });
      await sendVerificationEmailWithSettings({
        user: current,
        actionCodeSettings,
        sendWithSettings: (targetUser, settings) =>
          settings
            ? sendEmailVerification(targetUser, settings)
            : sendEmailVerification(targetUser),
      });
    } catch (err) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    explicitAuthInFlightRef.current = true;
    try {
      clearPendingAuthRedirect();
      lastAuthenticatedUidRef.current = null;
      clearAccountSessionCaches();
      applyLoginTransition({
        event: 'logout',
        isInitialAuthBootstrap: false,
        nextUser: null,
      });
      await coordinator.logout();
    } finally {
      explicitAuthInFlightRef.current = false;
    }
  }, [applyLoginTransition, clearAccountSessionCaches, coordinator]);

  const contextValue = useMemo<AppContextValue>(
    () => ({
      user,
      firebaseUser,
      isAdmin,
      isUnverifiedAdmin,
      authReady,
      siteSettings,
      isSeeded,
      siteDataReady,
      siteDataError,
      announcements,
      unreadAnnouncementsCount,
      isAnnouncementRead,
      markAnnouncementRead,
      markAllAnnouncementsRead,
      notificationPrefs,
      updateNotificationPrefs,
      refreshUser,
      refreshSiteData,
      refreshSiteSettings,
      saveCelebrationSettings,
      loginCelebrationSession,
      consumeLoginCelebrationSession,
      login,
      register,
      updateProfileName,
      changePassword,
      sendPasswordReset,
      resendVerificationEmail,
      logout,
    }),
    [
      user,
      firebaseUser,
      isAdmin,
      isUnverifiedAdmin,
      authReady,
      siteSettings,
      isSeeded,
      siteDataReady,
      siteDataError,
      announcements,
      unreadAnnouncementsCount,
      isAnnouncementRead,
      markAnnouncementRead,
      markAllAnnouncementsRead,
      notificationPrefs,
      updateNotificationPrefs,
      refreshUser,
      refreshSiteData,
      refreshSiteSettings,
      saveCelebrationSettings,
      loginCelebrationSession,
      consumeLoginCelebrationSession,
      login,
      register,
      updateProfileName,
      changePassword,
      sendPasswordReset,
      resendVerificationEmail,
      logout,
    ],
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
