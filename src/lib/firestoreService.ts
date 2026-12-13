import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  auth,
  db,
  runFirestoreSdkOp,
  runOptionalAuthRestWithFreshToken,
  runRestWithFreshToken,
} from './firebase';
import {
  handleFirestoreError,
  handleStartupFirestoreError,
  OperationType,
} from './firestoreErrors';
import {
  getCachedValue,
  getOrFetchCached,
  invalidateCacheKey,
  invalidateCachePrefix,
  setCacheValue,
} from './queryCache';
import {
  createUserDocViaRest,
  fetchPublishedAnnouncementsViaRestOrServer,
  fetchSiteSettingsViaRestOrServer,
  getDocumentViaRest,
  isFirestoreOfflineOrUnavailableError,
  listCollectionViaRest,
  patchDocumentViaRest,
  runPublishedTestsQueryViaRest,
  runStructuredQueryViaRest,
  runStructuredQueryWithMetaViaRest,
  runStudentResultsQueryViaRest,
  saveStudentNotificationStateViaRest,
  slicePaginatedRestRows,
  submitTestAttemptViaRest,
  updateUserDocViaRest,
  upsertDocumentViaRest,
} from './firestoreRestFallback';
import {
  buildCustomAnnouncementPayload,
  createEmptyStudentNotificationState,
  sanitizeNotificationReadIds,
  sortAnnouncementsNewestFirst,
  type StudentNotificationState,
} from '../shared/announcements';
import {
  DEFAULT_SITE_SETTINGS,
  loadSeedTests,
  SEED_ANNOUNCEMENTS,
} from './defaultSeedData';
import type { FirebaseAuthIdentity } from '../shared/adminAuth';
import {
  mapUserDocRecord,
  reconcileUserProfile,
} from '../shared/authSync';
import {
  chunkItems,
  mergeMcqsIdempotently,
  UPLOAD_BATCH_CHUNK_SIZE,
  type UploadReport,
} from '../shared/mcqBatch';
import {
  getMaxMcqsForKind,
  getTestKindLabel,
  MOCK_TEST_FIXED_DURATION_MINUTES,
  resolveTestDurationMinutes,
  validateTestPublishReadiness,
} from '../shared/testRules';
import {
  buildCategoryDocumentId,
  countTestsUsingCategory,
  normalizeCategoryKey,
  validateCategoryName,
} from '../shared/categories';
import {
  calculateTestScore,
  normalizeAttemptMetrics,
  normalizeReviewItemsMarks,
} from '../shared/scoring';
import { isValidNewNoteCoverImageUrl } from '../shared/notesTypes';
import {
  areCelebrationSettingsEqual,
  buildCelebrationSettingsForSave,
  normalizeCelebrationSettings,
  validateCelebrationSettingsInput,
} from '../shared/celebrations';
import { validateSiteImageUrl } from '../shared/siteSettingsValidation';
import type {
  AdminTestSummary,
  AnnouncementCategory,
  AnnouncementRecord,
  CelebrationSettings,
  MCQItem,
  McqCategory,
  OptionKey,
  PublicMCQItem,
  PublicTestAttemptSummary,
  PublicTestSummary,
  SiteSettings,
  TestAttempt,
  TestKind,
  TestVersionData,
  UserPublic,
  UserStatus,
} from '../shared/types';
import type { AdminStudentRow } from '../components/admin/AdminStudentsManager';

export interface ActiveTestDraft {
  draftId: string;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testCategory: string;
  testYear?: number;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string;
  answers: Record<string, OptionKey | null>;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: QueryDocumentSnapshot | null;
  nextRestCursor?: string | null;
  hasMore: boolean;
  paginationIncomplete?: boolean;
}

function timestampToIso(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallback;
}

