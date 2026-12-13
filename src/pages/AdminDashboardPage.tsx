import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  fetchAdminAttemptsAnalyticsWindow,
  fetchAdminDashboardOverviewData,
  fetchAdminStudentsCatalog,
  fetchMoreAdminStudentsBatch,
  getCachedStudentEmailMap,
  getCachedStudentNameMap,
  invalidateAdminAnalyticsCaches,
} from '../lib/adminAnalyticsService';
import {
  fetchAdminAnnouncementsPage,
  fetchAdminTestsPage,
  fetchMcqCategories,
  seedFirestoreIfEmpty,
} from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import {
  buildDailyTrendBuckets,
  computeHighestScorersTop10,
  computeSubjectAnalytics,
  type AdminDashboardOverviewMetrics,
  type NormalizedAdminAttempt,
} from '../shared/adminAnalytics';
import { buildLoginRedirectUrl } from '../shared/authRedirect';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import type {
  AdminTestSummary,
  AnnouncementRecord,
  McqCategory,
} from '../shared/types';
import { downloadDashboardSummaryReportPdf } from '../utils/adminPdfReports';
import { AdminShell, type AdminTabKey } from '../components/AdminShell';
import { AdminAnnouncementsManager } from '../components/admin/AdminAnnouncementsManager';
import { AdminCelebrationsManager } from '../components/admin/AdminCelebrationsManager';
import { AdminHighestScorersPanel } from '../components/admin/AdminHighestScorersPanel';
import { AdminNotesManager } from '../components/admin/AdminNotesManager';
import { AdminOverviewSection } from '../components/admin/AdminOverviewSection';
import { AdminSiteSettingsManager } from '../components/admin/AdminSiteSettingsManager';
import { AdminStudentProfileModal } from '../components/admin/AdminStudentProfileModal';
import {
  AdminStudentsManager,
  type AdminStudentRow,
} from '../components/admin/AdminStudentsManager';
import { AdminTestAnalyticsPanel } from '../components/admin/AdminTestAnalyticsPanel';
import { AdminTestsManager } from '../components/admin/AdminTestsManager';
import { McqUploadPanel } from '../components/admin/McqUploadPanel';
import { PublicLayout } from '../components/PublicLayout';

const AdminAnalyticsPanel = lazy(() =>
  import('../components/admin/AdminAnalyticsPanel').then((m) => ({
    default: m.AdminAnalyticsPanel,
  })),
);

const INITIAL_METRICS: AdminDashboardOverviewMetrics = {
  totalStudents: null,
  activeStudents: null,
  newRegistrationsToday: null,
  totalPublishedTests: null,
  totalTestAttempts: null,
  overallAverageScore: null,
  overallAverageSource: 'none',
  totalMockTests: null,
  totalPastPapers: null,
  totalExpectedPapers: null,
  totalMcqs: null,
  publishedAnnouncements: null,
  failedMetrics: [],
  isPartial: false,
};

