import {
  average,
  collection,
  doc,
  documentId,
  getAggregateFromServer,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  sum,
  Timestamp,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db, runFirestoreSdkOp, runRestWithFreshToken } from './firebase';
import {
  getDocumentViaRest,
  runAggregationCountViaRest,
  runAggregationMetricViaRest,
  runAggregationMetricsViaRest,
  runStructuredQueryViaRest,
  runStructuredQueryWithMetaViaRest,
  slicePaginatedRestRows,
} from './firestoreRestFallback';
import { getCachedValue, getOrFetchCached, invalidateCachePrefix } from './queryCache';
import {
  computeActiveStudentsFromAdminDocs,
  computeIndividualStudentAnalytics,
  computeIndividualTestAnalyticsDetail,
  deriveOverviewAttemptsSummaryFromFullWindow,
  deriveOverviewStudentMetricsFromCatalog,
  deriveOverviewTestStatsFromList,
  getStartOfLocalDay,
  hasLegacyScoringAggregateMismatch,
  isSameLocalCalendarDay,
  normalizeAdminAttempt,
  resolveOverviewAverageScore,
  type AdminDashboardOverviewMetrics,
  type AdminStudentMetricRow,
  type IndividualStudentAnalytics,
  type IndividualTestAnalyticsDetail,
  type NormalizedAdminAttempt,
  type OverviewAverageServerAggregates,
  type OverviewMetricKey,
  type RawAttemptRecord,
} from '../shared/adminAnalytics';
import { mapUserDocRecord } from '../shared/authSync';
import type { AdminTestSummary, AnnouncementRecord, TestKind } from '../shared/types';

export interface AdminUserLookupEntry {
  id: string;
  fullName: string;
  email: string;
}

const userDirectoryCache = new Map<string, AdminUserLookupEntry>();
let activeStudentsCompositeIndexUnavailable = false;

function isMissingIndexError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message || '').toLowerCase()
      : '';
  return code === 'failed-precondition' || msg.includes('requires an index');
}

function timestampToIso(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallback;
}

function normalizeTestKind(raw: unknown): TestKind {
  if (raw === 'past_paper') return 'past_paper';
  if (raw === 'expected_paper') return 'expected_paper';
  return 'mock';
}

function mapRawAttempt(id: string, d: Record<string, unknown>): RawAttemptRecord {
  return {
    id,
    studentId: String(d.studentId || ''),
    studentName: String(d.studentName || ''),
    testId: String(d.testId || ''),
    testKind: normalizeTestKind(d.testKind),
    testTitle: String(d.testTitle || ''),
    testCategory: String(d.testCategory || ''),
    testYear: typeof d.testYear === 'number' ? d.testYear : undefined,
    submittedAt: String(d.submittedAt || timestampToIso(d.createdAt)),
    totalQuestions: Number(d.totalQuestions || 0),
    correctCount: Number(d.correctCount || 0),
    incorrectCount: Number(d.incorrectCount || 0),
    skippedCount: Number(d.skippedCount || 0),
    obtainedMarks: Number(d.obtainedMarks || 0),
    percentage: Number(d.percentage || 0),
  };
}

function mapStudentRow(id: string, d: Record<string, unknown>): AdminStudentMetricRow {
  const mapped = mapUserDocRecord(id, d, null, (val) => timestampToIso(val));
  userDirectoryCache.set(id, {
    id,
    fullName: mapped.fullName,
    email: mapped.email,
  });
  return {
    ...mapped,
    attemptsCount: Number(d.attemptsCount || 0),
  };
}

export function getCachedStudentEmailMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const [uid, entry] of userDirectoryCache.entries()) {
    if (entry.email) map.set(uid, entry.email);
  }
  return map;
}

export function getCachedStudentNameMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const [uid, entry] of userDirectoryCache.entries()) {
    if (entry.fullName) map.set(uid, entry.fullName);
  }
  return map;
}

export function clearAdminUserDirectoryCache(): void {
  userDirectoryCache.clear();
}