export function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${cleanPrefix}-${random}`.slice(0, 120);
}

export function validateImageUrl(rawUrl: string, existingUrl = ''): string {
  return validateSiteImageUrl(rawUrl, existingUrl);
}

function testCollectionName(kind: TestKind): 'mockTests' | 'pastPapers' | 'expectedPapers' {
  if (kind === 'past_paper') return 'pastPapers';
  if (kind === 'expected_paper') return 'expectedPapers';
  return 'mockTests';
}

function normalizeTestKind(raw: unknown): TestKind {
  if (raw === 'past_paper') return 'past_paper';
  if (raw === 'expected_paper') return 'expected_paper';
  return 'mock';
}

function draftStorageKey(uid: string, testId: string): string {
  return `sau_tayari_draft_${uid}_${testId}`;
}

export function getLocalTestDraft(uid: string, testId: string): ActiveTestDraft | null {
  try {
    const raw = localStorage.getItem(draftStorageKey(uid, testId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTestDraft;
    if (!parsed || !parsed.draftId || parsed.testId !== testId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalTestDraft(uid: string, draft: ActiveTestDraft): void {
  try {
    localStorage.setItem(draftStorageKey(uid, draft.testId), JSON.stringify(draft));
  } catch {
    // non-fatal if storage quota is constrained
  }
}

export function saveLocalTestAnswers(
  uid: string,
  testId: string,
  answers: Record<string, OptionKey | null>,
): void {
  const existing = getLocalTestDraft(uid, testId);
  if (!existing) return;
  saveLocalTestDraft(uid, { ...existing, answers });
}

export function clearLocalTestDraft(uid: string, testId: string): void {
  try {
    localStorage.removeItem(draftStorageKey(uid, testId));
  } catch {
    // ignore
  }
}

function mapUserDoc(
  uid: string,
  data: Record<string, unknown>,
  authIdentity?: FirebaseAuthIdentity | null,
): UserPublic {
  return mapUserDocRecord(uid, data, authIdentity, (value) => timestampToIso(value));
}

export async function syncUserProfileOnAuth(
  firebaseUser: FirebaseUser,
  explicitFullName?: string,
): Promise<UserPublic> {
  const cleanExplicit = explicitFullName?.trim() || '';
  const cacheKey = `authSync:${firebaseUser.uid}:${cleanExplicit}:${firebaseUser.emailVerified ? '1' : '0'}`;
  const path = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  return getOrFetchCached(cacheKey, 5_000, async () => {
    try {
      return await reconcileUserProfile({
        authUser: firebaseUser,
        explicitFullName,
        repo: {
          getUserDoc: async (uid) =>
            runFirestoreSdkOp(
              async () => {
                const snap = await getDoc(doc(db, 'users', uid));
                return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
              },
              async () => {
                const idToken = await firebaseUser.getIdToken();
                const rest = await getDocumentViaRest(`users/${uid}`, idToken);
                return rest.exists ? rest.data : null;
              },
            ),
          createUserDoc: async (uid, payload) =>
            runFirestoreSdkOp(
              async () => {
                await setDoc(doc(db, 'users', uid), payload);
              },
              async () => {
                const idToken = await firebaseUser.getIdToken();
                await createUserDocViaRest(uid, payload, idToken);
              },
            ),
          updateUserDoc: async (uid, updates) =>
            runFirestoreSdkOp(
              async () => {
                await updateDoc(userRef, updates);
              },
              async () => {
                const idToken = await firebaseUser.getIdToken();
                await updateUserDocViaRest(uid, updates, idToken);
              },
            ),
          serverTimestampValue: () => serverTimestamp(),
          toIsoString: (value) => timestampToIso(value),
        },
      });
    } catch (error) {
      handleStartupFirestoreError(
        error,
        OperationType.WRITE,
        path,
        isFirestoreOfflineOrUnavailableError(error),
      );
    }
  });
}

function mapSiteSettingsDoc(d: Record<string, unknown>): SiteSettings {
  const links = (d.officialLinks || {}) as Record<string, unknown>;
  return {
    siteName: String(d.siteName || DEFAULT_SITE_SETTINGS.siteName),
    tagline: String(d.tagline ?? DEFAULT_SITE_SETTINGS.tagline),
    slogan: String(d.slogan ?? DEFAULT_SITE_SETTINGS.slogan),
    heroHeading: String(d.heroHeading ?? DEFAULT_SITE_SETTINGS.heroHeading),
    heroDescription: String(d.heroDescription ?? DEFAULT_SITE_SETTINGS.heroDescription),
    campusImageUrl: String(d.campusImageUrl ?? DEFAULT_SITE_SETTINGS.campusImageUrl),
    logoUrl: String(d.logoUrl ?? DEFAULT_SITE_SETTINGS.logoUrl),
    footerDescription: String(d.footerDescription ?? DEFAULT_SITE_SETTINGS.footerDescription),
    footerDisclaimer: String(d.footerDisclaimer ?? DEFAULT_SITE_SETTINGS.footerDisclaimer),
    officialLinks: {
      websiteUrl: String(links.websiteUrl ?? DEFAULT_SITE_SETTINGS.officialLinks.websiteUrl),
      admissionsInfoUrl: String(
        links.admissionsInfoUrl ?? DEFAULT_SITE_SETTINGS.officialLinks.admissionsInfoUrl,
      ),
      admissionPortalUrl: String(
        links.admissionPortalUrl ?? DEFAULT_SITE_SETTINGS.officialLinks.admissionPortalUrl,
      ),
      cmsPortalUrl: String(
        links.cmsPortalUrl ?? DEFAULT_SITE_SETTINGS.officialLinks.cmsPortalUrl,
      ),
    },
    notesLibraryTitle:
      typeof d.notesLibraryTitle === 'string' ? d.notesLibraryTitle : undefined,
    notesLibrarySubtitle:
      typeof d.notesLibrarySubtitle === 'string' ? d.notesLibrarySubtitle : undefined,
    notesLibraryCoverUrl:
      typeof d.notesLibraryCoverUrl === 'string' ? d.notesLibraryCoverUrl : undefined,
    celebrations: normalizeCelebrationSettings(d.celebrations),
    updatedAt: timestampToIso(d.updatedAt, DEFAULT_SITE_SETTINGS.updatedAt),
  };
}

async function fetchWebsiteSettingsDocDirect(
  forceFresh = true,
): Promise<{ exists: boolean; rawData: Record<string, unknown>; settings: SiteSettings }> {
  return runFirestoreSdkOp(
    async () => {
      const snap = await getDoc(doc(db, 'websiteSettings', 'global'));
      if (!snap.exists()) {
        return { exists: false, rawData: {}, settings: DEFAULT_SITE_SETTINGS };
      }
      const rawData = snap.data() as Record<string, unknown>;
      return {
        exists: true,
        rawData,
        settings: mapSiteSettingsDoc(rawData),
      };
    },
    async () => {
      let rest: { exists: boolean; data: Record<string, unknown> };
      if (auth.currentUser) {
        try {
          rest = await runRestWithFreshToken((idToken) =>
            getDocumentViaRest('websiteSettings/global', idToken),
          );
        } catch (err) {
          if (!isFirestoreOfflineOrUnavailableError(err)) {
            throw err;
          }
          rest = await fetchSiteSettingsViaRestOrServer(fetch, forceFresh);
        }
      } else {
        rest = await fetchSiteSettingsViaRestOrServer(fetch, forceFresh);
      }
      if (!rest.exists) {
        return { exists: false, rawData: {}, settings: DEFAULT_SITE_SETTINGS };
      }
      return {
        exists: true,
        rawData: rest.data,
        settings: mapSiteSettingsDoc(rest.data),
      };
    },
  );
}

export async function fetchSiteSettingsAndBootstrapStatus(
  forceFresh = false,
): Promise<{
  settings: SiteSettings;
  isSeeded: boolean;
}> {
  const path = 'websiteSettings/global';
  if (forceFresh) {
    invalidateCacheKey('siteSettings:global');
  }
  return getOrFetchCached('siteSettings:global', 60_000, async () => {
    try {
      const docState = await fetchWebsiteSettingsDocDirect(forceFresh);
      return {
        settings: docState.settings,
        isSeeded: docState.exists,
      };
    } catch (error) {
      handleStartupFirestoreError(
        error,
        OperationType.GET,
        path,
        isFirestoreOfflineOrUnavailableError(error),
      );
    }
  });
}

function mapAnnouncementDoc(id: string, d: Record<string, unknown>): AnnouncementRecord {
  const rawKind = d.announcementKind;
  const announcementKind =
    rawKind === 'custom' || rawKind === 'official' ? rawKind : undefined;
  const record: AnnouncementRecord = {
    id,
    announcementKind,
    title: String(d.title || ''),
    session: String(d.session || ''),
    category: (d.category as AnnouncementCategory) || 'Other',
    shortDescription: String(d.shortDescription || ''),
    fullDetails: String(d.fullDetails || ''),
    publicationDate: String(d.publicationDate || ''),
    applicationStartDate: String(d.applicationStartDate || ''),
    applicationDeadline: String(d.applicationDeadline || ''),
    entryTestDate: String(d.entryTestDate || ''),
    instructions: String(d.instructions || ''),
    officialSourceLink: String(d.officialSourceLink || ''),
    applyOnlineLink: String(d.applyOnlineLink || ''),
    isImportant: Boolean(d.isImportant),
    isPublished: Boolean(d.isPublished),
    isArchived: Boolean(d.isArchived),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
  if (typeof d.attachmentUrl === 'string' && d.attachmentUrl) {
    record.attachmentUrl = d.attachmentUrl;
  }
  return record;
}

function sortPublishedAnnouncements(items: AnnouncementRecord[]): AnnouncementRecord[] {
  return sortAnnouncementsNewestFirst(items.filter((a) => a.isPublished && !a.isArchived));
}

export async function fetchPublishedAnnouncements(
  maxCount = 100,
  isSeededHint = true,
): Promise<AnnouncementRecord[]> {
  const path = 'announcements';
  return getOrFetchCached(
    `announcements:published:${maxCount}:${isSeededHint ? '1' : '0'}`,
    60_000,
    async () => {
      try {
        return await runFirestoreSdkOp(
          async () => {
            const q = query(
              collection(db, 'announcements'),
              where('isPublished', '==', true),
              where('isArchived', '==', false),
              limit(maxCount),
            );
            const snap = await getDocs(q);
            if (snap.empty && !isSeededHint) {
              return sortPublishedAnnouncements(SEED_ANNOUNCEMENTS).slice(0, maxCount);
            }
            const items = snap.docs.map((docSnap) =>
              mapAnnouncementDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
            );
            return sortPublishedAnnouncements(items);
          },
          async () => {
            const rows = await fetchPublishedAnnouncementsViaRestOrServer(maxCount);
            if (rows.length === 0 && !isSeededHint) {
              return sortPublishedAnnouncements(SEED_ANNOUNCEMENTS).slice(0, maxCount);
            }
            return sortPublishedAnnouncements(
              rows.map((row) => mapAnnouncementDoc(row.id, row.data)),
            );
          },
        );
      } catch (error) {
        handleStartupFirestoreError(
          error,
          OperationType.LIST,
          path,
          isFirestoreOfflineOrUnavailableError(error),
        );
      }
    },
  );
}

function mapStudentNotificationStateDoc(
  uid: string,
  d: Record<string, unknown>,
): StudentNotificationState {
  return {
    uid,
    readIds: sanitizeNotificationReadIds(d.readIds),
    readAllBeforeMs:
      typeof d.readAllBeforeMs === 'number' && Number.isFinite(d.readAllBeforeMs)
        ? Math.max(0, Math.floor(d.readAllBeforeMs))
        : 0,
    updatedAt: timestampToIso(d.updatedAt, new Date(0).toISOString()),
  };
}

export async function fetchStudentNotificationState(
  uid: string,
): Promise<StudentNotificationState> {
  const path = `users/${uid}/notificationState/default`;
  try {
    return await getOrFetchCached(`notificationState:${uid}`, 300_000, async () =>
      runFirestoreSdkOp(
        async () => {
          const snap = await getDoc(doc(db, 'users', uid, 'notificationState', 'default'));
          if (!snap.exists()) {
            return createEmptyStudentNotificationState(uid);
          }
          return mapStudentNotificationStateDoc(uid, snap.data() as Record<string, unknown>);
        },
        auth.currentUser
          ? async () => {
              const idToken = await auth.currentUser!.getIdToken();
              const rest = await getDocumentViaRest(path, idToken);
              if (!rest.exists) {
                return createEmptyStudentNotificationState(uid);
              }
              return mapStudentNotificationStateDoc(uid, rest.data);
            }
          : undefined,
      ),
    );
  } catch {
    return createEmptyStudentNotificationState(uid);
  }
}

export async function saveStudentNotificationState(
  state: StudentNotificationState,
): Promise<void> {
  const path = `users/${state.uid}/notificationState/default`;
  const cleanReadIds = sanitizeNotificationReadIds(state.readIds);
  const cleanWatermark = Math.max(0, Math.floor(state.readAllBeforeMs || 0));
  const payload = {
    uid: state.uid,
    readIds: cleanReadIds,
    readAllBeforeMs: cleanWatermark,
    updatedAt: serverTimestamp(),
  };

  try {
    await runFirestoreSdkOp(
      async () => {
        await setDoc(doc(db, 'users', state.uid, 'notificationState', 'default'), payload);
      },
      auth.currentUser
        ? async () => {
            const idToken = await auth.currentUser!.getIdToken();
            await saveStudentNotificationStateViaRest(
              state.uid,
              {
                uid: state.uid,
                readIds: cleanReadIds,
                readAllBeforeMs: cleanWatermark,
              },
              idToken,
            );
          }
        : undefined,
    );
    setCacheValue(`notificationState:${state.uid}`, 300_000, {
      uid: state.uid,
      readIds: cleanReadIds,
      readAllBeforeMs: cleanWatermark,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapPublicTestSummary(
  id: string,
  kind: TestKind,
  d: Record<string, unknown>,
): PublicTestSummary {
  const mcqCount = Number(d.mcqCount || 0);
  const durationMinutes =
    kind === 'mock'
      ? MOCK_TEST_FIXED_DURATION_MINUTES
      : resolveTestDurationMinutes(kind, Number(d.durationMinutes || 20));
  return {
    id,
    kind,
    title: String(d.title || ''),
    category: String(d.category || ''),
    description: String(d.description || ''),
    year: typeof d.year === 'number' ? d.year : undefined,
    durationMinutes,
    totalMcqs: mcqCount,
    displayOrder: Number(d.displayOrder || 1),
    availability: mcqCount > 0 ? 'Available' : 'Coming Soon',
    isArchived: Boolean(d.isArchived),
  };
}

export async function fetchPublishedTestsPage(
  kind: TestKind,
  pageSize = 20,
  cursor?: QueryDocumentSnapshot | null,
): Promise<PaginatedResult<PublicTestSummary>> {
  const colName = testCollectionName(kind);
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const runFetch = async (): Promise<PaginatedResult<PublicTestSummary>> => {
    try {
      const sdkFetch = async (): Promise<PaginatedResult<PublicTestSummary>> => {
        const constraints: QueryConstraint[] = [
          where('isPublished', '==', true),
          limit(safePageSize + 1),
        ];
        if (cursor) {
          constraints.push(startAfter(cursor));
        }
        const snap = await getDocs(query(collection(db, colName), ...constraints));
        const hasMore = snap.docs.length > safePageSize;
        const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
        const items = docs
          .map((docSnap) => mapPublicTestSummary(docSnap.id, kind, docSnap.data() as Record<string, unknown>))
          .filter((item) => !item.isArchived)
          .sort((a, b) => a.displayOrder - b.displayOrder);

        return {
          items,
          nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
          nextRestCursor: null,
          hasMore,
          paginationIncomplete: false,
        };
      };

      if (cursor) {
        return await runFirestoreSdkOp(sdkFetch);
      }

      return await runFirestoreSdkOp(sdkFetch, async () => {
        const idToken = auth.currentUser
          ? await auth.currentUser.getIdToken().catch(() => null)
          : null;
        const rawRows = await runPublishedTestsQueryViaRest(
          colName,
          safePageSize + 1,
          idToken,
        );
        const { rows: pageRows, hasMore } = slicePaginatedRestRows(rawRows, safePageSize);
        const items = pageRows
          .map((row) => mapPublicTestSummary(row.id, kind, row.data))
          .filter((item) => !item.isArchived)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        return {
          items,
          nextCursor: null,
          nextRestCursor: null,
          hasMore,
          paginationIncomplete: hasMore,
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  if (!cursor) {
    const result = await getOrFetchCached(
      `tests:published:${kind}:${pageSize}:first`,
      60_000,
      runFetch,
    );
    for (const item of result.items) {
      setCacheValue(`testSummary:${item.id}:${kind}`, 60_000, item);
      if (!getCachedValue(`testSummary:${item.id}:any`)) {
        setCacheValue(`testSummary:${item.id}:any`, 60_000, item);
      }
    }
    return result;
  }
  return runFetch();
}

export async function fetchTestSummary(
  testId: string,
  kindHint?: TestKind,
): Promise<PublicTestSummary | null> {
  if (!kindHint) {
    const preCached =
      getCachedValue<PublicTestSummary>(`testSummary:${testId}:mock`) ||
      getCachedValue<PublicTestSummary>(`testSummary:${testId}:past_paper`) ||
      getCachedValue<PublicTestSummary>(`testSummary:${testId}:expected_paper`);
    if (preCached) return preCached;
  }

  return getOrFetchCached(`testSummary:${testId}:${kindHint || 'any'}`, 60_000, async () => {
    const order: TestKind[] =
      kindHint === 'past_paper'
        ? ['past_paper', 'expected_paper', 'mock']
        : kindHint === 'expected_paper'
          ? ['expected_paper', 'mock', 'past_paper']
          : ['mock', 'expected_paper', 'past_paper'];

    for (const kind of order) {
      const colName = testCollectionName(kind);
      const path = `${colName}/${testId}`;
      try {
        const found = await runFirestoreSdkOp(
          async () => {
            const snap = await getDoc(doc(db, colName, testId));
            if (!snap.exists()) return null;
            const d = snap.data() as Record<string, unknown>;
            if (!d.isPublished || Boolean(d.isArchived)) return null;
            return mapPublicTestSummary(snap.id, kind, d);
          },
          async () => {
            const idToken = auth.currentUser
              ? await auth.currentUser.getIdToken().catch(() => null)
              : null;
            const rest = await getDocumentViaRest(path, idToken);
            if (!rest.exists) return null;
            if (!rest.data.isPublished || Boolean(rest.data.isArchived)) return null;
            return mapPublicTestSummary(testId, kind, rest.data);
          },
        );
        if (found) return found;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
    return null;
  });
}

export async function fetchPublishedTestQuestions(
  testId: string,
  kind: TestKind,
): Promise<MCQItem[]> {
  const colName = testCollectionName(kind);
  const path = `${colName}/${testId}/content/published`;
  return getOrFetchCached(`testQuestions:${kind}:${testId}`, 300_000, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const snap = await getDoc(doc(db, colName, testId, 'content', 'published'));
          if (!snap.exists()) return [];
          const data = snap.data() as { mcqs?: MCQItem[] };
          return Array.isArray(data.mcqs) ? [...data.mcqs].sort((a, b) => a.order - b.order) : [];
        },
        async () => {
          const idToken = auth.currentUser
            ? await auth.currentUser.getIdToken().catch(() => null)
            : null;
          const rest = await getDocumentViaRest(path, idToken);
          if (!rest.exists) return [];
          const mcqs = rest.data.mcqs as MCQItem[] | undefined;
          return Array.isArray(mcqs) ? [...mcqs].sort((a, b) => a.order - b.order) : [];
        },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  });
}

export async function startOrResumeLocalTestAttempt(
  user: UserPublic,
  testId: string,
  kindHint?: TestKind,
): Promise<{ draft: ActiveTestDraft; mcqs: PublicMCQItem[] }> {
  if (user.status !== 'active') {
    throw new Error('Your student account is suspended. Please contact the administrator.');
  }

  const summary = await fetchTestSummary(testId, kindHint);
  if (!summary) {
    throw new Error('This test is not published or could not be found.');
  }

  const fullMcqs = await fetchPublishedTestQuestions(summary.id, summary.kind);
  if (fullMcqs.length === 0) {
    throw new Error('No questions are currently available in this test.');
  }

  const publicMcqs: PublicMCQItem[] = fullMcqs.map((m) => ({
    id: m.id,
    order: m.order,
    question: m.question,
    options: m.options,
  }));

  const existingDraft = getLocalTestDraft(user.id, summary.id);
  if (existingDraft) {
    return { draft: existingDraft, mcqs: publicMcqs };
  }

  const now = Date.now();
  const draft: ActiveTestDraft = {
    draftId: generateSafeId('att'),
    testId: summary.id,
    testKind: summary.kind,
    testTitle: summary.title,
    testCategory: summary.category,
    testYear: summary.year,
    durationMinutes: summary.durationMinutes,
    startedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + summary.durationMinutes * 60_000).toISOString(),
    answers: {},
  };
  saveLocalTestDraft(user.id, draft);

  return { draft, mcqs: publicMcqs };
}

export async function submitTestAttemptBatch(
  user: UserPublic,
  draft: ActiveTestDraft,
): Promise<TestAttempt> {
  if (!auth.currentUser || auth.currentUser.uid !== user.id) {
    throw new Error('Your login session has expired. Please sign in again.');
  }
  if (user.status !== 'active') {
    throw new Error('Your account is currently suspended.');
  }

  const fullMcqs = await fetchPublishedTestQuestions(draft.testId, draft.testKind);
  if (fullMcqs.length === 0) {
    throw new Error('Unable to grade test because published questions could not be loaded.');
  }

  const score = calculateTestScore(fullMcqs, draft.answers);
  const nowMs = Date.now();
  const startedMs = new Date(draft.startedAt).getTime();
  const maxSeconds = draft.durationMinutes * 60;
  const elapsed = Number.isFinite(startedMs)
    ? Math.max(0, Math.min(maxSeconds, Math.floor((nowMs - startedMs) / 1000)))
    : 0;
  const submittedAtIso = new Date(nowMs).toISOString();

  const sanitizedAnswers: Record<string, OptionKey | null> = {};
  for (const mcq of fullMcqs) {
    const val = draft.answers[mcq.id];
    sanitizedAnswers[mcq.id] = val && ['A', 'B', 'C', 'D'].includes(val) ? val : null;
  }

  const attemptDoc: Record<string, unknown> = {
    id: draft.draftId,
    studentId: user.id,
    studentName: user.fullName,
    testId: draft.testId,
    testKind: draft.testKind,
    testTitle: draft.testTitle,
    testCategory: draft.testCategory,
    durationMinutes: draft.durationMinutes,
    startedAt: draft.startedAt,
    expiresAt: draft.expiresAt,
    submittedAt: submittedAtIso,
    status: 'completed',
    durationSecondsUsed: elapsed,
    totalQuestions: score.totalQuestions,
    correctCount: score.correctCount,
    incorrectCount: score.incorrectCount,
    skippedCount: score.skippedCount,
    obtainedMarks: score.obtainedMarks,
    percentage: score.percentage,
    answers: sanitizedAnswers,
    reviewItems: score.reviewItems,
    createdAt: serverTimestamp(),
  };

  if (typeof draft.testYear === 'number') {
    attemptDoc.testYear = draft.testYear;
  }

  const path = `testAttempts/${draft.draftId}`;
  try {
    await runFirestoreSdkOp(
      async () => {
        const batch = writeBatch(db);
        batch.set(doc(db, 'testAttempts', draft.draftId), attemptDoc);
        batch.update(doc(db, 'users', user.id), {
          attemptsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      },
      async () => {
        const idToken = await auth.currentUser!.getIdToken();
        await submitTestAttemptViaRest({
          uid: user.id,
          attemptId: draft.draftId,
          attemptDoc,
          idToken,
        });
      },
      8000,
    );
    clearLocalTestDraft(user.id, draft.testId);
    invalidateCachePrefix(`studentResults:${user.id}`);
    invalidateCachePrefix(`catalogCounts:${user.id}`);

    return {
      id: draft.draftId,
      studentId: user.id,
      studentName: user.fullName,
      testId: draft.testId,
      testKind: draft.testKind,
      testTitle: draft.testTitle,
      testCategory: draft.testCategory,
      testYear: draft.testYear,
      durationMinutes: draft.durationMinutes,
      startedAt: draft.startedAt,
      expiresAt: draft.expiresAt,
      submittedAt: submittedAtIso,
      status: 'completed',
      durationSecondsUsed: elapsed,
      totalQuestions: score.totalQuestions,
      correctCount: score.correctCount,
      incorrectCount: score.incorrectCount,
      skippedCount: score.skippedCount,
      obtainedMarks: score.obtainedMarks,
      percentage: score.percentage,
      answers: sanitizedAnswers,
      snapshotMcqs: fullMcqs,
      reviewItems: score.reviewItems,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapAttemptSummary(id: string, d: Record<string, unknown>): PublicTestAttemptSummary {
  const normalized = normalizeAttemptMetrics({
    totalQuestions: Number(d.totalQuestions || 0),
    correctCount: Number(d.correctCount || 0),
    incorrectCount: Number(d.incorrectCount || 0),
    skippedCount: Number(d.skippedCount || 0),
  });
  return {
    id,
    testId: String(d.testId || ''),
    testKind: normalizeTestKind(d.testKind),
    testTitle: String(d.testTitle || ''),
    testCategory: String(d.testCategory || ''),
    testYear: typeof d.testYear === 'number' ? d.testYear : undefined,
    submittedAt: String(d.submittedAt || timestampToIso(d.createdAt)),
    totalQuestions: normalized.totalQuestions,
    correctCount: normalized.correctCount,
    incorrectCount: normalized.incorrectCount,
    skippedCount: normalized.skippedCount,
    obtainedMarks: normalized.obtainedMarks,
    percentage: normalized.percentage,
  };
}

export async function fetchStudentResultsPage(
  uid: string,
  pageSize = 20,
  cursor?: QueryDocumentSnapshot | null,
): Promise<PaginatedResult<PublicTestAttemptSummary>> {
  const path = 'testAttempts';
  const runFetch = async (): Promise<PaginatedResult<PublicTestAttemptSummary>> => {
    try {
      const sdkFetch = async (): Promise<PaginatedResult<PublicTestAttemptSummary>> => {
        const constraints: QueryConstraint[] = [
          where('studentId', '==', uid),
          limit(pageSize + 1),
        ];
        if (cursor) {
          constraints.push(startAfter(cursor));
        }
        const snap = await getDocs(query(collection(db, 'testAttempts'), ...constraints));
        const hasMore = snap.docs.length > pageSize;
        const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
        const items = docs
          .map((docSnap) => mapAttemptSummary(docSnap.id, docSnap.data() as Record<string, unknown>))
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

        return {
          items,
          nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
          hasMore,
        };
      };

      if (cursor) {
        return await runFirestoreSdkOp(sdkFetch);
      }

      return await runFirestoreSdkOp(
        sdkFetch,
        auth.currentUser
          ? async () => {
              const safePageSize = Math.max(1, Math.floor(pageSize));
              const idToken = await auth.currentUser!.getIdToken();
              const rows = await runStudentResultsQueryViaRest(
                uid,
                safePageSize + 1,
                idToken,
              );
              const { rows: pageRows, hasMore } = slicePaginatedRestRows(rows, safePageSize);
              const items = pageRows
                .map((row) => mapAttemptSummary(row.id, row.data))
                .sort(
                  (a, b) =>
                    new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
                );
              return {
                items,
                nextCursor: null,
                nextRestCursor: null,
                hasMore,
                paginationIncomplete: hasMore,
              };
            }
          : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (!cursor) {
    if (pageSize < 25) {
      const cached25 = getCachedValue<PaginatedResult<PublicTestAttemptSummary>>(
        `studentResults:${uid}:25:first`,
      );
      if (cached25) {
        const slicedHasMore = cached25.items.length > pageSize || cached25.hasMore;
        return {
          items: cached25.items.slice(0, pageSize),
          nextCursor: null,
          nextRestCursor: null,
          hasMore: slicedHasMore,
          paginationIncomplete: Boolean(cached25.paginationIncomplete && slicedHasMore),
        };
      }
    } else if (pageSize === 25) {
      const cached10 = getCachedValue<PaginatedResult<PublicTestAttemptSummary>>(
        `studentResults:${uid}:10:first`,
      );
      if (cached10 && !cached10.hasMore) {
        setCacheValue(`studentResults:${uid}:25:first`, 30_000, cached10);
        return cached10;
      }
    }
    return getOrFetchCached(`studentResults:${uid}:${pageSize}:first`, 30_000, runFetch);
  }
  return runFetch();
}

function mapAttemptDetail(id: string, d: Record<string, unknown>): TestAttempt {
  const rawReviewItems = Array.isArray(d.reviewItems)
    ? (d.reviewItems as TestAttempt['reviewItems'])
    : [];
  const reviewItems = normalizeReviewItemsMarks(rawReviewItems);
  const normalized = normalizeAttemptMetrics({
    totalQuestions: Number(d.totalQuestions || 0),
    correctCount: Number(d.correctCount || 0),
    incorrectCount: Number(d.incorrectCount || 0),
    skippedCount: Number(d.skippedCount || 0),
    reviewItems,
  });

  return {
    id,
    studentId: String(d.studentId || ''),
    studentName: String(d.studentName || ''),
    testId: String(d.testId || ''),
    testKind: normalizeTestKind(d.testKind),
    testTitle: String(d.testTitle || ''),
    testCategory: String(d.testCategory || ''),
    testYear: typeof d.testYear === 'number' ? d.testYear : undefined,
    durationMinutes: Number(d.durationMinutes || 20),
    startedAt: String(d.startedAt || ''),
    expiresAt: String(d.expiresAt || ''),
    submittedAt: String(d.submittedAt || timestampToIso(d.createdAt)),
    status: 'completed',
    durationSecondsUsed: Number(d.durationSecondsUsed || 0),
    totalQuestions: normalized.totalQuestions,
    correctCount: normalized.correctCount,
    incorrectCount: normalized.incorrectCount,
    skippedCount: normalized.skippedCount,
    obtainedMarks: normalized.obtainedMarks,
    percentage: normalized.percentage,
    answers: (d.answers || {}) as Record<string, OptionKey | null>,
    snapshotMcqs: [],
    reviewItems,
  };
}

export async function fetchAttemptById(attemptId: string): Promise<TestAttempt | null> {
  const path = `testAttempts/${attemptId}`;
  try {
    return await runFirestoreSdkOp(
      async () => {
        const snap = await getDoc(doc(db, 'testAttempts', attemptId));
        if (!snap.exists()) return null;
        return mapAttemptDetail(snap.id, snap.data() as Record<string, unknown>);
      },
      auth.currentUser
        ? async () => {
            const idToken = await auth.currentUser!.getIdToken();
            const rest = await getDocumentViaRest(path, idToken);
            if (!rest.exists) return null;
            return mapAttemptDetail(attemptId, rest.data);
          }
        : undefined,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ============================================================
// ADMIN OPERATIONS & IDEMPOTENT BOOTSTRAP SEEDING
// ============================================================

export async function seedFirestoreIfEmpty(): Promise<boolean> {
  const settingsRef = doc(db, 'websiteSettings', 'global');
  try {
    const existing = await getDoc(settingsRef);
    if (existing.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    batch.set(settingsRef, {
      siteName: DEFAULT_SITE_SETTINGS.siteName,
      tagline: DEFAULT_SITE_SETTINGS.tagline,
      slogan: DEFAULT_SITE_SETTINGS.slogan,
      heroHeading: DEFAULT_SITE_SETTINGS.heroHeading,
      heroDescription: DEFAULT_SITE_SETTINGS.heroDescription,
      campusImageUrl: DEFAULT_SITE_SETTINGS.campusImageUrl,
      logoUrl: DEFAULT_SITE_SETTINGS.logoUrl,
      footerDescription: DEFAULT_SITE_SETTINGS.footerDescription,
      footerDisclaimer: DEFAULT_SITE_SETTINGS.footerDisclaimer,
      officialLinks: DEFAULT_SITE_SETTINGS.officialLinks,
      updatedAt: serverTimestamp(),
    });

    for (const ann of SEED_ANNOUNCEMENTS) {
      const payload: Record<string, unknown> = {
        id: ann.id,
        title: ann.title,
        session: ann.session,
        category: ann.category,
        shortDescription: ann.shortDescription,
        fullDetails: ann.fullDetails,
        publicationDate: ann.publicationDate,
        applicationStartDate: ann.applicationStartDate,
        applicationDeadline: ann.applicationDeadline,
        entryTestDate: ann.entryTestDate,
        instructions: ann.instructions,
        officialSourceLink: ann.officialSourceLink,
        applyOnlineLink: ann.applyOnlineLink,
        isImportant: ann.isImportant,
        isPublished: ann.isPublished,
        isArchived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (ann.attachmentUrl) {
        payload.attachmentUrl = ann.attachmentUrl;
      }
      batch.set(doc(db, 'announcements', ann.id), payload);
    }

    const seedTests = await loadSeedTests();
    for (const test of seedTests) {
      const colName = testCollectionName(test.kind);
      const version = test.publishedVersion || test.draftVersion;
      const summaryDoc: Record<string, unknown> = {
        id: test.id,
        kind: test.kind,
        title: version.title,
        category: version.category,
        description: version.description,
        mcqCount: version.mcqs.length,
        durationMinutes: version.durationMinutes,
        displayOrder: version.displayOrder,
        isPublished: test.isPublished,
        isArchived: false,
        hasUnpublishedDraft: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const contentDoc: Record<string, unknown> = {
        title: version.title,
        category: version.category,
        description: version.description,
        durationMinutes: version.durationMinutes,
        displayOrder: version.displayOrder,
        mcqs: version.mcqs,
        updatedAt: serverTimestamp(),
      };
      if (test.kind === 'past_paper' && typeof version.year === 'number') {
        summaryDoc.year = version.year;
        contentDoc.year = version.year;
      }
      batch.set(doc(db, colName, test.id), summaryDoc);
      batch.set(doc(db, colName, test.id, 'content', 'draft'), contentDoc);
      batch.set(doc(db, colName, test.id, 'content', 'published'), contentDoc);
    }

    await batch.commit();
    invalidateCachePrefix('siteSettings:');
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix('testSummary:');
    invalidateCachePrefix('testQuestions:');
    invalidateCachePrefix('catalogCounts:');
    invalidateCachePrefix('admin:tests:');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'websiteSettings/global');
  }
}

class TestValidationError extends Error {}

function mapAdminTestSummary(
  id: string,
  kind: TestKind,
  d: Record<string, unknown>,
): AdminTestSummary {
  return {
    id,
    kind,
    title: String(d.title || ''),
    category: String(d.category || ''),
    description: String(d.description || ''),
    year: typeof d.year === 'number' ? d.year : undefined,
    durationMinutes:
      kind === 'mock'
        ? MOCK_TEST_FIXED_DURATION_MINUTES
        : resolveTestDurationMinutes(kind, Number(d.durationMinutes || 20)),
    displayOrder: Number(d.displayOrder || 1),
    mcqCount: Number(d.mcqCount || 0),
    isPublished: Boolean(d.isPublished),
    isArchived: Boolean(d.isArchived),
    hasUnpublishedDraft: Boolean(d.hasUnpublishedDraft),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function fetchAdminTestsPage(
  kind: TestKind,
  pageSize = 100,
  cursor?: QueryDocumentSnapshot | null,
  restCursor?: string | null,
): Promise<PaginatedResult<AdminTestSummary>> {
  const colName = testCollectionName(kind);
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const runFetch = async (): Promise<PaginatedResult<AdminTestSummary>> => {
    try {
      const sdkFetch = async (): Promise<PaginatedResult<AdminTestSummary>> => {
        const constraints: QueryConstraint[] = [limit(safePageSize + 1)];
        if (cursor) constraints.push(startAfter(cursor));
        const snap = await getDocs(query(collection(db, colName), ...constraints));
        const hasMore = snap.docs.length > safePageSize;
        const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
        const items = docs
          .map((docSnap) => mapAdminTestSummary(docSnap.id, kind, docSnap.data() as Record<string, unknown>))
          .sort((a, b) => a.displayOrder - b.displayOrder);
        return {
          items,
          nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
          nextRestCursor: null,
          hasMore,
          paginationIncomplete: false,
        };
      };

      const restFetch = async (): Promise<PaginatedResult<AdminTestSummary>> =>
        runRestWithFreshToken(async (idToken) => {
          const rows = await runStructuredQueryWithMetaViaRest({
            collectionId: colName,
            orderBy: [{ fieldPath: '__name__', direction: 'ASCENDING' }],
            startAt: restCursor
              ? { values: [{ referenceValue: restCursor }], before: false }
              : undefined,
            limitCount: safePageSize + 1,
            idToken,
          });
          const { rows: pageRows, hasMore } = slicePaginatedRestRows(rows, safePageSize);
          const items = pageRows
            .map((row) => mapAdminTestSummary(row.id, kind, row.data))
            .sort((a, b) => a.displayOrder - b.displayOrder);
          const nextRestCursor =
            hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1].documentName : null;
          return {
            items,
            nextCursor: null,
            nextRestCursor,
            hasMore,
            paginationIncomplete: hasMore && !nextRestCursor,
          };
        });

      if (cursor) {
        return await runFirestoreSdkOp(sdkFetch);
      }
      if (restCursor) {
        return await restFetch();
      }

      return await runFirestoreSdkOp(
        sdkFetch,
        auth.currentUser ? restFetch : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  if (!cursor && !restCursor) {
    return getOrFetchCached(`admin:tests:${kind}:${safePageSize}:first`, 30_000, runFetch);
  }
  return runFetch();
}

export async function fetchAdminTestDraft(
  testId: string,
  kind: TestKind,
): Promise<TestVersionData | null> {
  const colName = testCollectionName(kind);
  const path = `${colName}/${testId}/content/draft`;
  const mapDraftData = (d: Record<string, unknown>): TestVersionData => ({
    title: String(d.title || ''),
    category: String(d.category || ''),
    description: String(d.description || ''),
    year: typeof d.year === 'number' ? d.year : undefined,
    durationMinutes:
      kind === 'mock'
        ? MOCK_TEST_FIXED_DURATION_MINUTES
        : resolveTestDurationMinutes(kind, Number(d.durationMinutes || 20)),
    displayOrder: Number(d.displayOrder || 1),
    mcqs: Array.isArray(d.mcqs) ? (d.mcqs as MCQItem[]) : [],
  });
  try {
    return await runFirestoreSdkOp(
      async () => {
        const snap = await getDoc(doc(db, colName, testId, 'content', 'draft'));
        if (!snap.exists()) return null;
        return mapDraftData(snap.data() as Record<string, unknown>);
      },
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const rest = await getDocumentViaRest(path, idToken);
              if (!rest.exists) return null;
              return mapDraftData(rest.data);
            })
        : undefined,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createAdminTestDraft(input: {
  kind: TestKind;
  title: string;
  category: string;
  description: string;
  year?: number;
  durationMinutes: number;
  displayOrder: number;
}): Promise<string> {
  const cleanTitle = input.title.trim();
  if (cleanTitle.length < 2 || cleanTitle.length > 200) {
    throw new TestValidationError('Test title must be between 2 and 200 characters.');
  }
  const defaultCat =
    input.kind === 'past_paper'
      ? 'Undergraduate Entry Test'
      : input.kind === 'expected_paper'
        ? 'Expected Practice Paper'
        : 'Full Syllabus Mock Test';
  const cleanCategory = input.category.trim() || defaultCat;

  const colName = testCollectionName(input.kind);
  const idPrefix =
    input.kind === 'past_paper' ? 'past' : input.kind === 'expected_paper' ? 'exp' : 'mock';
  const id = generateSafeId(idPrefix);
  const path = `${colName}/${id}`;
  const fixedOrResolvedDuration = resolveTestDurationMinutes(input.kind, input.durationMinutes);
  const cleanOrder = Math.max(1, Math.min(10000, Math.round(input.displayOrder || 1)));

  const summaryDoc: Record<string, unknown> = {
    id,
    kind: input.kind,
    title: cleanTitle,
    category: cleanCategory.slice(0, 120),
    description: input.description.trim().slice(0, 1500),
    mcqCount: 0,
    durationMinutes: fixedOrResolvedDuration,
    displayOrder: cleanOrder,
    isPublished: false,
    isArchived: false,
    hasUnpublishedDraft: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const draftDoc: Record<string, unknown> = {
    title: summaryDoc.title,
    category: summaryDoc.category,
    description: summaryDoc.description,
    durationMinutes: fixedOrResolvedDuration,
    displayOrder: cleanOrder,
    mcqs: [],
    updatedAt: serverTimestamp(),
  };

  if (input.kind === 'past_paper') {
    const validYear = Math.max(1990, Math.min(2100, Math.round(input.year || 2025)));
    summaryDoc.year = validYear;
    draftDoc.year = validYear;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, colName, id), summaryDoc);
    batch.set(doc(db, colName, id, 'content', 'draft'), draftDoc);
    await batch.commit();
    invalidateCachePrefix('admin:tests:');
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateAdminTestDraft(
  test: AdminTestSummary,
  input: {
    title: string;
    category: string;
    description: string;
    year?: number;
    durationMinutes: number;
    displayOrder: number;
  },
): Promise<void> {
  const cleanTitle = input.title.trim();
  if (cleanTitle.length < 2 || cleanTitle.length > 200) {
    throw new TestValidationError('Test title must be between 2 and 200 characters.');
  }

  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}/content/draft`;

  try {
    const draftSnap = await getDoc(doc(db, colName, test.id, 'content', 'draft'));
    const existingMcqs = draftSnap.exists() && Array.isArray(draftSnap.data().mcqs)
      ? draftSnap.data().mcqs
      : [];

    const cleanDuration = resolveTestDurationMinutes(test.kind, input.durationMinutes);
    const cleanOrder = Math.max(1, Math.min(10000, Math.round(input.displayOrder || 1)));
    const defaultCat =
      test.kind === 'past_paper'
        ? 'Undergraduate Entry Test'
        : test.kind === 'expected_paper'
          ? 'Expected Practice Paper'
          : 'Full Syllabus Mock Test';
    const cleanCategory =
      input.category.trim().slice(0, 120) || test.category || defaultCat;
    const draftPayload: Record<string, unknown> = {
      title: cleanTitle,
      category: cleanCategory,
      description: input.description.trim().slice(0, 1500),
      durationMinutes: cleanDuration,
      displayOrder: cleanOrder,
      mcqs: existingMcqs,
      updatedAt: serverTimestamp(),
    };
    const summaryUpdate: Record<string, unknown> = {
      hasUnpublishedDraft: true,
      updatedAt: serverTimestamp(),
    };
    if (!test.isPublished) {
      summaryUpdate.title = draftPayload.title;
      summaryUpdate.category = draftPayload.category;
      summaryUpdate.description = draftPayload.description;
      summaryUpdate.durationMinutes = cleanDuration;
      summaryUpdate.displayOrder = cleanOrder;
    }

    if (test.kind === 'past_paper') {
      const validYear = Math.max(1990, Math.min(2100, Math.round(input.year || test.year || 2025)));
      draftPayload.year = validYear;
      if (!test.isPublished) {
        summaryUpdate.year = validYear;
      }
    }

    const batch = writeBatch(db);
    batch.set(doc(db, colName, test.id, 'content', 'draft'), draftPayload);
    batch.update(doc(db, colName, test.id), summaryUpdate);
    await batch.commit();
    invalidateCachePrefix('admin:tests:');
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateAdminTestMcqsDraft(
  test: AdminTestSummary,
  mcqs: MCQItem[],
  options?: { publishNow?: boolean },
): Promise<number> {
  const maxForKind = getMaxMcqsForKind(test.kind);
  if (mcqs.length > maxForKind) {
    throw new TestValidationError(
      `${getTestKindLabel(test.kind)}s cannot exceed ${maxForKind} MCQs.`,
    );
  }

  const publishNow = Boolean(options?.publishNow);
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}/content/draft`;

  try {
    const draftSnap = await getDoc(doc(db, colName, test.id, 'content', 'draft'));
    const existingData = draftSnap.exists() ? (draftSnap.data() as Record<string, unknown>) : {};
    const title = String(existingData.title || test.title).trim();
    const category = String(existingData.category || test.category).trim();
    const description = String(existingData.description ?? test.description ?? '');
    const durationMinutes = resolveTestDurationMinutes(
      test.kind,
      Number(existingData.durationMinutes || test.durationMinutes),
    );
    const displayOrder = Number(existingData.displayOrder || test.displayOrder || 1);

    const normalizedMcqs: MCQItem[] = mcqs.map((m, idx) => ({
      id: m.id || generateSafeId('mcq'),
      order: idx + 1,
      question: String(m.question || '').trim().slice(0, 2000),
      options: {
        A: String(m.options?.A || '').trim().slice(0, 500),
        B: String(m.options?.B || '').trim().slice(0, 500),
        C: String(m.options?.C || '').trim().slice(0, 500),
        D: String(m.options?.D || '').trim().slice(0, 500),
      },
      correctOption: m.correctOption,
      explanation: String(m.explanation || '').trim().slice(0, 1500),
    }));

    if (publishNow) {
      const readiness = validateTestPublishReadiness({
        kind: test.kind,
        title,
        durationMinutes,
        mcqs: normalizedMcqs,
      });
      if (!readiness.canPublish) {
        throw new TestValidationError(readiness.reason || 'Test is not ready to publish.');
      }
    }

    const draftPayload: Record<string, unknown> = {
      title,
      category,
      description,
      durationMinutes,
      displayOrder,
      mcqs: normalizedMcqs,
      updatedAt: serverTimestamp(),
    };
    const paperYear =
      test.kind === 'past_paper' ? Number(existingData.year || test.year || 2025) : undefined;
    if (typeof paperYear === 'number') {
      draftPayload.year = paperYear;
    }

    const summaryUpdate: Record<string, unknown> = {
      hasUnpublishedDraft: !publishNow,
      updatedAt: serverTimestamp(),
    };
    if (publishNow) {
      summaryUpdate.title = title;
      summaryUpdate.category = category;
      summaryUpdate.description = description;
      summaryUpdate.mcqCount = normalizedMcqs.length;
      summaryUpdate.durationMinutes = durationMinutes;
      summaryUpdate.displayOrder = displayOrder;
      summaryUpdate.isPublished = true;
      summaryUpdate.isArchived = false;
      if (typeof paperYear === 'number') {
        summaryUpdate.year = paperYear;
      }
    } else if (!test.isPublished) {
      summaryUpdate.mcqCount = normalizedMcqs.length;
      summaryUpdate.durationMinutes = durationMinutes;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, colName, test.id, 'content', 'draft'), draftPayload);
    if (publishNow) {
      batch.set(doc(db, colName, test.id, 'content', 'published'), draftPayload);
    }
    batch.update(doc(db, colName, test.id), summaryUpdate);
    await batch.commit();

    invalidateCachePrefix('admin:tests:');
    if (publishNow) {
      invalidateCachePrefix('tests:');
      invalidateCachePrefix(`testSummary:${test.id}`);
      invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
      invalidateCachePrefix('catalogCounts:');
    }
    return normalizedMcqs.length;
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importMcqsToDraft(
  test: AdminTestSummary,
  mode: 'append' | 'replace',
  incomingMcqs: Array<Pick<MCQItem, 'question' | 'options' | 'correctOption' | 'explanation'>>,
): Promise<number> {
  const report = await importMcqsBatchClient({
    test,
    mode,
    publishNow: false,
    incomingMcqs,
  });
  return report.totalMcqsInTest;
}

const clientBatchIdempotencyCache = new Map<string, UploadReport>();

export async function importMcqsBatchClient(params: {
  test: AdminTestSummary;
  mode: 'append' | 'replace';
  publishNow: boolean;
  incomingMcqs: Array<Pick<MCQItem, 'question' | 'options' | 'correctOption' | 'explanation'>>;
  skippedDuplicatesFromParser?: number;
  invalidItems?: UploadReport['invalidItems'];
  receivedCount?: number;
  idempotencyKey?: string;
}): Promise<UploadReport> {
  const {
    test,
    mode,
    publishNow,
    incomingMcqs,
    skippedDuplicatesFromParser = 0,
    invalidItems = [],
    receivedCount = incomingMcqs.length,
    idempotencyKey = generateSafeId('bulk'),
  } = params;

  const cacheKey = `${test.kind}:${test.id}:${mode}:${publishNow ? 'pub' : 'draft'}:${idempotencyKey}`;
  const cached = clientBatchIdempotencyCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      idempotentReplay: true,
      message: `Idempotent replay: already uploaded ${cached.addedCount} MCQ(s) for key ${cached.idempotencyKey}.`,
    };
  }

  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}/content/draft`;

  try {
    const draftRef = doc(db, colName, test.id, 'content', 'draft');
    const draftSnap = await getDoc(draftRef);
    const existingData = draftSnap.exists() ? (draftSnap.data() as Record<string, unknown>) : {};
    const currentMcqs =
      mode === 'append' && Array.isArray(existingData.mcqs)
        ? (existingData.mcqs as MCQItem[])
        : [];

    const maxForKind = getMaxMcqsForKind(test.kind);
    const merge = mergeMcqsIdempotently({
      existingMcqs: currentMcqs,
      incomingValidMcqs: incomingMcqs,
      mode,
      maxCount: maxForKind,
      idFactory: () => generateSafeId('mcq'),
    });

    const title = String(existingData.title || test.title).trim();
    const category = String(existingData.category || test.category).trim();
    const description = String(existingData.description ?? test.description ?? '');
    const durationMinutes = resolveTestDurationMinutes(
      test.kind,
      Number(existingData.durationMinutes || test.durationMinutes),
    );
    const displayOrder = Number(existingData.displayOrder || test.displayOrder || 1);
    const paperYear =
      test.kind === 'past_paper' ? Number(existingData.year || test.year || 2025) : undefined;

    if (publishNow) {
      if (invalidItems.length > 0) {
        throw new TestValidationError(
          `Cannot publish while ${invalidItems.length} uploaded MCQ(s) have validation errors. Fix all errors or save as Draft first.`,
        );
      }
      const readiness = validateTestPublishReadiness({
        kind: test.kind,
        title,
        durationMinutes,
        mcqs: merge.mergedMcqs,
      });
      if (!readiness.canPublish) {
        throw new TestValidationError(readiness.reason || 'Test is not ready to publish.');
      }
    }

    let batchesCommitted = 0;

    if (merge.addedCount > 0 || (mode === 'replace' && merge.totalCount === 0)) {
      const chunks =
        merge.addedItems.length > 0
          ? chunkItems(merge.addedItems, UPLOAD_BATCH_CHUNK_SIZE)
          : [[]];
      let cumulativeMcqs: MCQItem[] =
        mode === 'append' ? currentMcqs.map((m) => ({ ...m })) : [];

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const isLastChunk = i === chunks.length - 1;
        const shouldPublishThisChunk = isLastChunk && publishNow;
        cumulativeMcqs = [...cumulativeMcqs, ...chunk].map((m, idx) => ({
          ...m,
          order: idx + 1,
        }));

        const contentPayload: Record<string, unknown> = {
          title,
          category,
          description,
          durationMinutes,
          displayOrder,
          mcqs: cumulativeMcqs,
          updatedAt: serverTimestamp(),
        };
        if (typeof paperYear === 'number') {
          contentPayload.year = paperYear;
        }

        const summaryUpdate: Record<string, unknown> = {
          hasUnpublishedDraft: !shouldPublishThisChunk,
          updatedAt: serverTimestamp(),
        };
        if (shouldPublishThisChunk) {
          summaryUpdate.title = title;
          summaryUpdate.category = category;
          summaryUpdate.description = description;
          summaryUpdate.durationMinutes = durationMinutes;
          summaryUpdate.displayOrder = displayOrder;
          summaryUpdate.mcqCount = cumulativeMcqs.length;
          summaryUpdate.isPublished = true;
          summaryUpdate.isArchived = false;
          if (typeof paperYear === 'number') {
            summaryUpdate.year = paperYear;
          }
        } else if (!test.isPublished) {
          summaryUpdate.mcqCount = cumulativeMcqs.length;
          summaryUpdate.durationMinutes = durationMinutes;
        }

        const batch = writeBatch(db);
        batch.set(draftRef, contentPayload);
        if (shouldPublishThisChunk) {
          batch.set(doc(db, colName, test.id, 'content', 'published'), contentPayload);
        }
        batch.update(doc(db, colName, test.id), summaryUpdate);
        await batch.commit();
        batchesCommitted += 1;
      }
    } else if (publishNow && currentMcqs.length > 0) {
      await publishAdminTest(test);
      batchesCommitted = 1;
    }

    if (batchesCommitted > 0) {
      invalidateCachePrefix('admin:tests:');
      if (publishNow) {
        invalidateCachePrefix('tests:');
        invalidateCachePrefix(`testSummary:${test.id}`);
        invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
        invalidateCachePrefix('catalogCounts:');
      }
    }

    const totalSkippedDuplicates = skippedDuplicatesFromParser + merge.skippedDuplicatesCount;
    const finalPublished = publishNow ? true : test.isPublished;
    const collectionPath = `${colName}/${test.id}/content/${publishNow ? 'published' : 'draft'}`;

    const message =
      merge.addedCount > 0
        ? `Uploaded ${merge.addedCount} MCQ(s) to "${title}" across ${batchesCommitted} batch(es)${publishNow ? ' and published for students' : ' (saved permanently in draft)'}.`
        : totalSkippedDuplicates > 0 && invalidItems.length === 0
          ? `No new MCQs added (${totalSkippedDuplicates} duplicate question(s) skipped).`
          : 'No valid MCQs were added.';

    const report: UploadReport = {
      success: merge.addedCount > 0 || (batchesCommitted > 0 && publishNow),
      source: 'bulk_paste',
      idempotencyKey,
      idempotentReplay: false,
      testId: test.id,
      testKind: test.kind,
      testTitle: title,
      testSubjectCategory: category,
      collectionPath,
      mode,
      published: finalPublished,
      saveStatus: batchesCommitted > 0 ? (publishNow ? 'Saved to Firestore' : 'Draft Saved') : 'Saved to Firestore',
      publishStatus: finalPublished ? 'Published (Live for Students)' : 'Draft Only (Hidden from Students)',
      receivedCount,
      validCount: incomingMcqs.length,
      invalidCount: invalidItems.length,
      addedCount: merge.addedCount,
      skippedDuplicatesCount: totalSkippedDuplicates,
      skippedOverflowCount: merge.skippedOverflowCount,
      batchesCommitted,
      totalMcqsInTest: merge.totalCount,
      invalidItems,
      message,
    };

    if (report.success) {
      clientBatchIdempotencyCache.set(cacheKey, report);
    }

    return report;
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishAdminTest(test: AdminTestSummary): Promise<void> {
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}`;
  try {
    const draftSnap = await getDoc(doc(db, colName, test.id, 'content', 'draft'));
    const draft = draftSnap.exists() ? (draftSnap.data() as Record<string, unknown>) : null;
    const mcqs = draft && Array.isArray(draft.mcqs) ? (draft.mcqs as MCQItem[]) : [];

    const title = String(draft?.title || test.title).trim();
    const category = String(draft?.category || test.category).trim();
    const description = String(draft?.description ?? test.description ?? '');
    const durationMinutes = resolveTestDurationMinutes(
      test.kind,
      Number(draft?.durationMinutes || test.durationMinutes),
    );
    const displayOrder = Number(draft?.displayOrder || test.displayOrder || 1);

    const readiness = validateTestPublishReadiness({
      kind: test.kind,
      title,
      durationMinutes,
      mcqs,
    });
    if (!readiness.canPublish) {
      throw new TestValidationError(readiness.reason || 'Test is not ready to publish.');
    }

    const publishedContent: Record<string, unknown> = {
      title,
      category,
      description,
      durationMinutes,
      displayOrder,
      mcqs,
      updatedAt: serverTimestamp(),
    };
    const summaryUpdate: Record<string, unknown> = {
      title,
      category,
      description,
      mcqCount: mcqs.length,
      durationMinutes,
      displayOrder,
      isPublished: true,
      isArchived: false,
      hasUnpublishedDraft: false,
      updatedAt: serverTimestamp(),
    };

    if (test.kind === 'past_paper') {
      const yr = Number(draft?.year || test.year || 2025);
      publishedContent.year = yr;
      summaryUpdate.year = yr;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, colName, test.id, 'content', 'published'), publishedContent);
    batch.update(doc(db, colName, test.id), summaryUpdate);
    await batch.commit();
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix(`testSummary:${test.id}`);
    invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
    invalidateCachePrefix('catalogCounts:');
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unpublishAdminTest(test: AdminTestSummary): Promise<void> {
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}`;
  try {
    await updateDoc(doc(db, colName, test.id), {
      isPublished: false,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix(`testSummary:${test.id}`);
    invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
    invalidateCachePrefix('catalogCounts:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveAdminTest(test: AdminTestSummary): Promise<void> {
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}`;
  try {
    await updateDoc(doc(db, colName, test.id), {
      isPublished: false,
      isArchived: true,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix(`testSummary:${test.id}`);
    invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
    invalidateCachePrefix('catalogCounts:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function restoreArchivedAdminTest(test: AdminTestSummary): Promise<void> {
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}`;
  try {
    await updateDoc(doc(db, colName, test.id), {
      isPublished: false,
      isArchived: false,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix(`testSummary:${test.id}`);
    invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
    invalidateCachePrefix('catalogCounts:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function permanentlyDeleteAdminTest(test: AdminTestSummary): Promise<void> {
  const colName = testCollectionName(test.kind);
  const path = `${colName}/${test.id}`;
  try {
    // Delete all MCQ subcollection documents FIRST so any failure keeps the summary intact for retry
    const contentSnap = await getDocs(collection(db, colName, test.id, 'content'));
    const subDocRefs = contentSnap.docs.map((d) => d.ref);

    if (subDocRefs.length > 0) {
      const chunks = chunkItems(subDocRefs, 400);
      for (const chunk of chunks) {
        const batch = writeBatch(db);
        for (const ref of chunk) {
          batch.delete(ref);
        }
        await batch.commit();
      }
    }

    await deleteDoc(doc(db, colName, test.id));
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix(`testSummary:${test.id}`);
    invalidateCacheKey(`testQuestions:${test.kind}:${test.id}`);
    invalidateCachePrefix('catalogCounts:');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAdminTest(test: AdminTestSummary): Promise<void> {
  return permanentlyDeleteAdminTest(test);
}

// ============================================================
// CUSTOM MCQ CATEGORIES CRUD
// ============================================================

function mapMcqCategoryDoc(id: string, d: Record<string, unknown>): McqCategory {
  return {
    id,
    name: String(d.name || ''),
    slug: String(d.slug || ''),
    order: Number(d.order || 0),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function fetchMcqCategories(forceRefresh = false): Promise<McqCategory[]> {
  if (forceRefresh) {
    invalidateCachePrefix('mcqCategories:');
  }
  return getOrFetchCached('mcqCategories:all', 30_000, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const snap = await getDocs(collection(db, 'mcqCategories'));
          return snap.docs
            .map((docSnap) => mapMcqCategoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>))
            .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
        },
        async () =>
          runOptionalAuthRestWithFreshToken(async (idToken) => {
            const rows = await listCollectionViaRest('mcqCategories', idToken, 200);
            return rows
              .map((row) => mapMcqCategoryDoc(row.id, row.data))
              .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
          }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'mcqCategories');
    }
  });
}

export async function createMcqCategory(name: string): Promise<McqCategory> {
  try {
    const existing = await fetchMcqCategories(true);
    const validation = validateCategoryName(name, existing);
    if (!validation.ok) {
      throw new TestValidationError(validation.error);
    }

    const id = buildCategoryDocumentId(validation.name, generateSafeId('c').slice(2, 10));
    const order = existing.reduce((max, cat) => Math.max(max, cat.order), 0) + 1;
    await setDoc(doc(db, 'mcqCategories', id), {
      id,
      name: validation.name,
      slug: validation.slug,
      order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('mcqCategories:');
    const nowIso = new Date().toISOString();
    return {
      id,
      name: validation.name,
      slug: validation.slug,
      order,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, 'mcqCategories');
  }
}

export async function renameMcqCategory(categoryId: string, nextName: string): Promise<McqCategory> {
  const path = `mcqCategories/${categoryId}`;
  try {
    const existing = await fetchMcqCategories(true);
    const current = existing.find((c) => c.id === categoryId);
    if (!current) {
      throw new TestValidationError('Selected category was not found.');
    }
    const validation = validateCategoryName(nextName, existing, categoryId);
    if (!validation.ok) {
      throw new TestValidationError(validation.error);
    }
    if (current.name === validation.name && current.slug === validation.slug) {
      return current;
    }

    const oldKey = normalizeCategoryKey(current.name);
    const collections: Array<'mockTests' | 'pastPapers' | 'expectedPapers'> = [
      'mockTests',
      'pastPapers',
      'expectedPapers',
    ];

    const updates: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
      (batch) =>
        batch.update(doc(db, 'mcqCategories', categoryId), {
          name: validation.name,
          slug: validation.slug,
          updatedAt: serverTimestamp(),
        }),
    ];

    for (const colName of collections) {
      const snap = await getDocs(collection(db, colName));
      for (const testDoc of snap.docs) {
        const data = testDoc.data() as Record<string, unknown>;
        if (normalizeCategoryKey(String(data.category || '')) === oldKey) {
          updates.push((batch) =>
            batch.update(testDoc.ref, {
              category: validation.name,
              updatedAt: serverTimestamp(),
            }),
          );
          const [draftSnap, pubSnap] = await Promise.all([
            getDoc(doc(db, colName, testDoc.id, 'content', 'draft')),
            getDoc(doc(db, colName, testDoc.id, 'content', 'published')),
          ]);
          if (draftSnap.exists()) {
            updates.push((batch) =>
              batch.update(draftSnap.ref, {
                category: validation.name,
                updatedAt: serverTimestamp(),
              }),
            );
          }
          if (pubSnap.exists()) {
            updates.push((batch) =>
              batch.update(pubSnap.ref, {
                category: validation.name,
                updatedAt: serverTimestamp(),
              }),
            );
          }
        }
      }
    }

    const chunks = chunkItems(updates, 400);
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const apply of chunk) apply(batch);
      await batch.commit();
    }

    invalidateCachePrefix('mcqCategories:');
    invalidateCachePrefix('admin:tests:');
    invalidateCachePrefix('tests:');
    invalidateCachePrefix('testSummary:');
    invalidateCachePrefix('testQuestions:');

    return {
      ...current,
      name: validation.name,
      slug: validation.slug,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMcqCategory(
  categoryId: string,
  options?: { loadedTests?: AdminTestSummary[]; allTestsLoaded?: boolean },
): Promise<void> {
  const path = `mcqCategories/${categoryId}`;
  try {
    const existing = await fetchMcqCategories(false);
    const target = existing.find((c) => c.id === categoryId);
    if (!target) {
      throw new TestValidationError('Selected category was not found.');
    }

    if (options?.loadedTests) {
      const preloadedUsedCount = countTestsUsingCategory(target.name, options.loadedTests);
      if (preloadedUsedCount > 0) {
        throw new TestValidationError(
          `Cannot delete "${target.name}" because ${preloadedUsedCount} existing test(s) or paper(s) use this category. Move or rename those tests first.`,
        );
      }
    }

    if (!options?.allTestsLoaded) {
      const kinds: TestKind[] = ['mock', 'past_paper', 'expected_paper'];
      for (const kind of kinds) {
        let page = await fetchAdminTestsPage(kind, 100);
        let usedInKind = countTestsUsingCategory(target.name, page.items);
        while (usedInKind === 0 && page.hasMore && (page.nextCursor || page.nextRestCursor)) {
          page = await fetchAdminTestsPage(kind, 100, page.nextCursor, page.nextRestCursor);
          usedInKind += countTestsUsingCategory(target.name, page.items);
        }
        if (usedInKind > 0) {
          throw new TestValidationError(
            `Cannot delete "${target.name}" because ${usedInKind} existing test(s) or paper(s) use this category. Move or rename those tests first.`,
          );
        }
        if (page.hasMore && !page.nextCursor && !page.nextRestCursor) {
          throw new TestValidationError(
            `Unable to verify all ${getTestKindLabel(kind)} records before deleting "${target.name}". Refresh and try again.`,
          );
        }
      }
    }

    await deleteDoc(doc(db, 'mcqCategories', categoryId));
    invalidateCachePrefix('mcqCategories:');
  } catch (error) {
    if (error instanceof TestValidationError) throw error;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminStudentsPage(
  pageSize = 30,
  cursor?: QueryDocumentSnapshot | null,
): Promise<PaginatedResult<AdminStudentRow>> {
  const path = 'users';
  const safePageSize = Math.max(1, Math.floor(pageSize));
  try {
    const sdkFetch = async (): Promise<PaginatedResult<AdminStudentRow>> => {
      const constraints: QueryConstraint[] = [
        where('role', '==', 'student'),
        limit(safePageSize + 1),
      ];
      if (cursor) constraints.push(startAfter(cursor));
      const snap = await getDocs(query(collection(db, 'users'), ...constraints));
      const hasMore = snap.docs.length > safePageSize;
      const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
      const items: AdminStudentRow[] = docs
        .map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            ...mapUserDoc(docSnap.id, d),
            attemptsCount: Number(d.attemptsCount || 0),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return {
        items,
        nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
        nextRestCursor: null,
        hasMore,
        paginationIncomplete: false,
      };
    };

    if (cursor) {
      return await runFirestoreSdkOp(sdkFetch);
    }

    return await runFirestoreSdkOp(
      sdkFetch,
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const rawRows = await runStructuredQueryViaRest({
                collectionId: 'users',
                filters: [{ fieldPath: 'role', value: 'student' }],
                limitCount: safePageSize + 1,
                idToken,
              });
              const { rows: pageRows, hasMore } = slicePaginatedRestRows(rawRows, safePageSize);
              const items: AdminStudentRow[] = pageRows
                .map((row) => ({
                  ...mapUserDoc(row.id, row.data),
                  attemptsCount: Number(row.data.attemptsCount || 0),
                }))
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              return {
                items,
                nextCursor: null,
                nextRestCursor: null,
                hasMore,
                paginationIncomplete: hasMore,
              };
            })
        : undefined,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAdminStudentStatus(
  studentId: string,
  status: UserStatus,
): Promise<void> {
  const path = `users/${studentId}`;
  try {
    await updateDoc(doc(db, 'users', studentId), {
      status,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('admin:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAdminAnnouncementsPage(
  pageSize = 100,
  cursor?: QueryDocumentSnapshot | null,
  restCursor?: string | null,
): Promise<PaginatedResult<AnnouncementRecord>> {
  const path = 'announcements';
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const runFetch = async (): Promise<PaginatedResult<AnnouncementRecord>> => {
    try {
      const sdkFetch = async (): Promise<PaginatedResult<AnnouncementRecord>> => {
        const constraints: QueryConstraint[] = [limit(safePageSize + 1)];
        if (cursor) constraints.push(startAfter(cursor));
        const snap = await getDocs(query(collection(db, 'announcements'), ...constraints));
        const hasMore = snap.docs.length > safePageSize;
        const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
        const items = sortAnnouncementsNewestFirst(
          docs.map((docSnap) => mapAnnouncementDoc(docSnap.id, docSnap.data() as Record<string, unknown>)),
        );

        return {
          items,
          nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
          nextRestCursor: null,
          hasMore,
          paginationIncomplete: false,
        };
      };

      const restFetch = async (): Promise<PaginatedResult<AnnouncementRecord>> =>
        runRestWithFreshToken(async (idToken) => {
          const rows = await runStructuredQueryWithMetaViaRest({
            collectionId: 'announcements',
            orderBy: [{ fieldPath: '__name__', direction: 'ASCENDING' }],
            startAt: restCursor
              ? { values: [{ referenceValue: restCursor }], before: false }
              : undefined,
            limitCount: safePageSize + 1,
            idToken,
          });
          const { rows: pageRows, hasMore } = slicePaginatedRestRows(rows, safePageSize);
          const items = sortAnnouncementsNewestFirst(
            pageRows.map((row) => mapAnnouncementDoc(row.id, row.data)),
          );
          const nextRestCursor =
            hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1].documentName : null;
          return {
            items,
            nextCursor: null,
            nextRestCursor,
            hasMore,
            paginationIncomplete: hasMore && !nextRestCursor,
          };
        });

      if (cursor) {
        return await runFirestoreSdkOp(sdkFetch);
      }
      if (restCursor) {
        return await restFetch();
      }

      return await runFirestoreSdkOp(
        sdkFetch,
        auth.currentUser ? restFetch : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (!cursor && !restCursor) {
    return getOrFetchCached(`admin:announcements:${safePageSize}:first`, 30_000, runFetch);
  }
  return runFetch();
}

export async function createCustomAdminAnnouncement(rawMessage: string): Promise<string> {
  const fields = buildCustomAnnouncementPayload(rawMessage);
  const id = generateSafeId('ann');
  const path = `announcements/${id}`;
  const payload: Record<string, unknown> = {
    id,
    ...fields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'announcements', id), payload);
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('admin:announcements:');
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomAdminAnnouncement(
  id: string,
  rawMessage: string,
): Promise<void> {
  const fields = buildCustomAnnouncementPayload(rawMessage);
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      announcementKind: 'custom',
      title: fields.title,
      shortDescription: fields.shortDescription,
      fullDetails: fields.fullDetails,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('admin:announcements:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAdminAnnouncement(input: {
  title: string;
  session: string;
  category: AnnouncementCategory;
  shortDescription: string;
  fullDetails: string;
  publicationDate: string;
  applicationStartDate?: string;
  applicationDeadline: string;
  entryTestDate: string;
  instructions?: string;
  officialSourceLink: string;
  applyOnlineLink: string;
  attachmentUrl?: string;
  isImportant: boolean;
  isPublished: boolean;
}): Promise<string> {
  const id = generateSafeId('ann');
  const path = `announcements/${id}`;
  const isArchived = false;
  const payload: Record<string, unknown> = {
    id,
    announcementKind: 'official',
    title: input.title.trim(),
    session: input.session.trim(),
    category: input.category,
    shortDescription: input.shortDescription.trim(),
    fullDetails: (input.fullDetails || input.shortDescription).trim(),
    publicationDate: input.publicationDate.trim(),
    applicationStartDate: (input.applicationStartDate || '').trim(),
    applicationDeadline: input.applicationDeadline.trim(),
    entryTestDate: input.entryTestDate.trim(),
    instructions: (input.instructions || '').trim(),
    officialSourceLink: input.officialSourceLink.trim(),
    applyOnlineLink: input.applyOnlineLink.trim(),
    isImportant: Boolean(input.isImportant),
    isPublished: Boolean(input.isPublished) && !isArchived,
    isArchived,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.attachmentUrl?.trim()) {
    payload.attachmentUrl = input.attachmentUrl.trim();
  }

  try {
    await setDoc(doc(db, 'announcements', id), payload);
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('admin:announcements:');
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminAnnouncement(
  id: string,
  patch: Partial<
    Pick<
      AnnouncementRecord,
      | 'announcementKind'
      | 'title'
      | 'session'
      | 'category'
      | 'shortDescription'
      | 'fullDetails'
      | 'publicationDate'
      | 'applicationStartDate'
      | 'applicationDeadline'
      | 'entryTestDate'
      | 'instructions'
      | 'officialSourceLink'
      | 'applyOnlineLink'
      | 'isImportant'
      | 'isPublished'
      | 'isArchived'
    >
  >,
): Promise<void> {
  const path = `announcements/${id}`;
  const sanitizedPatch: Record<string, unknown> = {
    ...patch,
    updatedAt: serverTimestamp(),
  };

  // Enforce Firestore invariant: archived announcements cannot remain published
  if (patch.isArchived === true) {
    sanitizedPatch.isPublished = false;
  } else if (patch.isPublished === true) {
    sanitizedPatch.isArchived = false;
  }

  try {
    await updateDoc(doc(db, 'announcements', id), sanitizedPatch);
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('admin:announcements:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDocById('announcements', id);
    invalidateCachePrefix('announcements:');
    invalidateCachePrefix('admin:announcements:');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function deleteDocById(colName: string, id: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, colName, id));
  await batch.commit();
}

export async function saveAdminSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'websiteSettings/global';
  const rawCampus = settings.campusImageUrl.trim();
  const rawLogo = settings.logoUrl.trim();
  const cleanLibraryCover = (settings.notesLibraryCoverUrl || '').trim();
  let existingSettings: SiteSettings | null = null;
  if (/^data:/i.test(rawCampus) || /^data:/i.test(rawLogo) || /^data:/i.test(cleanLibraryCover)) {
    const cachedGlobal = getCachedValue<{ settings: SiteSettings; isSeeded: boolean }>(
      'siteSettings:global',
    );
    if (cachedGlobal) {
      existingSettings = cachedGlobal.settings;
    } else {
      const current = await fetchSiteSettingsAndBootstrapStatus();
      existingSettings = current.settings;
    }
  }

  const cleanCampus = validateImageUrl(
    settings.campusImageUrl,
    existingSettings?.campusImageUrl || '',
  );
  const cleanLogo = validateImageUrl(settings.logoUrl, existingSettings?.logoUrl || '');
  const existingLibraryCover = (existingSettings?.notesLibraryCoverUrl || '').trim();
  if (/^data:/i.test(cleanLibraryCover) && cleanLibraryCover !== existingLibraryCover) {
    throw new Error(
      'Base64 data URL cover uploads are disabled on the Spark plan without Firebase Storage. Choose a bundled preset or paste an https:// or / image URL.',
    );
  }
  if (!isValidNewNoteCoverImageUrl(cleanLibraryCover, existingLibraryCover)) {
    throw new Error('Notes Library cover image must be a valid https:// URL, / path, or bundled preset.');
  }

  const payload: Record<string, unknown> = {
    siteName: settings.siteName.trim() || DEFAULT_SITE_SETTINGS.siteName,
    tagline: settings.tagline.trim(),
    slogan: settings.slogan.trim(),
    heroHeading: settings.heroHeading.trim(),
    heroDescription: settings.heroDescription.trim(),
    campusImageUrl: cleanCampus,
    logoUrl: cleanLogo,
    footerDescription: settings.footerDescription.trim(),
    footerDisclaimer: settings.footerDisclaimer.trim(),
    officialLinks: {
      websiteUrl: settings.officialLinks.websiteUrl.trim(),
      admissionsInfoUrl: settings.officialLinks.admissionsInfoUrl.trim(),
      admissionPortalUrl: settings.officialLinks.admissionPortalUrl.trim(),
      cmsPortalUrl: settings.officialLinks.cmsPortalUrl.trim(),
    },
    updatedAt: serverTimestamp(),
  };

  if (settings.notesLibraryTitle !== undefined) {
    payload.notesLibraryTitle = settings.notesLibraryTitle.trim().slice(0, 140);
  }
  if (settings.notesLibrarySubtitle !== undefined) {
    payload.notesLibrarySubtitle = settings.notesLibrarySubtitle.trim().slice(0, 400);
  }
  if (settings.notesLibraryCoverUrl !== undefined) {
    payload.notesLibraryCoverUrl = cleanLibraryCover;
  }
  const cachedGlobalForCelebrations = getCachedValue<{ settings: SiteSettings; isSeeded: boolean }>(
    'siteSettings:global',
  );
  const resolvedCelebrations =
    settings.celebrations ?? cachedGlobalForCelebrations?.settings.celebrations;
  if (resolvedCelebrations) {
    payload.celebrations = normalizeCelebrationSettings(resolvedCelebrations);
  }

  try {
    await runFirestoreSdkOp(
      async () => {
        await setDoc(doc(db, 'websiteSettings', 'global'), payload);
      },
      async () => {
        await runRestWithFreshToken((idToken) =>
          upsertDocumentViaRest({
            relativePath: path,
            fields: payload,
            serverTimestampFields: ['updatedAt'],
            idToken,
          }),
        );
      },
    );
    invalidateCachePrefix('siteSettings:');
    if (typeof fetch === 'function') {
      void fetch('/api/public/site-data?fresh=1').catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAdminCelebrationSettings(
  input: CelebrationSettings,
): Promise<{ celebrations: CelebrationSettings; updatedSettings: SiteSettings }> {
  const path = 'websiteSettings/global';
  if (!auth.currentUser) {
    throw new Error('Your admin login session has expired. Please sign in again.');
  }

  const validation = validateCelebrationSettingsInput(input);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  try {
    const liveDoc = await fetchWebsiteSettingsDocDirect(true);
    const previousRaw = liveDoc.exists ? liveDoc.rawData.celebrations : undefined;
    const finalCelebrations = buildCelebrationSettingsForSave(previousRaw, validation.value);

    const alreadyPersistedInFirestore =
      liveDoc.exists &&
      Boolean(previousRaw && typeof previousRaw === 'object') &&
      areCelebrationSettingsEqual(liveDoc.settings.celebrations, finalCelebrations);

    if (alreadyPersistedInFirestore) {
      setCacheValue('siteSettings:global', 60_000, {
        isSeeded: true,
        settings: liveDoc.settings,
      });
      return {
        celebrations: normalizeCelebrationSettings(liveDoc.settings.celebrations),
        updatedSettings: liveDoc.settings,
      };
    }

    if (liveDoc.exists) {
      await runFirestoreSdkOp(
        async () => {
          await updateDoc(doc(db, 'websiteSettings', 'global'), {
            celebrations: finalCelebrations,
            updatedAt: serverTimestamp(),
          });
        },
        async () => {
          await runRestWithFreshToken((idToken) =>
            patchDocumentViaRest({
              relativePath: path,
              updates: {
                celebrations: finalCelebrations,
              },
              serverTimestampFields: ['updatedAt'],
              idToken,
            }),
          );
        },
      );
    } else {
      await saveAdminSiteSettings({
        ...DEFAULT_SITE_SETTINGS,
        celebrations: finalCelebrations,
        updatedAt: new Date().toISOString(),
      });
    }

    // Read back from Firestore to verify persistence before reporting success
    invalidateCachePrefix('siteSettings:');
    const verified = await fetchWebsiteSettingsDocDirect(true);
    if (
      !verified.exists ||
      !verified.rawData.celebrations ||
      !areCelebrationSettingsEqual(verified.settings.celebrations, finalCelebrations)
    ) {
      throw new Error(
        'Saved celebration settings could not be verified in Firestore. Please try again.',
      );
    }

    setCacheValue('siteSettings:global', 60_000, {
      isSeeded: true,
      settings: verified.settings,
    });
    if (typeof fetch === 'function') {
      void fetch('/api/public/site-data?fresh=1').catch(() => {});
    }

    return {
      celebrations: verified.settings.celebrations ?? finalCelebrations,
      updatedSettings: verified.settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveNotesLibraryShowcaseSettings(input: {
  notesLibraryTitle: string;
  notesLibrarySubtitle: string;
  notesLibraryCoverUrl: string;
}): Promise<void> {
  const cleanTitle = input.notesLibraryTitle.trim().slice(0, 140);
  const cleanSubtitle = input.notesLibrarySubtitle.trim().slice(0, 400);
  const cleanCover = input.notesLibraryCoverUrl.trim();
  const { settings } = await fetchSiteSettingsAndBootstrapStatus();
  const existingCover = (settings.notesLibraryCoverUrl || '').trim();
  if (/^data:/i.test(cleanCover) && cleanCover !== existingCover) {
    throw new Error(
      'Base64 data URL cover uploads are disabled on the Spark plan without Firebase Storage. Choose a bundled preset or paste an https:// or / image URL.',
    );
  }
  if (!isValidNewNoteCoverImageUrl(cleanCover, existingCover)) {
    throw new Error('Notes Library cover image must be a valid https:// URL, / path, or bundled preset.');
  }
  if (
    (settings.notesLibraryTitle || '') === cleanTitle &&
    (settings.notesLibrarySubtitle || '') === cleanSubtitle &&
    existingCover === cleanCover
  ) {
    return;
  }
  await saveAdminSiteSettings({
    ...settings,
    notesLibraryTitle: cleanTitle,
    notesLibrarySubtitle: cleanSubtitle,
    notesLibraryCoverUrl: cleanCover,
  });
}

export async function updateOwnProfileName(
  fullName: string,
  existingUser?: UserPublic | null,
): Promise<UserPublic> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in first to update your profile.');
  }
  const cleanName = fullName.trim();
  if (cleanName.length < 2 || cleanName.length > 120) {
    throw new Error('Full name must be between 2 and 120 characters.');
  }
  if (existingUser && existingUser.id === current.uid && existingUser.fullName === cleanName) {
    return existingUser;
  }

  const path = `users/${current.uid}`;
  try {
    await updateProfile(current, { displayName: cleanName }).catch(() => {});
    await runFirestoreSdkOp(
      async () => {
        await updateDoc(doc(db, 'users', current.uid), {
          fullName: cleanName,
          updatedAt: serverTimestamp(),
        });
      },
      async () => {
        const idToken = await current.getIdToken();
        await updateUserDocViaRest(current.uid, { fullName: cleanName }, idToken);
      },
    );
    invalidateCachePrefix(`authSync:${current.uid}:`);
    if (existingUser && existingUser.id === current.uid) {
      return {
        ...existingUser,
        fullName: cleanName,
      };
    }
    const data = await runFirestoreSdkOp(
      async () => {
        const snap = await getDoc(doc(db, 'users', current.uid));
        return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      },
      async () => {
        const idToken = await current.getIdToken();
        const rest = await getDocumentViaRest(path, idToken);
        return rest.exists ? rest.data : null;
      },
    );
    if (data) {
      return mapUserDoc(current.uid, data, current);
    }
    return syncUserProfileOnAuth(current, cleanName);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    throw new Error('Please sign in again to change your password.');
  }
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }
  const credential = EmailAuthProvider.credential(current.email, currentPassword);
  await reauthenticateWithCredential(current, credential);
  await updatePassword(current, newPassword);
}

const markWelcomeInflightByUid = new Map<string, Promise<UserPublic | null>>();

export async function markOwnWelcomeCelebrationShown(
  existingUser?: UserPublic | null,
): Promise<UserPublic | null> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) {
    return existingUser ?? null;
  }
  if (
    existingUser &&
    existingUser.id === current.uid &&
    existingUser.welcomeShown !== false
  ) {
    return existingUser;
  }

  const inflight = markWelcomeInflightByUid.get(current.uid);
  if (inflight) {
    return inflight;
  }

  const path = `users/${current.uid}`;
  const run = (async (): Promise<UserPublic | null> => {
    try {
      await runFirestoreSdkOp(
        async () => {
          await updateDoc(doc(db, 'users', current.uid), {
            welcomeShown: true,
            updatedAt: serverTimestamp(),
          });
        },
        async () => {
          const idToken = await current.getIdToken();
          await updateUserDocViaRest(current.uid, { welcomeShown: true }, idToken);
        },
      );
      invalidateCachePrefix(`authSync:${current.uid}:`);
      if (existingUser && existingUser.id === current.uid) {
        return {
          ...existingUser,
          welcomeShown: true,
        };
      }
      return await syncUserProfileOnAuth(current);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      markWelcomeInflightByUid.delete(current.uid);
    }
  })();

  markWelcomeInflightByUid.set(current.uid, run);
  return run;
}
