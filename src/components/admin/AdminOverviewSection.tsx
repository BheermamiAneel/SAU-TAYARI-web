import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  ClipboardCheck,
  FileText,
  FileUp,
  HelpCircle,
  LayoutTemplate,
  Megaphone,
  PlusCircle,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { fetchRecentSubmissionsPage } from '../../lib/adminAnalyticsService';
import type {
  AdminDashboardOverviewMetrics,
  NormalizedAdminAttempt,
} from '../../shared/adminAnalytics';
import type { AdminTabKey } from '../AdminShell';

interface AdminOverviewSectionProps {
  metrics: AdminDashboardOverviewMetrics;
  recentSubmissions: NormalizedAdminAttempt[];
  lastRefreshedIso: string;
  refreshing: boolean;
  onManualRefresh: () => Promise<void>;
  onSaveSummaryPdf: () => Promise<void>;
  pdfBusy: boolean;
  onSelectTab: (tab: AdminTabKey) => void;
  onViewStudentProfile: (studentId: string) => void;
}

export function AdminOverviewSection({
  metrics,
  recentSubmissions,
  lastRefreshedIso,
  refreshing,
  onManualRefresh,
  onSaveSummaryPdf,
  pdfBusy,
  onSelectTab,
  onViewStudentProfile,
}: AdminOverviewSectionProps) {
  const [viewAllOpen, setViewAllOpen] = useState(false);
  const [allRows, setAllRows] = useState<NormalizedAdminAttempt[]>([]);
  const [allCursor, setAllCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [allRestCursor, setAllRestCursor] = useState<string | null>(null);
  const [allHasMore, setAllHasMore] = useState(false);
  const [allPaginationIncomplete, setAllPaginationIncomplete] = useState(false);
  const [allLoading, setAllLoading] = useState(false);
  const [allError, setAllError] = useState('');

  const openViewAllSubmissions = async () => {
    setViewAllOpen(true);
    setAllLoading(true);
    setAllError('');
    try {
      const page = await fetchRecentSubmissionsPage(25);
      setAllRows(page.items);
      setAllCursor(page.nextCursor);
      setAllRestCursor(page.nextRestCursor ?? null);
      setAllHasMore(page.hasMore);
      setAllPaginationIncomplete(
        Boolean(page.paginationIncomplete || (page.hasMore && !page.nextCursor && !page.nextRestCursor)),
      );
    } catch (err) {
      setAllError(
        err instanceof Error ? err.message : 'Unable to load recent test submissions.',
      );
    } finally {
      setAllLoading(false);
    }
  };

  const loadMoreSubmissions = async () => {
    if ((!allCursor && !allRestCursor) || allLoading) return;
    setAllLoading(true);
    setAllError('');
    try {
      const next = await fetchRecentSubmissionsPage(25, allCursor, allRestCursor);
      setAllRows((prev) => {
        const seen = new Set(prev.map((row) => row.id));
        const merged = [...prev];
        for (const item of next.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setAllCursor(next.nextCursor);
      setAllRestCursor(next.nextRestCursor ?? null);
      setAllHasMore(next.hasMore);
      setAllPaginationIncomplete(
        Boolean(next.paginationIncomplete || (next.hasMore && !next.nextCursor && !next.nextRestCursor)),
      );
    } catch (err) {
      setAllError(err instanceof Error ? err.message : 'Unable to load more submissions.');
    } finally {
      setAllLoading(false);
    }
  };

  const formatMetricValue = (value: number | null) =>
    value === null ? 'Unavailable' : value.toLocaleString();

  const averageValueDisplay =
    metrics.overallAverageScore === null
      ? 'Unavailable'
      : metrics.totalTestAttempts === 0 || metrics.overallAverageSource === 'none'
        ? '—'
        : `${metrics.overallAverageScore}%`;

  const averageSublabel =
    metrics.overallAverageSource === 'server'
      ? 'Platform-wide (+1 / 0 scale)'
      : metrics.overallAverageSource === 'all_attempts'
        ? 'All attempts (+1 / 0 scale)'
        : metrics.overallAverageSource === 'unavailable'
          ? 'Unavailable (incomplete data)'
          : 'No submissions yet';

  const statCards = [
    {
      label: 'Total Students',
      value: formatMetricValue(metrics.totalStudents),
      sublabel: 'Registered accounts',
      icon: Users,
      tint: 'bg-[#0F766E]/10 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-emerald-300',
    },
    {
      label: 'Active Students',
      value: formatMetricValue(metrics.activeStudents),
      sublabel: 'Eligible to attempt tests',
      icon: UserCheck,
      tint: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'New Registrations Today',
      value: formatMetricValue(metrics.newRegistrationsToday),
      sublabel: 'Joined since 12:00 AM',
      icon: UserPlus,
      tint: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
    },
    {
      label: 'Total Published Tests',
      value: formatMetricValue(metrics.totalPublishedTests),
      sublabel: 'Live Mock, Past & Expected',
      icon: ClipboardCheck,
      tint: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300',
    },
    {
      label: 'Total Test Attempts',
      value: formatMetricValue(metrics.totalTestAttempts),
      sublabel: 'Completed student submissions',
      icon: Activity,
      tint: 'bg-[#F7F1E7] dark:bg-[#202228] text-[#702B32] dark:text-[#F08A98]',
    },
    {
      label: 'Overall Average Score',
      value: averageValueDisplay,
      sublabel: averageSublabel,
      icon: Award,
      tint: 'bg-[#ECFDF5] dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-emerald-300',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Control Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 sm:p-5">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
            Administrative Overview
          </h2>
          <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
            Spark-optimized summary · Last updated{' '}
            {lastRefreshedIso
              ? new Date(lastRefreshedIso).toLocaleTimeString('en-PK', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'just now'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void onManualRefresh()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:border-[#0F766E] dark:hover:border-emerald-400 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Dashboard'}</span>
          </button>

          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void onSaveSummaryPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{pdfBusy ? 'Generating PDF...' : 'Save Summary PDF'}</span>
          </button>
        </div>
      </div>

      {(metrics.isPartial || metrics.averageWarning) && (
        <div
          role="status"
          className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 px-4 py-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
          <div className="space-y-1">
            {metrics.failedMetrics.length > 0 && (
              <p className="font-semibold">
                Partial data notice: {metrics.failedMetrics.join(', ')} could not be verified and{' '}
                {metrics.failedMetrics.length === 1 ? 'is' : 'are'} shown as Unavailable rather than
                0. Click Refresh Dashboard to retry.
              </p>
            )}
            {metrics.averageWarning && (
              <p className="text-xs opacity-90">{metrics.averageWarning}</p>
            )}
          </div>
        </div>
      )}

      {/* 6 Primary Statistic Cards */}
      <section
        aria-label="Platform Statistics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 flex items-center gap-4 shadow-xs"
            >
              <span
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.tint}`}
              >
                <Icon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] font-medium truncate">
                  {card.label}
                </p>
                <p className="font-mono text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-0.5">
                  {card.value}
                </p>
                <p className="text-[11px] text-[#252525]/55 dark:text-[#8E897E] truncate mt-0.5">
                  {card.sublabel}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Secondary Catalog Breakdown Bar */}
      <section
        aria-label="Catalog Inventory"
        className="grid grid-cols-2 sm:grid-cols-5 gap-3"
      >
        {[
          { label: 'Mock Tests (All)', value: metrics.totalMockTests, icon: ClipboardCheck },
          { label: 'Past Papers (All)', value: metrics.totalPastPapers, icon: BookOpen },
          { label: 'Expected Papers (All)', value: metrics.totalExpectedPapers, icon: Sparkles },
          { label: 'Total MCQs', value: metrics.totalMcqs, icon: HelpCircle },
          { label: 'Published Notices', value: metrics.publishedAnnouncements, icon: Megaphone },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white dark:bg-[#18191E] rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] px-4 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6] truncate">
                  {item.label}
                </p>
                <p className="font-mono text-base font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                  {formatMetricValue(item.value)}
                </p>
              </div>
              <Icon className="w-4 h-4 text-[#0F766E]/75 dark:text-emerald-300/75 shrink-0" />
            </div>
          );
        })}
      </section>

      {/* Recent Student Activity (Latest 10 Submissions) */}
      <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[#2E3036] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              Recent Student Activity
            </h2>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Latest 10 test submissions across Mock Tests, Past Papers &amp; Expected Papers
            </p>
          </div>
          <button
            type="button"
            onClick={() => void openViewAllSubmissions()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0F766E]/35 dark:border-emerald-400/35 text-xs font-semibold text-[#0F766E] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-[#0F766E]/20 cursor-pointer self-start sm:self-auto"
          >
            <span>View All Submissions</span>
          </button>
        </div>

        {recentSubmissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#252525]/65 dark:text-[#B8B2A6]">
            No student test submissions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] text-[11px] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Test Title</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3 text-right">Percentage</th>
                  <th className="px-4 py-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
                {recentSubmissions.map((att) => (
                  <tr key={att.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/60">
                    <td className="px-4 py-3 font-medium text-[#252525] dark:text-[#F4EFE6]">
                      <button
                        type="button"
                        onClick={() => onViewStudentProfile(att.studentId)}
                        className="text-left hover:text-[#0F766E] dark:hover:text-emerald-300 hover:underline cursor-pointer"
                      >
                        {att.studentName}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#252525]/70 dark:text-[#B8B2A6] text-xs">
                      {att.studentEmail || '—'}
                    </td>
                    <td className="px-4 py-3 text-[#252525] dark:text-[#E7E1D7]">
                      {att.testTitle}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                      {att.obtainedMarks}/{att.totalQuestions}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                      {att.percentage}%
                    </td>
                    <td className="px-4 py-3 text-xs text-[#252525]/70 dark:text-[#B8B2A6] whitespace-nowrap tabular-nums">
                      {att.submittedAt
                        ? new Date(att.submittedAt).toLocaleString('en-PK', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onSelectTab('mock_tests')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <PlusCircle className="w-6 h-6 text-[#0F766E] dark:text-emerald-300" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Create Test
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Add or edit mock tests &amp; drafts
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('analytics')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <Activity className="w-6 h-6 text-[#0F766E] dark:text-emerald-300" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Analytics &amp; Trends
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Registrations, test attempts &amp; subject insights
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('mcq_upload')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <FileUp className="w-6 h-6 text-[#702B32] dark:text-[#F08A98]" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Upload MCQs
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Paste plain text MCQs &amp; validate
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('notes')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <BookOpen className="w-6 h-6 text-[#38633D] dark:text-[#5FD09A]" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Study Notes
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Manage PDF notes &amp; Google Drive links
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('announcements')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <Megaphone className="w-6 h-6 text-[#38633D] dark:text-[#5FD09A]" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Add Announcement
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Publish verified SAU admission news
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('homepage')}
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 text-left hover:border-[#0F766E] dark:hover:border-emerald-400 transition-colors space-y-2 cursor-pointer"
          >
            <LayoutTemplate className="w-6 h-6 text-[#702B32] dark:text-[#F08A98]" />
            <p className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Manage Content
            </p>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Update campus photo &amp; SAU links
            </p>
          </button>
        </div>
      </section>

      {/* View All Recent Submissions Modal */}
      {viewAllOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="all-submissions-modal-title"
          className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-5xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] flex items-center justify-between gap-3">
              <div>
                <h3
                  id="all-submissions-modal-title"
                  className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
                >
                  All Recent Test Submissions ({allRows.length} loaded)
                </h3>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                  Paginated 25 records per batch to conserve Firebase Spark reads
                </p>
              </div>
              <button
                type="button"
                aria-label="Close all submissions"
                onClick={() => setViewAllOpen(false)}
                className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {allError && (
                <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-xs text-red-800 dark:text-red-200">
                  {allError}
                </div>
              )}

              {allLoading && allRows.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                  Loading submissions...
                </div>
              ) : allRows.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                  No test submissions found.
                </div>
              ) : (
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] text-[11px] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
                      <tr>
                        <th className="px-4 py-2.5">Student</th>
                        <th className="px-4 py-2.5">Email</th>
                        <th className="px-4 py-2.5">Test Title</th>
                        <th className="px-4 py-2.5 text-right">Score</th>
                        <th className="px-4 py-2.5 text-right">Percentage</th>
                        <th className="px-4 py-2.5">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
                      {allRows.map((att) => (
                        <tr key={att.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/60">
                          <td className="px-4 py-2.5 font-medium text-[#252525] dark:text-[#F4EFE6]">
                            <button
                              type="button"
                              onClick={() => {
                                setViewAllOpen(false);
                                onViewStudentProfile(att.studentId);
                              }}
                              className="hover:text-[#0F766E] dark:hover:text-emerald-300 hover:underline cursor-pointer"
                            >
                              {att.studentName}
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                            {att.studentEmail || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-[#252525] dark:text-[#E7E1D7]">
                            {att.testTitle}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {att.obtainedMarks}/{att.totalQuestions}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                            {att.percentage}%
                          </td>
                          <td className="px-4 py-2.5 text-xs text-[#252525]/70 dark:text-[#B8B2A6] whitespace-nowrap tabular-nums">
                            {att.submittedAt
                              ? new Date(att.submittedAt).toLocaleString('en-PK', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {allHasMore && (allCursor || allRestCursor) && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={allLoading}
                    onClick={() => void loadMoreSubmissions()}
                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {allLoading ? 'Loading...' : 'Load Next 25 Submissions'}
                  </button>
                </div>
              )}
              {allHasMore && !allCursor && !allRestCursor && allPaginationIncomplete && (
                <p className="text-center text-xs text-amber-800 dark:text-amber-300 pt-1">
                  Additional submission batches require an active cursor. Refresh the dashboard and try again.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