async function resolveStudentDirectoryEntries(studentIds: string[]): Promise<void> {
  const cachedCatalog = getCachedValue<{ items: AdminStudentMetricRow[]; hasMore: boolean }>(
    'admin:students:catalog:200',
  );
  if (cachedCatalog) {
    for (const s of cachedCatalog.items) {
      if (!userDirectoryCache.has(s.id)) {
        userDirectoryCache.set(s.id, {
          id: s.id,
          fullName: s.fullName,
          email: s.email,
        });
      }
    }
  }
  const missing = Array.from(new Set(studentIds.filter((id) => id && !userDirectoryCache.has(id))));
  if (missing.length === 0) return;

  // Query missing user documents in bounded batches of 10 via documentId() 'in'
  for (let i = 0; i < missing.length; i += 10) {
    const chunk = missing.slice(i, i + 10);
    try {
      await runFirestoreSdkOp(
        async () => {
          const snap = await getDocs(
            query(collection(db, 'users'), where(documentId(), 'in', chunk)),
          );
          for (const docSnap of snap.docs) {
            const d = docSnap.data() as Record<string, unknown>;
            userDirectoryCache.set(docSnap.id, {
              id: docSnap.id,
              fullName: String(d.fullName || 'Student'),
              email: String(d.email || ''),
            });
          }
        },
        auth.currentUser
          ? async () => {
              const idToken = await auth.currentUser!.getIdToken();
              await Promise.allSettled(
                chunk.map(async (uid) => {
                  const rest = await getDocumentViaRest(`users/${uid}`, idToken);
                  if (rest.exists) {
                    userDirectoryCache.set(uid, {
                      id: uid,
                      fullName: String(rest.data.fullName || 'Student'),
                      email: String(rest.data.email || ''),
                    });
                  }
                }),
              );
            }
          : undefined,
      );
    } catch {
      // Non-fatal: studentName from attempt document still renders cleanly
    }
  }
}

export function invalidateAdminAnalyticsCaches(): void {
  invalidateCachePrefix('admin:');
  invalidateCachePrefix('tests:');
  invalidateCachePrefix('testSummary:');
  invalidateCachePrefix('testQuestions:');
  invalidateCachePrefix('mcqCategories:');
}

