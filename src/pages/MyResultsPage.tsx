import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  MinusCircle,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { fetchStudentResultsPage } from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import { computeResultsOverview } from '../utils/mobileStats';
import { getTestKindLabel } from '../shared/testRules';
import type { PublicTestAttemptSummary } from '../shared/types';
import { UnauthenticatedGuardCard } from '../components/CampusImage';
import { CurvedHeroBanner } from '../components/CurvedHeroBanner';
import { PublicLayout } from '../components/PublicLayout';

export function MyResultsPage() {
  const { user, authReady } = useApp();
  const [results, setResults] = useState<PublicTestAttemptSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [paginationIncomplete, setPaginationIncomplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    setPaginationIncomplete(false);
    fetchStudentResultsPage(user.id, 25)
      .then((res) => {
        if (!active) return;
        setResults(res.items);
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
        setPaginationIncomplete(Boolean(res.paginationIncomplete || (res.hasMore && !res.nextCursor)));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load results.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleLoadMore = async () => {
    if (!user || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchStudentResultsPage(user.id, 25, nextCursor);
      setResults((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
      setPaginationIncomplete(Boolean(res.paginationIncomplete || (res.hasMore && !res.nextCursor)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load more results.');
    } finally {
      setLoadingMore(false);
    }
  };

  const sortedResults = useMemo(
    () =>
      [...results].sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
      ),
    [results],
  );

  const overview = useMemo(() => computeResultsOverview(sortedResults), [sortedResults]);

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 space-y-5">
        {/* Curved Maroon Hero Banner */}
        <CurvedHeroBanner
          titleLeading="My"
          titleHighlight="Results"
          subtitle="Track your progress and performance."
          icon={<BarChart3 className="w-5 h-5" />}
          showCampusImage={false}
          showGoldUnderline
        />

        {!authReady ? (
          <div
            aria-busy="true"
            aria-label="Loading results"
            className="space-y-4 animate-pulse"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]" />
              <div className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]" />
              <div className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]" />
              <div className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]" />
            </div>
            <div className="h-32 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]" />
          </div>
        ) : !user ? (
          <UnauthenticatedGuardCard />
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 p-4 text-sm text-red-800 dark:text-red-200"
              >
                {error}
              </div>
            )}

            {/* Performance Summary Cards */}
            <section aria-labelledby="perf-summary-heading" className="space-y-3">
              <h2 id="perf-summary-heading" className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                Performance Summary
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-full bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE] flex items-center justify-center">
                      <ClipboardCheck className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#252525]/55 dark:text-[#B8B2A6]">Completed</span>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                    {loading ? '—' : overview.attemptedCount}
                  </p>
                  <p className="text-xs font-semibold text-[#252525]/75 dark:text-[#B8B2A6]">Tests Attempted</p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-full bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">Mean</span>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[#1F5E3B] dark:text-[#5FD09A] tabular-nums">
                    {loading ? '—' : `${overview.averagePercentage}%`}
                  </p>
                  <p className="text-xs font-semibold text-[#252525]/75 dark:text-[#B8B2A6]">Average Score</p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-full bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#B47800] dark:text-[#F8CC58] flex items-center justify-center">
                      <Trophy className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#B47800] dark:text-[#F8CC58]">Peak</span>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[#702B32] dark:text-[#F08A98] tabular-nums">
                    {loading ? '—' : `${overview.bestPercentage}%`}
                  </p>
                  <p className="text-xs font-semibold text-[#252525]/75 dark:text-[#B8B2A6]">Best Score</p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-full bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE] flex items-center justify-center">
                      <Target className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#252525]/55 dark:text-[#B8B2A6]">Aggregate</span>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                    {loading
                      ? '—'
                      : `${overview.totalObtainedMarks}/${overview.totalPossibleMarks}`}
                  </p>
                  <p className="text-xs font-semibold text-[#252525]/75 dark:text-[#B8B2A6]">Total Marks</p>
                </div>
              </div>
            </section>

            {/* Performance Details Breakdown */}
            <section aria-labelledby="perf-details-heading" className="space-y-3">
              <h2 id="perf-details-heading" className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                Performance Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">
                      <CheckCircle2 className="w-4 h-4" />
                      Correct Answers
                    </span>
                    <span className="font-mono text-sm font-bold text-[#1F5E3B] dark:text-[#5FD09A] tabular-nums">
                      {overview.totalCorrect}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E5F1E9] dark:bg-[#087443]/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1F5E3B] dark:bg-[#5FD09A] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, overview.correctRate))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                    {overview.correctRate}% of all questions (+1 mark each)
                  </p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C81E2B] dark:text-red-400">
                      <XCircle className="w-4 h-4" />
                      Incorrect Answers
                    </span>
                    <span className="font-mono text-sm font-bold text-[#C81E2B] dark:text-red-400 tabular-nums">
                      {overview.totalIncorrect}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FCEEEE] dark:bg-red-950/50 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C81E2B] dark:bg-red-500 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, overview.incorrectRate))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                    {overview.incorrectRate}% of all questions (0 marks deducted)
                  </p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C5B00] dark:text-[#F8CC58]">
                      <MinusCircle className="w-4 h-4" />
                      Skipped Questions
                    </span>
                    <span className="font-mono text-sm font-bold text-[#8C5B00] dark:text-[#F8CC58] tabular-nums">
                      {overview.totalSkipped}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FDF1D6] dark:bg-[#F5B51F]/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E0A526] dark:bg-[#F5B51F] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, overview.skippedRate))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                    {overview.skippedRate}% unattempted (0 marks)
                  </p>
                </div>

                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#702B32] dark:text-[#F08A98]">
                      <Award className="w-4 h-4" />
                      Overall Percentage
                    </span>
                    <span className="font-mono text-sm font-bold text-[#702B32] dark:text-[#F08A98] tabular-nums">
                      {overview.overallPercentage}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#702B32] dark:bg-[#F08A98] transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, overview.overallPercentage))}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                    Total marks ratio across {overview.attemptedCount} attempt
                    {overview.attemptedCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            </section>

            {/* Recent Test History */}
            <section aria-labelledby="recent-history-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2
                  id="recent-history-heading"
                  className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
                >
                  Recent Test History
                </h2>
                <span className="text-xs font-medium text-[#252525]/60 dark:text-[#B8B2A6] tabular-nums">
                  {results.length} record{results.length === 1 ? '' : 's'}
                </span>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] animate-pulse"
                    />
                  ))}
                </div>
              ) : sortedResults.length === 0 ? (
                <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 sm:p-10 text-center space-y-4 shadow-xs">
                  <div className="w-12 h-12 rounded-2xl bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#7B1E2B] dark:text-[#F5A3AE] flex items-center justify-center mx-auto">
                    <Award className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                      No test attempts yet
                    </h3>
                    <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] max-w-md mx-auto">
                      Start your first mock test to see your performance here.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <Link
                      to="/mock-tests"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-sm font-semibold hover:bg-[#5E1520]"
                    >
                      <span>Start Mock Test</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/past-papers"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-[#087443] dark:text-[#5FD09A] text-sm font-semibold hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                    >
                      <span>Browse Past Papers</span>
                    </Link>
                    <Link
                      to="/expected-papers"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-[#8C5B00] dark:text-[#F8CC58] text-sm font-semibold hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                    >
                      <span>Expected Papers</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedResults.map((r) => {
                    const passed = r.percentage >= 50;
                    return (
                      <article
                        key={r.id}
                        className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50 transition-colors"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">
                              {getTestKindLabel(r.testKind)}
                            </span>
                            <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                              <Calendar className="w-3.5 h-3.5" />
                              {new Date(r.submittedAt).toLocaleDateString()}
                            </span>
                            <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                              ·
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                passed ? 'text-[#1F5E3B] dark:text-[#5FD09A]' : 'text-[#702B32] dark:text-[#F08A98]'
                              }`}
                            >
                              {passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Target className="w-3.5 h-3.5" />
                              )}
                              {passed ? 'Passed' : 'Needs Practice'}
                            </span>
                          </div>

                          <h3 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                            {r.testTitle}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums">
                            <span>
                              Obtained: <strong className="text-[#702B32] dark:text-[#F08A98]">{r.obtainedMarks}</strong>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Total: <strong>{r.totalQuestions}</strong>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Percentage: <strong className="text-[#1F5E3B] dark:text-[#5FD09A]">{r.percentage}%</strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F0EAE0] dark:border-[#2E3036]">
                          <div className="text-left sm:text-right font-mono tabular-nums">
                            <p className="text-lg font-bold text-[#702B32] dark:text-[#F08A98]">
                              {r.obtainedMarks}/{r.totalQuestions}
                            </p>
                            <p className="text-xs font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">{r.percentage}%</p>
                          </div>

                          <Link
                            to={`/results/${r.id}`}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] transition-colors whitespace-nowrap"
                          >
                            <span>View Details</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}

                  {hasMore && nextCursor && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] text-sm font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer disabled:opacity-60"
                      >
                        {loadingMore ? 'Loading...' : 'Load More Results'}
                      </button>
                    </div>
                  )}

                  {hasMore && paginationIncomplete && (
                    <div
                      role="status"
                      className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 text-center"
                    >
                      Showing the first {results.length} loaded results while using the REST fallback connection. Refresh or reconnect to load older attempts.
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
