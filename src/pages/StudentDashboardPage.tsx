import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ClipboardCheck,
  ExternalLink,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import {
  fetchPublishedTestsPage,
  fetchStudentResultsPage,
} from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
  sortAnnouncementsNewestFirst,
} from '../shared/announcements';
import type { PublicTestAttemptSummary } from '../shared/types';
import { CampusImage, UnauthenticatedGuardCard } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';
import { StudentShell } from '../components/StudentShell';
import { WhatsAppInviteCard } from '../components/WhatsAppInviteCard';

export function StudentDashboardPage() {
  const { user, authReady, announcements, siteSettings, unreadAnnouncementsCount } = useApp();
  const [mockCount, setMockCount] = useState(0);
  const [paperCount, setPaperCount] = useState(0);
  const [expectedCount, setExpectedCount] = useState(0);
  const [recentResults, setRecentResults] = useState<PublicTestAttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    Promise.all([
      fetchPublishedTestsPage('mock', 25),
      fetchPublishedTestsPage('past_paper', 25),
      fetchPublishedTestsPage('expected_paper', 25),
      fetchStudentResultsPage(user.id, 10),
    ])
      .then(([mocks, papers, expected, results]) => {
        if (!active) return;
        setMockCount(mocks.items.length);
        setPaperCount(papers.items.length);
        setExpectedCount(expected.items.length);
        setRecentResults(results.items);
      })
      .catch(() => {
        // graceful fallback
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const latestNotice = useMemo(
    () => sortAnnouncementsNewestFirst(announcements)[0] || null,
    [announcements],
  );
  const isLatestCustom = latestNotice ? isCustomAnnouncement(latestNotice) : false;

  if (!authReady) {
    return (
      <PublicLayout>
        <div
          aria-busy="true"
          aria-label="Loading student dashboard"
          className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5 animate-pulse"
        >
          <div className="h-48 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
            <div className="h-28 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
            <div className="h-28 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
            <div className="h-28 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (!user) {
    return (
      <PublicLayout>
        <UnauthenticatedGuardCard />
      </PublicLayout>
    );
  }

  return (
    <StudentShell
      title={`Welcome, ${user.fullName}!`}
      subtitle="Your SAU Entry Test Preparation Starts Here."
    >
      <div className="space-y-6">
        {/* Welcome + Authentic SAU Campus Banner */}
        <section className="relative rounded-2xl overflow-hidden border border-[#E7E0D4] dark:border-[#2E3036] shadow-xs min-h-[190px] sm:min-h-[220px] flex items-end">
          <CampusImage
            alt="Sindh Agriculture University Tandojam Campus"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover object-[center_45%]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1C1C1C]/90 via-[#1C1C1C]/70 to-[#1C1C1C]/30" />
          <div className="relative p-6 sm:p-8 text-white max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C9A45C]">
              Welcome to SAU Tayari!
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Your SAU Entry Test Preparation Starts Here.
            </h2>
            <p className="text-sm text-[#F7F1E7]/90 mt-1.5">
              Practice mock tests, solve past papers, and monitor your scores for Sindh Agriculture
              University, Tandojam.
            </p>
          </div>
        </section>

        {/* WhatsApp Friend Invitation Card */}
        <WhatsAppInviteCard />

        {/* Main Feature Cards */}
        <section aria-label="Student Quick Access" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Link
            to="/mock-tests"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 hover:border-[#38633D] dark:hover:border-[#5FD09A] transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#38633D]/10 dark:bg-[#087443]/25 text-[#38633D] dark:text-[#7CE4B0] flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] tabular-nums">
                {loading ? '...' : `${mockCount} Available`}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
                Available Mock Tests
              </h3>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                Timed SAU pattern practice sets
              </p>
            </div>
          </Link>

          <Link
            to="/past-papers"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 hover:border-[#702B32] dark:hover:border-[#F08A98] transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#702B32]/10 dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE] flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[#702B32] dark:text-[#F08A98] tabular-nums">
                {loading ? '...' : `${paperCount} Papers`}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
                Practice Past Papers
              </h3>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                Year-wise previous papers
              </p>
            </div>
          </Link>

          <Link
            to="/expected-papers"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 hover:border-[#C9A45C] dark:hover:border-[#F5B51F] transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#B47800] dark:text-[#F8CC58] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[#B47800] dark:text-[#F8CC58] tabular-nums">
                {loading ? '...' : `${expectedCount} Expected`}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
                Expected Papers
              </h3>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                Curated high-yield question sets
              </p>
            </div>
          </Link>

          <Link
            to="/my-results"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 hover:border-[#38633D] dark:hover:border-[#5FD09A] transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#38633D]/10 dark:bg-[#087443]/25 text-[#38633D] dark:text-[#7CE4B0] flex items-center justify-center">
                <Award className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] tabular-nums">
                {loading ? '...' : `${recentResults.length} Completed`}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
                My Test Results
              </h3>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                View scores & download PDFs
              </p>
            </div>
          </Link>

          <Link
            to="/announcements"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 hover:border-[#702B32] dark:hover:border-[#F08A98] transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#702B32]/10 dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE] flex items-center justify-center">
                <Megaphone className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[#702B32] dark:text-[#F08A98] tabular-nums">
                {unreadAnnouncementsCount > 0
                  ? `${unreadAnnouncementsCount} Unread`
                  : `${announcements.length} Notices`}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
                Latest Announcements
              </h3>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                Updates & SAU admission dates
              </p>
            </div>
          </Link>
        </section>

        {/* Latest Announcement Banner */}
        <section className="bg-[#F7F1E7] dark:bg-[#1E2026] rounded-2xl border border-[#C9A45C]/50 dark:border-[#C9A45C]/35 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#702B32] dark:text-[#F5B51F]">
              <span>Latest Announcement</span>
              {latestNotice && formatAnnouncementDateTime(latestNotice) && (
                <span className="normal-case font-medium text-[#252525]/70 dark:text-[#B8B2A6] tabular-nums">
                  · {formatAnnouncementDateTime(latestNotice)}
                </span>
              )}
            </div>
            {latestNotice ? (
              isLatestCustom ? (
                <p className="text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] whitespace-pre-line line-clamp-4 leading-relaxed">
                  {getAnnouncementDisplayBody(latestNotice)}
                </p>
              ) : (
                <>
                  <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                    {latestNotice.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#252525]/80 dark:text-[#E7E1D7] tabular-nums">
                    {latestNotice.applicationDeadline && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#702B32] dark:text-[#F08A98]" />
                        Last Date: <strong>{latestNotice.applicationDeadline}</strong>
                      </span>
                    )}
                    {latestNotice.entryTestDate && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#38633D] dark:text-[#5FD09A]" />
                        Entry Test: <strong>{latestNotice.entryTestDate}</strong>
                      </span>
                    )}
                  </div>
                </>
              )
            ) : (
              <p className="text-sm text-[#252525] dark:text-[#F4EFE6]">
                Please check Announcements for the latest updates and admission dates.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {latestNotice && (
              <Link
                to={`/announcements/${latestNotice.id}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
              >
                <span>View Announcement</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
            <a
              href={latestNotice?.applyOnlineLink || siteSettings.officialLinks.admissionPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-[#38633D] dark:text-[#5FD09A] text-sm font-semibold hover:bg-[#FAF9F6] dark:hover:bg-[#24262E] transition-colors"
            >
              <span>SAU Official Portal</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </section>

        {/* Recently Attempted Tests */}
        <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              Recently Attempted Tests
            </h3>
            <Link
              to="/my-results"
              className="text-sm font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Loading recent attempts">
              <div className="h-14 rounded-xl bg-[#FAF6EE] dark:bg-[#202228]" />
              <div className="h-14 rounded-xl bg-[#FAF6EE] dark:bg-[#202228]" />
              <div className="h-14 rounded-xl bg-[#FAF6EE] dark:bg-[#202228]" />
            </div>
          ) : recentResults.length === 0 ? (
            <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#121316] border border-[#E7E0D4] dark:border-[#2E3036] p-6 text-center space-y-3">
              <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
                You have not completed any mock tests or past papers yet.
              </p>
              <Link
                to="/mock-tests"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
              >
                <span>Start Your First Mock Test</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
              {recentResults.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#252525] dark:text-[#F4EFE6]">
                      {item.testTitle}
                    </p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums mt-0.5">
                      {item.testCategory} · {new Date(item.submittedAt).toLocaleDateString()} ·{' '}
                      {item.correctCount} correct, {item.incorrectCount} wrong, {item.skippedCount}{' '}
                      skipped
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-[#38633D] dark:text-[#5FD09A]">
                      {item.obtainedMarks}/{item.totalQuestions} ({item.percentage}%)
                    </span>
                    <Link
                      to={`/results/${item.id}`}
                      className="px-3.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] transition-colors"
                    >
                      View Result
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </StudentShell>
  );
}