export async function fetchAdminDashboardOverviewData(params: {
  forceRefresh?: boolean;
  currentAdminCreatedAt?: string;
} = {}): Promise<{
  metrics: AdminDashboardOverviewMetrics;
  recentSubmissions: NormalizedAdminAttempt[];
  fetchedAtIso: string;
}> {
  if (params.forceRefresh) {
    invalidateCachePrefix('admin:overview');
    invalidateCachePrefix('admin:recent10');
  }

  return getOrFetchCached('admin:overview:bundle', 30_000, async () => {
    const startOfToday = getStartOfLocalDay();
    const startOfTodayTs = Timestamp.fromDate(startOfToday);
    const hasUser = Boolean(auth.currentUser);

    const restCount = (
      collectionId: string,
      filters: Array<{
        fieldPath: string;
        op?:
          | 'EQUAL'
          | 'NOT_EQUAL'
          | 'GREATER_THAN'
          | 'GREATER_THAN_OR_EQUAL'
          | 'LESS_THAN'
          | 'LESS_THAN_OR_EQUAL';
        value: unknown;
      }> = [],
    ): Promise<number> =>
      runRestWithFreshToken((tok) =>
        runAggregationCountViaRest({ collectionId, filters, idToken: tok }),
      );

    const restSumMcqs = (collectionId: string): Promise<number> =>
      runRestWithFreshToken(async (tok) => {
        const val = await runAggregationMetricViaRest({
          collectionId,
          metric: 'sum',
          fieldPath: 'mcqCount',
          idToken: tok,
        });
        return Number(val || 0);
      });

    const cachedStudentsCatalog = getCachedValue<{
      items: AdminStudentMetricRow[];
      hasMore: boolean;
    }>('admin:students:catalog:200');
    const derivedStudents =
      cachedStudentsCatalog && !cachedStudentsCatalog.hasMore
        ? deriveOverviewStudentMetricsFromCatalog(cachedStudentsCatalog.items)
        : null;

    const getCachedFullTests = (kind: TestKind) => {
      const page = getCachedValue<{ items: AdminTestSummary[]; hasMore: boolean }>(
        `admin:tests:${kind}:100:first`,
      );
      return page && !page.hasMore ? deriveOverviewTestStatsFromList(page.items) : null;
    };
    const derivedMockStats = getCachedFullTests('mock');
    const derivedPastStats = getCachedFullTests('past_paper');
    const derivedExpectedStats = getCachedFullTests('expected_paper');

    const cachedAnnouncements50 = getCachedValue<{
      items: AnnouncementRecord[];
      hasMore: boolean;
    }>('admin:announcements:50:first');
    const cachedAnnouncements100 = getCachedValue<{
      items: AnnouncementRecord[];
      hasMore: boolean;
    }>('admin:announcements:100:first');
    const fullAnnouncements =
      cachedAnnouncements100 && !cachedAnnouncements100.hasMore
        ? cachedAnnouncements100.items
        : cachedAnnouncements50 && !cachedAnnouncements50.hasMore
          ? cachedAnnouncements50.items
          : null;
    const derivedPublishedAnnouncements = fullAnnouncements
      ? fullAnnouncements.filter((a) => a.isPublished).length
      : null;

    const cachedAttempts500 = getCachedValue<{
      attempts: NormalizedAdminAttempt[];
      hasOlderRecordsHint: boolean;
    }>('admin:attemptsWindow:500');
    const cachedAttempts200 = getCachedValue<{
      attempts: NormalizedAdminAttempt[];
      hasOlderRecordsHint: boolean;
    }>('admin:attemptsWindow:200');
    const fullAttemptsCache =
      cachedAttempts500 && !cachedAttempts500.hasOlderRecordsHint
        ? cachedAttempts500
        : cachedAttempts200 && !cachedAttempts200.hasOlderRecordsHint
          ? cachedAttempts200
          : null;
    const derivedAttempts = fullAttemptsCache
      ? deriveOverviewAttemptsSummaryFromFullWindow(fullAttemptsCache.attempts)
      : null;

    const countActiveStudentsSafe = async (): Promise<number> => {
      if (!activeStudentsCompositeIndexUnavailable) {
        try {
          return await runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(
                  collection(db, 'users'),
                  where('role', '==', 'student'),
                  where('status', '==', 'active'),
                ),
              );
              return Number(snap.data().count || 0);
            },
            hasUser
              ? () =>
                  restCount('users', [
                    { fieldPath: 'role', value: 'student' },
                    { fieldPath: 'status', value: 'active' },
                  ])
              : undefined,
          );
        } catch (err) {
          if (isMissingIndexError(err)) {
            activeStudentsCompositeIndexUnavailable = true;
          }
        }
      }
      // Fallback to single-field active count minus ONLY active admins (no composite index needed)
      const [activeAll, adminStatuses] = await Promise.all([
        runFirestoreSdkOp(
          async () =>
            Number(
              (
                await getCountFromServer(
                  query(collection(db, 'users'), where('status', '==', 'active')),
                )
              ).data().count || 0,
            ),
          hasUser ? () => restCount('users', [{ fieldPath: 'status', value: 'active' }]) : undefined,
        ),
        runFirestoreSdkOp(
          async () => {
            const snap = await getDocs(
              query(collection(db, 'users'), where('role', '==', 'admin'), limit(50)),
            );
            return snap.docs.map((d) => (d.data() as Record<string, unknown>).status);
          },
          hasUser
            ? async () => {
                const tok = await auth.currentUser!.getIdToken();
                const rows = await runStructuredQueryViaRest({
                  collectionId: 'users',
                  filters: [{ fieldPath: 'role', value: 'admin' }],
                  limitCount: 50,
                  idToken: tok,
                });
                return rows.map((r) => r.data.status);
              }
            : undefined,
        ),
      ]);
      return computeActiveStudentsFromAdminDocs(activeAll, adminStatuses);
    };

    const [
      totalStudentsRes,
      activeStudentsRes,
      newTodayRes,
      pubMockRes,
      pubPastRes,
      pubExpectedRes,
      totalMockRes,
      totalPastRes,
      totalExpectedRes,
      mockMcqsRes,
      pastMcqsRes,
      expectedMcqsRes,
      annRes,
      totalAttemptsRes,
      avgScoreRes,
      recentAttemptsRes,
    ] = await Promise.allSettled([
      derivedStudents
        ? Promise.resolve(derivedStudents.totalStudents)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(collection(db, 'users'), where('role', '==', 'student')),
              );
              return Number(snap.data().count || 0);
            },
            hasUser ? () => restCount('users', [{ fieldPath: 'role', value: 'student' }]) : undefined,
          ),
      derivedStudents
        ? Promise.resolve(derivedStudents.activeStudents)
        : countActiveStudentsSafe(),
      derivedStudents
        ? Promise.resolve(derivedStudents.newRegistrationsToday)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(collection(db, 'users'), where('createdAt', '>=', startOfTodayTs)),
              );
              const rawCount = Number(snap.data().count || 0);
              const adminCreatedToday =
                params.currentAdminCreatedAt &&
                isSameLocalCalendarDay(params.currentAdminCreatedAt)
                  ? 1
                  : 0;
              return Math.max(0, rawCount - adminCreatedToday);
            },
            hasUser
              ? async () => {
                  const rawCount = await restCount('users', [
                    {
                      fieldPath: 'createdAt',
                      op: 'GREATER_THAN_OR_EQUAL',
                      value: startOfToday,
                    },
                  ]);
                  const adminCreatedToday =
                    params.currentAdminCreatedAt &&
                    isSameLocalCalendarDay(params.currentAdminCreatedAt)
                      ? 1
                      : 0;
                  return Math.max(0, rawCount - adminCreatedToday);
                }
              : () => Promise.resolve(0),
          ),
      derivedMockStats
        ? Promise.resolve(derivedMockStats.publishedCount)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(collection(db, 'mockTests'), where('isPublished', '==', true)),
              );
              return Number(snap.data().count || 0);
            },
            hasUser
              ? () => restCount('mockTests', [{ fieldPath: 'isPublished', value: true }])
              : undefined,
          ),
      derivedPastStats
        ? Promise.resolve(derivedPastStats.publishedCount)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(collection(db, 'pastPapers'), where('isPublished', '==', true)),
              );
              return Number(snap.data().count || 0);
            },
            hasUser
              ? () => restCount('pastPapers', [{ fieldPath: 'isPublished', value: true }])
              : undefined,
          ),
      derivedExpectedStats
        ? Promise.resolve(derivedExpectedStats.publishedCount)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(
                query(collection(db, 'expectedPapers'), where('isPublished', '==', true)),
              );
              return Number(snap.data().count || 0);
            },
            hasUser
              ? () => restCount('expectedPapers', [{ fieldPath: 'isPublished', value: true }])
              : undefined,
          ),
      derivedMockStats
        ? Promise.resolve(derivedMockStats.totalCount)
        : runFirestoreSdkOp(
            async () => Number((await getCountFromServer(collection(db, 'mockTests'))).data().count || 0),
            hasUser ? () => restCount('mockTests') : undefined,
          ),
      derivedPastStats
        ? Promise.resolve(derivedPastStats.totalCount)
        : runFirestoreSdkOp(
            async () => Number((await getCountFromServer(collection(db, 'pastPapers'))).data().count || 0),
            hasUser ? () => restCount('pastPapers') : undefined,
          ),
      derivedExpectedStats
        ? Promise.resolve(derivedExpectedStats.totalCount)
        : runFirestoreSdkOp(
            async () => Number((await getCountFromServer(collection(db, 'expectedPapers'))).data().count || 0),
            hasUser ? () => restCount('expectedPapers') : undefined,
          ),
      derivedMockStats
        ? Promise.resolve(derivedMockStats.totalMcqs)
        : runFirestoreSdkOp(
            async () =>
              Number(
                (await getAggregateFromServer(collection(db, 'mockTests'), { totalMcqs: sum('mcqCount') })).data()
                  .totalMcqs || 0,
              ),
            hasUser ? () => restSumMcqs('mockTests') : undefined,
          ),
      derivedPastStats
        ? Promise.resolve(derivedPastStats.totalMcqs)
        : runFirestoreSdkOp(
            async () =>
              Number(
                (await getAggregateFromServer(collection(db, 'pastPapers'), { totalMcqs: sum('mcqCount') })).data()
                  .totalMcqs || 0,
              ),
            hasUser ? () => restSumMcqs('pastPapers') : undefined,
          ),
      derivedExpectedStats
        ? Promise.resolve(derivedExpectedStats.totalMcqs)
        : runFirestoreSdkOp(
            async () =>
              Number(
                (await getAggregateFromServer(collection(db, 'expectedPapers'), { totalMcqs: sum('mcqCount') })).data()
                  .totalMcqs || 0,
              ),
            hasUser ? () => restSumMcqs('expectedPapers') : undefined,
          ),
      derivedPublishedAnnouncements !== null
        ? Promise.resolve(derivedPublishedAnnouncements)
        : runFirestoreSdkOp(
            async () =>
              Number(
                (
                  await getCountFromServer(
                    query(collection(db, 'announcements'), where('isPublished', '==', true)),
                  )
                ).data().count || 0,
              ),
            hasUser
              ? () => restCount('announcements', [{ fieldPath: 'isPublished', value: true }])
              : undefined,
          ),
      derivedAttempts
        ? Promise.resolve(derivedAttempts.totalTestAttempts)
        : runFirestoreSdkOp(
            async () => {
              const snap = await getCountFromServer(collection(db, 'testAttempts'));
              return Number(snap.data().count || 0);
            },
            hasUser ? () => restCount('testAttempts') : undefined,
          ),
      derivedAttempts
        ? Promise.resolve<OverviewAverageServerAggregates>({
            avgPct: derivedAttempts.overallAverageScore,
            sumCorrect: 0,
            sumObtained: 0,
          })
        : runFirestoreSdkOp(
            async (): Promise<OverviewAverageServerAggregates> => {
              const s = await getAggregateFromServer(collection(db, 'testAttempts'), {
                avgPct: average('percentage'),
                sumCorrect: sum('correctCount'),
                sumObtained: sum('obtainedMarks'),
              });
              const data = s.data();
              const avgVal = data.avgPct;
              return {
                avgPct: typeof avgVal === 'number' && Number.isFinite(avgVal) ? avgVal : null,
                sumCorrect: Number(data.sumCorrect || 0),
                sumObtained: Number(data.sumObtained || 0),
              };
            },
            hasUser
              ? () =>
                  runRestWithFreshToken(async (tok): Promise<OverviewAverageServerAggregates> => {
                    const fields = await runAggregationMetricsViaRest({
                      collectionId: 'testAttempts',
                      aggregations: [
                        { alias: 'avgPct', metric: 'avg', fieldPath: 'percentage' },
                        { alias: 'sumCorrect', metric: 'sum', fieldPath: 'correctCount' },
                        { alias: 'sumObtained', metric: 'sum', fieldPath: 'obtainedMarks' },
                      ],
                      idToken: tok,
                    });
                    return {
                      avgPct: fields.avgPct ?? null,
                      sumCorrect: Number(fields.sumCorrect || 0),
                      sumObtained: Number(fields.sumObtained || 0),
                    };
                  })
              : undefined,
          ),
      derivedAttempts
        ? Promise.resolve<RawAttemptRecord[]>([])
        : runFirestoreSdkOp(
            async () => {
              const snap = await getDocs(
                query(collection(db, 'testAttempts'), orderBy('createdAt', 'desc'), limit(10)),
              );
              return snap.docs.map((docSnap) =>
                mapRawAttempt(docSnap.id, docSnap.data() as Record<string, unknown>),
              );
            },
            hasUser
              ? async () =>
                  runRestWithFreshToken(async (tok) => {
                    const rows = await runStructuredQueryViaRest({
                      collectionId: 'testAttempts',
                      orderBy: [{ fieldPath: 'createdAt', direction: 'DESCENDING' }],
                      limitCount: 10,
                      idToken: tok,
                    });
                    return rows
                      .map((r) => mapRawAttempt(r.id, r.data))
                      .sort(
                        (a, b) =>
                          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
                      )
                      .slice(0, 10);
                  })
              : undefined,
          ),
    ]);

    let recentSubmissions: NormalizedAdminAttempt[];
    if (derivedAttempts) {
      recentSubmissions = derivedAttempts.recentSubmissions;
    } else {
      const rawRecent =
        recentAttemptsRes.status === 'fulfilled' ? recentAttemptsRes.value : [];
      await resolveStudentDirectoryEntries(rawRecent.map((r) => r.studentId));
      const emailMap = getCachedStudentEmailMap();
      recentSubmissions = rawRecent.map((raw) => normalizeAdminAttempt(raw, emailMap));
    }

    const failedMetrics: OverviewMetricKey[] = [];

    const totalStudents =
      totalStudentsRes.status === 'fulfilled'
        ? totalStudentsRes.value
        : (failedMetrics.push('totalStudents'), null);

    const activeStudents =
      activeStudentsRes.status === 'fulfilled'
        ? activeStudentsRes.value
        : (failedMetrics.push('activeStudents'), null);

    const newRegistrationsToday =
      newTodayRes.status === 'fulfilled'
        ? newTodayRes.value
        : (failedMetrics.push('newRegistrationsToday'), null);

    let totalPublishedTests: number | null = null;
    if (
      pubMockRes.status === 'fulfilled' &&
      pubPastRes.status === 'fulfilled' &&
      pubExpectedRes.status === 'fulfilled'
    ) {
      totalPublishedTests = pubMockRes.value + pubPastRes.value + pubExpectedRes.value;
    } else {
      failedMetrics.push('totalPublishedTests');
    }

    const totalMockTests =
      totalMockRes.status === 'fulfilled'
        ? totalMockRes.value
        : (failedMetrics.push('totalMockTests'), null);
    const totalPastPapers =
      totalPastRes.status === 'fulfilled'
        ? totalPastRes.value
        : (failedMetrics.push('totalPastPapers'), null);
    const totalExpectedPapers =
      totalExpectedRes.status === 'fulfilled'
        ? totalExpectedRes.value
        : (failedMetrics.push('totalExpectedPapers'), null);

    let totalMcqs: number | null = null;
    if (
      mockMcqsRes.status === 'fulfilled' &&
      pastMcqsRes.status === 'fulfilled' &&
      expectedMcqsRes.status === 'fulfilled'
    ) {
      totalMcqs = mockMcqsRes.value + pastMcqsRes.value + expectedMcqsRes.value;
    } else {
      failedMetrics.push('totalMcqs');
    }

    const publishedAnnouncements =
      annRes.status === 'fulfilled'
        ? annRes.value
        : (failedMetrics.push('publishedAnnouncements'), null);

    if (!derivedAttempts && recentAttemptsRes.status === 'rejected') {
      failedMetrics.push('recentSubmissions');
    }

    const totalTestAttempts =
      totalAttemptsRes.status === 'fulfilled'
        ? totalAttemptsRes.value
        : (failedMetrics.push('totalTestAttempts'), null);

    let fullWindowForAverage: NormalizedAdminAttempt[] | null = fullAttemptsCache
      ? fullAttemptsCache.attempts
      : null;
    const serverAggregates = avgScoreRes.status === 'fulfilled' ? avgScoreRes.value : null;

    if (
      !fullWindowForAverage &&
      totalTestAttempts !== null &&
      totalTestAttempts > recentSubmissions.length &&
      totalTestAttempts <= 500 &&
      serverAggregates &&
      hasLegacyScoringAggregateMismatch(serverAggregates)
    ) {
      try {
        const win = await fetchAdminAttemptsAnalyticsWindow(500, false);
        if (!win.hasOlderRecordsHint) {
          fullWindowForAverage = win.attempts;
        }
      } catch {
        // Non-fatal: resolver below marks overallAverageSource = 'unavailable'
      }
    }

    const averageResolution = resolveOverviewAverageScore({
      totalTestAttempts,
      fullAttemptsWindow: fullWindowForAverage,
      recentSubmissions,
      serverAggregates,
      serverAggregateFailed: avgScoreRes.status === 'rejected',
    });

    if (averageResolution.overallAverageSource === 'unavailable') {
      failedMetrics.push('overallAverageScore');
    }

    return {
      metrics: {
        totalStudents,
        activeStudents,
        newRegistrationsToday,
        totalPublishedTests,
        totalTestAttempts,
        overallAverageScore: averageResolution.overallAverageScore,
        overallAverageSource: averageResolution.overallAverageSource,
        totalMockTests,
        totalPastPapers,
        totalExpectedPapers,
        totalMcqs,
        publishedAnnouncements,
        failedMetrics,
        isPartial: failedMetrics.length > 0,
        averageWarning: averageResolution.averageWarning,
      },
      recentSubmissions,
      fetchedAtIso: new Date().toISOString(),
    };
  });
}