export function AdminDashboardPage({ initialTab = 'overview' }: { initialTab?: AdminTabKey }) {
  const {
    user,
    isAdmin,
    isUnverifiedAdmin,
    authReady,
    isSeeded,
    siteDataReady,
    refreshSiteData,
    refreshUser,
    resendVerificationEmail,
  } = useApp();
  const location = useLocation();
  const isAuthorizedAdmin = isAdmin;
  const isUnverifiedAdminEmail = isUnverifiedAdmin;

  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
  const [selectedTestForUpload, setSelectedTestForUpload] = useState<string>('');
  const [verifyFeedback, setVerifyFeedback] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Overview state
  const [metrics, setMetrics] = useState<AdminDashboardOverviewMetrics>(INITIAL_METRICS);
  const [recentSubmissions, setRecentSubmissions] = useState<NormalizedAdminAttempt[]>([]);
  const [lastRefreshedIso, setLastRefreshedIso] = useState('');
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Lazy-loaded module slices
  const [tests, setTests] = useState<AdminTestSummary[]>([]);
  const [testsHasMore, setTestsHasMore] = useState(false);
  const [categories, setCategories] = useState<McqCategory[]>([]);
  const testsLoadedRef = useRef(false);

  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [studentsCursor, setStudentsCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [studentsHasMore, setStudentsHasMore] = useState(false);
  const [studentsPaginationIncomplete, setStudentsPaginationIncomplete] = useState(false);
  const [loadingMoreStudents, setLoadingMoreStudents] = useState(false);
  const studentsLoadedRef = useRef(false);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const announcementsLoadedRef = useRef(false);

  const [attemptsWindow, setAttemptsWindow] = useState<NormalizedAdminAttempt[]>([]);
  const [attemptsWindowSize, setAttemptsWindowSize] = useState(200);
  const [hasOlderAttemptsHint, setHasOlderAttemptsHint] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const attemptsLoadedRef = useRef(false);

  // Student Profile Modal & PDF state
  const [profileTarget, setProfileTarget] = useState<{
    student?: AdminStudentRow;
    studentId: string;
  } | null>(null);
  const [summaryPdfBusy, setSummaryPdfBusy] = useState(false);
  const [adminError, setAdminError] = useState('');

  const loadOverview = useCallback(
    async (forceRefresh = false) => {
      setAdminError('');
      try {
        if (siteDataReady && !isSeeded) {
          try {
            const seededNow = await seedFirestoreIfEmpty();
            if (seededNow) {
              await refreshSiteData(true);
            }
          } catch {
            // Non-fatal if collections are empty
          }
        }
        const ov = await fetchAdminDashboardOverviewData({
          forceRefresh,
          currentAdminCreatedAt: user?.createdAt,
        });
        setMetrics(ov.metrics);
        setRecentSubmissions(ov.recentSubmissions);
        setLastRefreshedIso(ov.fetchedAtIso);
      } catch (err) {
        setAdminError(
          err instanceof Error ? err.message : 'Unable to load admin overview statistics.',
        );
      } finally {
        setOverviewLoading(false);
      }
    },
    [isSeeded, refreshSiteData, siteDataReady, user?.createdAt],
  );

  const loadTestsAndCategories = useCallback(async (force = false) => {
    if (!force && testsLoadedRef.current) return;
    const [mocksRes, papersRes, expectedRes, catRes] = await Promise.allSettled([
      fetchAdminTestsPage('mock', 100),
      fetchAdminTestsPage('past_paper', 100),
      fetchAdminTestsPage('expected_paper', 100),
      fetchMcqCategories(force),
    ]);

    const errors: string[] = [];
    if (mocksRes.status === 'rejected') {
      errors.push(mocksRes.reason instanceof Error ? mocksRes.reason.message : 'Unable to load mock tests.');
    }
    if (papersRes.status === 'rejected') {
      errors.push(papersRes.reason instanceof Error ? papersRes.reason.message : 'Unable to load past papers.');
    }
    if (expectedRes.status === 'rejected') {
      errors.push(expectedRes.reason instanceof Error ? expectedRes.reason.message : 'Unable to load expected papers.');
    }
    if (catRes.status === 'rejected') {
      errors.push(catRes.reason instanceof Error ? catRes.reason.message : 'Unable to load MCQ categories.');
    }

    const mockItems = mocksRes.status === 'fulfilled' ? mocksRes.value.items : [];
    const paperItems = papersRes.status === 'fulfilled' ? papersRes.value.items : [];
    const expectedItems = expectedRes.status === 'fulfilled' ? expectedRes.value.items : [];
    const categoryItems = catRes.status === 'fulfilled' ? catRes.value : [];
    const anyMore =
      (mocksRes.status === 'fulfilled' && mocksRes.value.hasMore) ||
      (papersRes.status === 'fulfilled' && papersRes.value.hasMore) ||
      (expectedRes.status === 'fulfilled' && expectedRes.value.hasMore);

    setTests([...mockItems, ...paperItems, ...expectedItems]);
    setTestsHasMore(anyMore);
    setCategories(categoryItems);
    if (errors.length > 0) {
      setAdminError(errors[0]);
      testsLoadedRef.current = false;
    } else {
      testsLoadedRef.current = true;
    }
  }, []);

  const loadStudentsCatalog = useCallback(async (force = false) => {
    if (!force && studentsLoadedRef.current) return;
    const page = await fetchAdminStudentsCatalog(200, force);
    setStudents(page.items);
    setStudentsCursor(page.nextCursor);
    setStudentsHasMore(page.hasMore);
    setStudentsPaginationIncomplete(Boolean(page.paginationIncomplete));
    studentsLoadedRef.current = true;
  }, []);

  const loadAttemptsAnalytics = useCallback(
    async (windowLimit = 200, force = false) => {
      if (!force && attemptsLoadedRef.current && windowLimit <= attemptsWindowSize) return;
      setAnalyticsLoading(true);
      try {
        const res = await fetchAdminAttemptsAnalyticsWindow(windowLimit, force);
        setAttemptsWindow(res.attempts);
        setAttemptsWindowSize(res.windowSize);
        setHasOlderAttemptsHint(res.hasOlderRecordsHint);
        attemptsLoadedRef.current = true;
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [attemptsWindowSize],
  );

  const loadAnnouncements = useCallback(async (force = false) => {
    if (!force && announcementsLoadedRef.current) return;
    const annRes = await fetchAdminAnnouncementsPage(50);
    setAnnouncements(annRes.items);
    announcementsLoadedRef.current = true;
  }, []);

  // Load overview on authorized mount once initial site data bootstrap resolves
  useEffect(() => {
    if (authReady && isAuthorizedAdmin && siteDataReady) {
      void loadOverview(false);
    } else if (authReady && !isAuthorizedAdmin) {
      setOverviewLoading(false);
    }
  }, [authReady, isAuthorizedAdmin, loadOverview, siteDataReady]);

  // Spark-optimized lazy tab data loading
  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin) return;
    let cancelled = false;

    const loadTabDependencies = async () => {
      try {
        if (
          activeTab === 'mock_tests' ||
          activeTab === 'past_papers' ||
          activeTab === 'expected_papers' ||
          activeTab === 'mcq_upload'
        ) {
          await loadTestsAndCategories(false);
        } else if (activeTab === 'students') {
          await loadStudentsCatalog(false);
        } else if (activeTab === 'announcements') {
          await loadAnnouncements(false);
        } else if (activeTab === 'analytics') {
          await Promise.all([
            loadStudentsCatalog(false),
            loadTestsAndCategories(false),
            loadAttemptsAnalytics(attemptsWindowSize, false),
          ]);
        } else if (activeTab === 'top_scorers') {
          await Promise.all([
            loadStudentsCatalog(false),
            loadAttemptsAnalytics(attemptsWindowSize, false),
          ]);
        } else if (activeTab === 'test_analytics') {
          await Promise.all([
            loadTestsAndCategories(false),
            loadAttemptsAnalytics(attemptsWindowSize, false),
          ]);
        }
      } catch (err) {
        if (!cancelled) {
          setAdminError(
            err instanceof Error ? err.message : 'Unable to load requested admin section.',
          );
        }
      }
    };

    void loadTabDependencies();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    authReady,
    isAuthorizedAdmin,
    attemptsWindowSize,
    loadAnnouncements,
    loadAttemptsAnalytics,
    loadStudentsCatalog,
    loadTestsAndCategories,
  ]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    setAdminError('');
    try {
      invalidateAdminAnalyticsCaches();
      testsLoadedRef.current = false;
      studentsLoadedRef.current = false;
      attemptsLoadedRef.current = false;
      announcementsLoadedRef.current = false;

      const jobs: Array<Promise<unknown>> = [loadOverview(true), refreshSiteData(true)];

      if (
        activeTab === 'mock_tests' ||
        activeTab === 'past_papers' ||
        activeTab === 'expected_papers' ||
        activeTab === 'mcq_upload'
      ) {
        jobs.push(loadTestsAndCategories(true));
      } else if (activeTab === 'students') {
        jobs.push(loadStudentsCatalog(true));
      } else if (activeTab === 'announcements') {
        jobs.push(loadAnnouncements(true));
      } else if (activeTab === 'analytics') {
        jobs.push(
          loadStudentsCatalog(true),
          loadTestsAndCategories(true),
          loadAttemptsAnalytics(attemptsWindowSize, true),
        );
      } else if (activeTab === 'top_scorers') {
        jobs.push(
          loadStudentsCatalog(true),
          loadAttemptsAnalytics(attemptsWindowSize, true),
        );
      } else if (activeTab === 'test_analytics') {
        jobs.push(
          loadTestsAndCategories(true),
          loadAttemptsAnalytics(attemptsWindowSize, true),
        );
      }

      await Promise.all(jobs);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to refresh dashboard.');
    } finally {
      setRefreshing(false);
    }
  }, [
    activeTab,
    attemptsWindowSize,
    loadAnnouncements,
    loadAttemptsAnalytics,
    loadOverview,
    loadStudentsCatalog,
    loadTestsAndCategories,
    refreshSiteData,
  ]);

  const handleLoadMoreStudents = useCallback(async () => {
    if (!studentsCursor || loadingMoreStudents) return;
    setLoadingMoreStudents(true);
    try {
      const next = await fetchMoreAdminStudentsBatch(studentsCursor, 200);
      setStudents((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const merged = [...prev];
        for (const item of next.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setStudentsCursor(next.nextCursor);
      setStudentsHasMore(next.hasMore);
      setStudentsPaginationIncomplete(false);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to load additional students.');
    } finally {
      setLoadingMoreStudents(false);
    }
  }, [studentsCursor, loadingMoreStudents]);

  const handleSaveSummaryPdf = useCallback(async () => {
    if (summaryPdfBusy) return;
    setSummaryPdfBusy(true);
    setAdminError('');
    try {
      let currentAttempts = attemptsWindow;
      let currentStudents = students;
      if (!attemptsLoadedRef.current) {
        const res = await fetchAdminAttemptsAnalyticsWindow(200, false);
        currentAttempts = res.attempts;
        setAttemptsWindow(res.attempts);
        setHasOlderAttemptsHint(res.hasOlderRecordsHint);
        attemptsLoadedRef.current = true;
      }
      if (!studentsLoadedRef.current) {
        const std = await fetchAdminStudentsCatalog(200, false);
        currentStudents = std.items;
        setStudents(std.items);
        setStudentsCursor(std.nextCursor);
        setStudentsHasMore(std.hasMore);
        setStudentsPaginationIncomplete(Boolean(std.paginationIncomplete));
        studentsLoadedRef.current = true;
      }

      const emailMap = getCachedStudentEmailMap();
      const nameMap = getCachedStudentNameMap();
      for (const s of currentStudents) {
        if (s.email) emailMap.set(s.id, s.email);
        if (s.fullName) nameMap.set(s.id, s.fullName);
      }

      await downloadDashboardSummaryReportPdf({
        overview: metrics,
        recentSubmissions,
        registrationTrend: buildDailyTrendBuckets(
          currentStudents.map((s) => s.createdAt),
          14,
        ),
        attemptTrend: buildDailyTrendBuckets(
          currentAttempts.map((a) => a.submittedAt),
          14,
        ),
        subjectAnalytics: computeSubjectAnalytics(currentAttempts),
        topScorers: computeHighestScorersTop10(currentAttempts, emailMap, nameMap),
      });
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to generate summary PDF.');
    } finally {
      setSummaryPdfBusy(false);
    }
  }, [attemptsWindow, metrics, recentSubmissions, students, summaryPdfBusy]);

  const publishedTests = useMemo(
    () => tests.filter((t) => t.isPublished && !t.isArchived),
    [tests],
  );

  const openStudentProfileById = useCallback(
    (studentId: string) => {
      const existing = students.find((s) => s.id === studentId);
      setProfileTarget({ student: existing, studentId });
    },
    [students],
  );

  if (!authReady) {
    return (
      <PublicLayout>
        <div className="p-12 text-center text-sm text-[#252525]/80 dark:text-[#E7E1D7]">
          Checking administrator session...
        </div>
      </PublicLayout>
    );
  }

  if (!isActiveAuthenticatedStudent(user)) {
    const target = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={buildLoginRedirectUrl(target)}
        state={{ from: target }}
        replace
      />
    );
  }

  if (isUnverifiedAdminEmail) {
    return (
      <PublicLayout>
        <div className="max-w-lg mx-auto my-14 px-4">
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#C9A45C] dark:border-[#C9A45C]/60 shadow-md p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] text-[#702B32] dark:text-[#F08A98] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Verify Your Admin Email
            </h1>
            <p className="text-sm text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
              Administrator access for <strong className="dark:text-[#F4EFE6]">{user.email}</strong> requires a verified email
              address in Firebase Authentication before Firestore admin privileges are granted.
            </p>
            {verifyError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-2.5 text-sm text-red-800 dark:text-red-200">
                {verifyError}
              </div>
            )}
            {verifyFeedback && (
              <div className="rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/60 px-4 py-2.5 text-sm text-[#252525] dark:text-[#F4EFE6]">
                {verifyFeedback}
              </div>
            )}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  setVerifyError('');
                  setVerifyFeedback('');
                  try {
                    await resendVerificationEmail();
                    setVerifyFeedback(
                      'Verification email sent. Open the link in your inbox, then click Refresh Status.',
                    );
                  } catch (err) {
                    setVerifyError(
                      err instanceof Error ? err.message : 'Unable to send verification email.',
                    );
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer disabled:opacity-60"
              >
                <MailCheck className="w-4 h-4" />
                <span>Resend Verification Email</span>
              </button>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  setVerifyError('');
                  setVerifyFeedback('');
                  try {
                    const updated = await refreshUser();
                    if (!updated?.emailVerified) {
                      setVerifyFeedback(
                        'Still unverified. Please click the verification link in your inbox first.',
                      );
                    }
                  } catch (err) {
                    setVerifyError(
                      err instanceof Error ? err.message : 'Failed to refresh verification status.',
                    );
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Status</span>
              </button>
            </div>
            <div className="pt-1">
              <Link
                to="/dashboard"
                className="text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline"
              >
                Back to Student Dashboard
              </Link>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthorizedAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AdminShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {adminError && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          {adminError}
        </div>
      )}

      {overviewLoading && activeTab === 'overview' ? (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
          Loading administrator console...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <AdminOverviewSection
              metrics={metrics}
              recentSubmissions={recentSubmissions}
              lastRefreshedIso={lastRefreshedIso}
              refreshing={refreshing}
              onManualRefresh={handleManualRefresh}
              onSaveSummaryPdf={handleSaveSummaryPdf}
              pdfBusy={summaryPdfBusy}
              onSelectTab={setActiveTab}
              onViewStudentProfile={openStudentProfileById}
            />
          )}

          {activeTab === 'analytics' && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                  Loading analytics charts...
                </div>
              }
            >
              <AdminAnalyticsPanel
                students={students}
                attempts={attemptsWindow}
                publishedTests={publishedTests}
                totalAttemptsServer={metrics.totalTestAttempts ?? attemptsWindow.length}
                windowSize={attemptsWindowSize}
                hasOlderAttemptsHint={hasOlderAttemptsHint}
                loading={analyticsLoading}
                onExpandWindow={() => loadAttemptsAnalytics(500, true)}
                onSaveSummaryPdf={handleSaveSummaryPdf}
                pdfBusy={summaryPdfBusy}
              />
            </Suspense>
          )}

          {activeTab === 'top_scorers' && (
            <AdminHighestScorersPanel
              attempts={attemptsWindow}
              students={students}
              totalAttemptsServer={metrics.totalTestAttempts ?? attemptsWindow.length}
              windowSize={attemptsWindowSize}
              loading={analyticsLoading}
              onViewStudentProfile={openStudentProfileById}
            />
          )}

          {activeTab === 'test_analytics' && (
            <AdminTestAnalyticsPanel
              publishedTests={publishedTests}
              attempts={attemptsWindow}
              totalAttemptsServer={metrics.totalTestAttempts ?? attemptsWindow.length}
              loading={analyticsLoading}
              onViewStudentProfile={openStudentProfileById}
            />
          )}

          {activeTab === 'mock_tests' && (
            <AdminTestsManager
              kind="mock"
              tests={tests}
              allTestsLoaded={!testsHasMore}
              categories={categories}
              onRefresh={async () => {
                invalidateAdminAnalyticsCaches();
                await loadTestsAndCategories(true);
                await loadOverview(true);
              }}
              onJumpToMcqUpload={(testId) => {
                setSelectedTestForUpload(testId);
                setActiveTab('mcq_upload');
              }}
            />
          )}

          {activeTab === 'past_papers' && (
            <AdminTestsManager
              kind="past_paper"
              tests={tests}
              allTestsLoaded={!testsHasMore}
              categories={categories}
              onRefresh={async () => {
                invalidateAdminAnalyticsCaches();
                await loadTestsAndCategories(true);
                await loadOverview(true);
              }}
              onJumpToMcqUpload={(testId) => {
                setSelectedTestForUpload(testId);
                setActiveTab('mcq_upload');
              }}
            />
          )}

          {activeTab === 'expected_papers' && (
            <AdminTestsManager
              kind="expected_paper"
              tests={tests}
              allTestsLoaded={!testsHasMore}
              categories={categories}
              onRefresh={async () => {
                invalidateAdminAnalyticsCaches();
                await loadTestsAndCategories(true);
                await loadOverview(true);
              }}
              onJumpToMcqUpload={(testId) => {
                setSelectedTestForUpload(testId);
                setActiveTab('mcq_upload');
              }}
            />
          )}

          {activeTab === 'mcq_upload' && (
            <McqUploadPanel
              tests={tests}
              allTestsLoaded={!testsHasMore}
              categories={categories}
              initialTestId={selectedTestForUpload}
              onImported={async () => {
                invalidateAdminAnalyticsCaches();
                await loadTestsAndCategories(true);
                await loadOverview(true);
              }}
            />
          )}

          {activeTab === 'notes' && <AdminNotesManager />}

          {activeTab === 'students' && (
            <AdminStudentsManager
              students={students}
              totalStudentsServer={metrics.totalStudents ?? undefined}
              hasMoreServerStudents={studentsHasMore}
              studentsPaginationIncomplete={studentsPaginationIncomplete}
              loadingMoreServerStudents={loadingMoreStudents}
              onLoadMoreServerStudents={studentsCursor ? handleLoadMoreStudents : undefined}
              attemptsForScoreSort={attemptsWindow}
              attemptsWindowSize={attemptsWindowSize}
              hasOlderAttemptsHint={hasOlderAttemptsHint}
              onRequestScoreSortData={() => loadAttemptsAnalytics(attemptsWindowSize, false)}
              onViewStudentProfile={(student) =>
                setProfileTarget({ student, studentId: student.id })
              }
              onRefresh={async () => {
                await loadStudentsCatalog(true);
                await loadOverview(true);
              }}
            />
          )}

          {activeTab === 'announcements' && (
            <AdminAnnouncementsManager
              announcements={announcements}
              onRefresh={async () => {
                await Promise.all([loadAnnouncements(true), refreshSiteData(false)]);
                await loadOverview(true);
              }}
            />
          )}

          {activeTab === 'homepage' && <AdminSiteSettingsManager mode="homepage" />}

          {activeTab === 'celebrations' && <AdminCelebrationsManager />}

          {activeTab === 'settings' && <AdminSiteSettingsManager mode="settings" />}
        </>
      )}

      <AdminStudentProfileModal
        target={profileTarget}
        onClose={() => setProfileTarget(null)}
      />
    </AdminShell>
  );
}