export async function fetchRecentSubmissionsPage(
  pageSize = 25,
  cursor?: QueryDocumentSnapshot | null,
  restCursor?: string | null,
): Promise<{
  items: NormalizedAdminAttempt[];
  nextCursor: QueryDocumentSnapshot | null;
  nextRestCursor: string | null;
  hasMore: boolean;
  paginationIncomplete?: boolean;
}> {
  type RecentSubmissionsPageResult = {
    items: NormalizedAdminAttempt[];
    nextCursor: QueryDocumentSnapshot | null;
    nextRestCursor: string | null;
    hasMore: boolean;
    paginationIncomplete?: boolean;
  };
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const sdkFetch = async (): Promise<RecentSubmissionsPageResult> => {
    const constraints: QueryConstraint[] = [orderBy('createdAt', 'desc'), limit(safePageSize + 1)];
    if (cursor) constraints.push(startAfter(cursor));

    const snap = await getDocs(query(collection(db, 'testAttempts'), ...constraints));
    const hasMore = snap.docs.length > safePageSize;
    const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
    const raw = docs.map((d) => mapRawAttempt(d.id, d.data() as Record<string, unknown>));
    await resolveStudentDirectoryEntries(raw.map((r) => r.studentId));
    const emailMap = getCachedStudentEmailMap();

    return {
      items: raw.map((r) => normalizeAdminAttempt(r, emailMap)),
      nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
      nextRestCursor: null,
      hasMore,
      paginationIncomplete: false,
    };
  };

  const restFetch = async (): Promise<RecentSubmissionsPageResult> =>
    runRestWithFreshToken(async (idToken) => {
      const rows = await runStructuredQueryWithMetaViaRest({
        collectionId: 'testAttempts',
        orderBy: [{ fieldPath: 'createdAt', direction: 'DESCENDING' }],
        startAt: restCursor
          ? { values: [{ timestampValue: restCursor }], before: false }
          : undefined,
        limitCount: safePageSize + 1,
        idToken,
      });
      const { rows: pageRows, hasMore } = slicePaginatedRestRows(rows, safePageSize);
      const raw = pageRows.map((r) => mapRawAttempt(r.id, r.data));
      await resolveStudentDirectoryEntries(raw.map((r) => r.studentId));
      const emailMap = getCachedStudentEmailMap();

      const lastRow = hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1] : null;
      const tsField = lastRow?.rawFields?.createdAt;
      const nextRestCursor =
        tsField && 'timestampValue' in tsField && typeof tsField.timestampValue === 'string'
          ? tsField.timestampValue
          : null;

      return {
        items: raw.map((r) => normalizeAdminAttempt(r, emailMap)),
        nextCursor: null,
        nextRestCursor,
        hasMore,
        paginationIncomplete: hasMore && !nextRestCursor,
      };
    });

  if (cursor) {
    return runFirestoreSdkOp<RecentSubmissionsPageResult>(sdkFetch);
  }
  if (restCursor) {
    return restFetch();
  }

  return runFirestoreSdkOp<RecentSubmissionsPageResult>(
    sdkFetch,
    auth.currentUser ? restFetch : undefined,
  );
}

export async function fetchAdminStudentsCatalog(
  batchSize = 200,
  forceRefresh = false,
): Promise<{
  items: AdminStudentMetricRow[];
  nextCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  paginationIncomplete?: boolean;
}> {
  type StudentsCatalogResult = {
    items: AdminStudentMetricRow[];
    nextCursor: QueryDocumentSnapshot | null;
    hasMore: boolean;
    paginationIncomplete?: boolean;
  };
  const safeBatchSize = Math.max(1, Math.floor(batchSize));
  if (forceRefresh) {
    invalidateCachePrefix('admin:students:');
  }
  return getOrFetchCached<StudentsCatalogResult>(`admin:students:catalog:${safeBatchSize}`, 60_000, async () =>
    runFirestoreSdkOp<StudentsCatalogResult>(
      async () => {
        const snap = await getDocs(
          query(collection(db, 'users'), where('role', '==', 'student'), limit(safeBatchSize + 1)),
        );
        const hasMore = snap.docs.length > safeBatchSize;
        const docs = hasMore ? snap.docs.slice(0, safeBatchSize) : snap.docs;
        const items = docs
          .map((d) => mapStudentRow(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return {
          items,
          nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
          hasMore,
          paginationIncomplete: false,
        };
      },
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const rawRows = await runStructuredQueryViaRest({
                collectionId: 'users',
                filters: [{ fieldPath: 'role', value: 'student' }],
                limitCount: safeBatchSize + 1,
                idToken,
              });
              const { rows: pageRows, hasMore } = slicePaginatedRestRows(rawRows, safeBatchSize);
              const items = pageRows
                .map((r) => mapStudentRow(r.id, r.data))
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              return {
                items,
                nextCursor: null,
                hasMore,
                paginationIncomplete: hasMore,
              };
            })
        : undefined,
    ),
  );
}

export async function fetchMoreAdminStudentsBatch(
  cursor: QueryDocumentSnapshot,
  batchSize = 200,
): Promise<{
  items: AdminStudentMetricRow[];
  nextCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const snap = await getDocs(
    query(
      collection(db, 'users'),
      where('role', '==', 'student'),
      startAfter(cursor),
      limit(batchSize + 1),
    ),
  );
  const hasMore = snap.docs.length > batchSize;
  const docs = hasMore ? snap.docs.slice(0, batchSize) : snap.docs;
  const items = docs.map((d) => mapStudentRow(d.id, d.data() as Record<string, unknown>));
  return {
    items,
    nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
    hasMore,
  };
}

export async function fetchAdminAttemptsAnalyticsWindow(
  windowSize = 200,
  forceRefresh = false,
): Promise<{
  attempts: NormalizedAdminAttempt[];
  windowSize: number;
  hasOlderRecordsHint: boolean;
}> {
  if (forceRefresh) {
    invalidateCachePrefix('admin:attemptsWindow:');
  }

  return getOrFetchCached(`admin:attemptsWindow:${windowSize}`, 60_000, async () =>
    runFirestoreSdkOp(
      async () => {
        const snap = await getDocs(
          query(collection(db, 'testAttempts'), orderBy('createdAt', 'desc'), limit(windowSize + 1)),
        );
        const hasOlderRecordsHint = snap.docs.length > windowSize;
        const docs = hasOlderRecordsHint ? snap.docs.slice(0, windowSize) : snap.docs;
        const raw = docs.map((d) => mapRawAttempt(d.id, d.data() as Record<string, unknown>));
        await resolveStudentDirectoryEntries(raw.map((r) => r.studentId));
        const emailMap = getCachedStudentEmailMap();

        return {
          attempts: raw.map((r) => normalizeAdminAttempt(r, emailMap)),
          windowSize,
          hasOlderRecordsHint,
        };
      },
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const rows = await runStructuredQueryViaRest({
                collectionId: 'testAttempts',
                orderBy: [{ fieldPath: 'createdAt', direction: 'DESCENDING' }],
                limitCount: windowSize + 1,
                idToken,
              });
              const hasOlderRecordsHint = rows.length > windowSize;
              const sliced = hasOlderRecordsHint ? rows.slice(0, windowSize) : rows;
              const raw = sliced.map((r) => mapRawAttempt(r.id, r.data));
              await resolveStudentDirectoryEntries(raw.map((r) => r.studentId));
              const emailMap = getCachedStudentEmailMap();

              return {
                attempts: raw.map((r) => normalizeAdminAttempt(r, emailMap)),
                windowSize,
                hasOlderRecordsHint,
              };
            })
        : undefined,
    ),
  );
}

export async function fetchIndividualStudentReportData(
  studentOrId: AdminStudentMetricRow | string,
  forceRefresh = false,
): Promise<IndividualStudentAnalytics> {
  const studentId = typeof studentOrId === 'string' ? studentOrId : studentOrId.id;
  if (forceRefresh) {
    invalidateCachePrefix(`admin:studentProfile:${studentId}`);
  }

  return getOrFetchCached(`admin:studentProfile:${studentId}`, 30_000, async () => {
    let student: AdminStudentMetricRow;
    if (typeof studentOrId === 'string') {
      student = await runFirestoreSdkOp(
        async () => {
          const snap = await getDoc(doc(db, 'users', studentId));
          if (!snap.exists()) {
            throw new Error('Student account record could not be found.');
          }
          return mapStudentRow(snap.id, snap.data() as Record<string, unknown>);
        },
        auth.currentUser
          ? async () =>
              runRestWithFreshToken(async (idToken) => {
                const rest = await getDocumentViaRest(`users/${studentId}`, idToken);
                if (!rest.exists) {
                  throw new Error('Student account record could not be found.');
                }
                return mapStudentRow(studentId, rest.data);
              })
          : undefined,
      );
    } else {
      student = studentOrId;
    }

    const rawAttempts = await runFirestoreSdkOp(
      async () => {
        const attemptsSnap = await getDocs(
          query(collection(db, 'testAttempts'), where('studentId', '==', student.id), limit(100)),
        );
        return attemptsSnap.docs.map((d) =>
          mapRawAttempt(d.id, d.data() as Record<string, unknown>),
        );
      },
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const rows = await runStructuredQueryViaRest({
                collectionId: 'testAttempts',
                filters: [{ fieldPath: 'studentId', value: student.id }],
                limitCount: 100,
                idToken,
              });
              return rows.map((r) => mapRawAttempt(r.id, r.data));
            })
        : undefined,
    );

    const emailMap = new Map([[student.id, student.email]]);
    const normalizedAttempts = rawAttempts.map((raw) => normalizeAdminAttempt(raw, emailMap));

    return computeIndividualStudentAnalytics(student, normalizedAttempts);
  });
}

export async function fetchIndividualTestAnalyticsData(
  test: AdminTestSummary,
  forceRefresh = false,
): Promise<IndividualTestAnalyticsDetail> {
  if (forceRefresh) {
    invalidateCachePrefix(`admin:testAnalytics:${test.id}`);
  }

  return getOrFetchCached(`admin:testAnalytics:${test.id}`, 30_000, async () => {
    const { raw, totalCount } = await runFirestoreSdkOp(
      async () => {
        const [attemptsSnap, countRes] = await Promise.all([
          getDocs(query(collection(db, 'testAttempts'), where('testId', '==', test.id), limit(150))),
          getCountFromServer(
            query(collection(db, 'testAttempts'), where('testId', '==', test.id)),
          ),
        ]);
        const list = attemptsSnap.docs.map((d) =>
          mapRawAttempt(d.id, d.data() as Record<string, unknown>),
        );
        return {
          raw: list,
          totalCount: Number(countRes.data().count || list.length),
        };
      },
      auth.currentUser
        ? async () =>
            runRestWithFreshToken(async (idToken) => {
              const [rows, cnt] = await Promise.all([
                runStructuredQueryViaRest({
                  collectionId: 'testAttempts',
                  filters: [{ fieldPath: 'testId', value: test.id }],
                  limitCount: 150,
                  idToken,
                }),
                runAggregationCountViaRest({
                  collectionId: 'testAttempts',
                  filters: [{ fieldPath: 'testId', value: test.id }],
                  idToken,
                }).catch(() => -1),
              ]);
              const list = rows.map((r) => mapRawAttempt(r.id, r.data));
              return {
                raw: list,
                totalCount: cnt >= 0 ? cnt : list.length,
              };
            })
        : undefined,
    );

    await resolveStudentDirectoryEntries(raw.map((r) => r.studentId));
    const emailMap = getCachedStudentEmailMap();
    const normalized = raw.map((r) => normalizeAdminAttempt(r, emailMap));

    return computeIndividualTestAnalyticsDetail(test, normalized, totalCount);
  });
}
