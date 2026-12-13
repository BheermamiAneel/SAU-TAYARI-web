import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Atom,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FlaskConical,
  GraduationCap,
  Leaf,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { fetchPublishedTestsPage } from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import { filterTestsCatalog } from '../utils/mobileStats';
import type { PublicTestSummary, TestKind } from '../shared/types';
import { CurvedHeroBanner } from '../components/CurvedHeroBanner';
import { PublicLayout } from '../components/PublicLayout';

function getSubjectStyle(category: string, kind: TestKind) {
  const lower = category.toLowerCase();
  if (lower.includes('chem')) {
    return {
      icon: FlaskConical,
      circleClass: 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0]',
    };
  }
  if (lower.includes('phys') || lower.includes('math')) {
    return {
      icon: Atom,
      circleClass: 'bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#B47800] dark:text-[#F8CC58]',
    };
  }
  if (lower.includes('bio') || lower.includes('agri') || lower.includes('botany')) {
    return {
      icon: Leaf,
      circleClass: 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0]',
    };
  }
  return {
    icon: kind === 'past_paper' ? BookOpen : kind === 'expected_paper' ? Sparkles : ClipboardCheck,
    circleClass:
      kind === 'expected_paper'
        ? 'bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#B47800] dark:text-[#F8CC58]'
        : 'bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE]',
  };
}

export function TestCatalogPage({ kind }: { kind: TestKind }) {
  const { user, authReady, isSeeded } = useApp();
  const [tests, setTests] = useState<PublicTestSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [paginationIncomplete, setPaginationIncomplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');

  useEffect(() => {
    if (!authReady) return;
    if (!isActiveAuthenticatedStudent(user)) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    setPaginationIncomplete(false);
    setSearch('');
    setSelectedCategory('all');
    setSelectedYear('all');

    fetchPublishedTestsPage(kind, 25)
      .then((res) => {
        if (!active) return;
        setTests(res.items);
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
        setPaginationIncomplete(Boolean(res.paginationIncomplete || (res.hasMore && !res.nextCursor)));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load tests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, kind]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchPublishedTestsPage(kind, 25, nextCursor);
      setTests((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
      setPaginationIncomplete(Boolean(res.paginationIncomplete || (res.hasMore && !res.nextCursor)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load more tests.');
    } finally {
      setLoadingMore(false);
    }
  };

  const isPastPaper = kind === 'past_paper';
  const isExpectedPaper = kind === 'expected_paper';

  const categories = useMemo(() => {
    return Array.from(new Set(tests.map((t) => t.category).filter(Boolean)));
  }, [tests]);

  const years = useMemo(() => {
    const unique = Array.from(
      new Set(tests.map((t) => t.year).filter((y): y is number => typeof y === 'number')),
    );
    return unique.sort((a, b) => b - a);
  }, [tests]);

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedCategory !== 'all' ||
    ((isPastPaper || isExpectedPaper) && selectedYear !== 'all');

  const clearAllFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedYear('all');
  };

  const filteredTests = useMemo(
    () =>
      filterTestsCatalog(tests, {
        search,
        category: selectedCategory,
        year: isPastPaper || isExpectedPaper ? selectedYear : 'all',
      }),
    [tests, search, selectedCategory, selectedYear, isPastPaper, isExpectedPaper],
  );

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 space-y-5">
        {/* Reference-matched Curved Hero Banner */}
        <CurvedHeroBanner
          titleLeading={isPastPaper ? 'Past' : isExpectedPaper ? 'Expected' : 'Mock'}
          titleHighlight={isPastPaper || isExpectedPaper ? 'Papers' : 'Tests'}
          subtitle={
            isPastPaper
              ? 'Practice with previous entry test papers.'
              : isExpectedPaper
                ? 'Practice curated expected papers and high-yield SAU questions.'
                : 'Practice more, score higher!'
          }
          icon={
            isExpectedPaper ? (
              <Sparkles className="w-5 h-5" />
            ) : (
              <BookOpen className="w-5 h-5" />
            )
          }
          showCampusImage
          showGoldUnderline
        />

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#252525]/45 dark:text-[#B8B2A6] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={
              isPastPaper
                ? 'Search past papers'
                : isExpectedPaper
                  ? 'Search expected papers'
                  : 'Search mock tests'
            }
            placeholder={
              isPastPaper
                ? 'Search papers by title, year, subject...'
                : isExpectedPaper
                  ? 'Search expected papers by title or category...'
                  : 'Search tests, chapters...'
            }
            className="w-full min-h-[46px] pl-11 pr-4 py-2.5 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] shadow-xs text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:outline-2 focus:outline-[#7B1E2B]"
          />
        </div>

        {/* Filter Bars */}
        <div className="space-y-2.5">
          {(isPastPaper || isExpectedPaper) && years.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by year">
              <button
                type="button"
                onClick={() => setSelectedYear('all')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedYear === 'all'
                    ? 'bg-[#7B1E2B] text-white shadow-xs'
                    : 'bg-[#F5EFE2] dark:bg-[#202228] text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#EDE3CF] dark:hover:bg-[#282B33]'
                }`}
              >
                All Years
              </button>
              {years.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(String(yr))}
                  className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedYear === String(yr)
                      ? 'bg-[#7B1E2B] text-white shadow-xs'
                      : 'bg-[#F5EFE2] dark:bg-[#202228] text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#EDE3CF] dark:hover:bg-[#282B33]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}

          {categories.length > 0 && (
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1"
              role="group"
              aria-label="Filter by subject or category"
            >
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? isPastPaper
                      ? 'bg-[#087443] text-white shadow-xs'
                      : 'bg-[#7B1E2B] text-white shadow-xs'
                    : 'bg-[#F5EFE2] dark:bg-[#202228] text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#EDE3CF] dark:hover:bg-[#282B33]'
                }`}
              >
                {isPastPaper ? 'All Subjects' : isExpectedPaper ? 'All Categories' : 'All Tests'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? isPastPaper
                        ? 'bg-[#087443] text-white shadow-xs'
                        : 'bg-[#7B1E2B] text-white shadow-xs'
                      : 'bg-[#F5EFE2] dark:bg-[#202228] text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#EDE3CF] dark:hover:bg-[#282B33]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                Showing {filteredTests.length} of {tests.length}{' '}
                {isPastPaper ? 'past paper' : isExpectedPaper ? 'expected paper' : 'mock test'}
                {tests.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-xs font-semibold text-[#7B1E2B] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 p-4 text-sm text-red-800 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] animate-pulse"
              />
            ))}
          </div>
        ) : tests.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 sm:p-10 text-center space-y-2.5 shadow-xs">
            <p className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              No{' '}
              {isPastPaper ? 'Past Papers' : isExpectedPaper ? 'Expected Papers' : 'Mock Tests'}{' '}
              Published Yet
            </p>
            <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] max-w-md mx-auto">
              {isSeeded
                ? 'Check back soon as new practice tests become available.'
                : 'New practice tests will appear here automatically as soon as they are published.'}
            </p>
          </div>
        ) : filteredTests.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 text-center space-y-3 shadow-xs">
            <p className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">No Matching Results</p>
            <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
              Try clearing your search or choosing another filter option.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
                setSelectedYear('all');
              }}
              className="px-4 py-2 rounded-xl bg-[#702B32] text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredTests.map((item) => {
              const style = getSubjectStyle(item.category, kind);
              const Icon = style.icon;
              return (
                <article
                  key={item.id}
                  className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 sm:p-5 shadow-xs hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  {isPastPaper ? (
                    <Link
                      to={`/past-papers/${item.id}`}
                      className="flex items-start gap-3.5 flex-1 min-w-0 group"
                    >
                      <div
                        className={`w-13 h-13 rounded-full flex items-center justify-center shrink-0 ${style.circleClass}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h2 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6] group-hover:text-[#702B32] dark:group-hover:text-[#F08A98] transition-colors truncate">
                            {item.title}
                          </h2>
                          <ChevronRight className="w-4 h-4 text-[#252525]/40 dark:text-[#B8B2A6] shrink-0" />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums">
                          {item.year && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#702B32] dark:text-[#F08A98]">
                              <Calendar className="w-3.5 h-3.5" />
                              {item.year}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#1F5E3B] dark:text-[#5FD09A]">{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>Total MCQs: {item.totalMcqs}</span>
                          {item.durationMinutes > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#252525]/60 dark:text-[#B8B2A6]" />
                                Duration: {item.durationMinutes} Minutes
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-0.5 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {item.availability}
                          </span>
                          <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                            ·
                          </span>
                          <span className="text-[#252525]/65 dark:text-[#B8B2A6]">Tap card for paper details</span>
                        </div>
                      </div>
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3.5 flex-1 min-w-0">
                      <div
                        className={`w-13 h-13 rounded-full flex items-center justify-center shrink-0 ${style.circleClass}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                            {item.title}
                          </h2>
                          {isExpectedPaper && (
                            <span className="text-[11px] font-semibold text-[#8C5B00] dark:text-[#F8CC58]">
                              Expected Paper · {item.category}
                            </span>
                          )}
                          {!isExpectedPaper && item.category && (
                            <span className="text-[11px] font-medium text-[#1F5E3B] dark:text-[#5FD09A]">
                              {item.category}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums">
                          {item.year && (
                            <>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#702B32] dark:text-[#F08A98]">
                                <Calendar className="w-3.5 h-3.5" />
                                {item.year}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="w-3.5 h-3.5 text-[#252525]/60 dark:text-[#B8B2A6]" />
                            Total MCQs: {item.totalMcqs}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#252525]/60 dark:text-[#B8B2A6]" />
                            Duration: {item.durationMinutes} Minutes
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                          <span>Passing Marks: 50%</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1F5E3B] dark:text-[#5FD09A]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Published
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="shrink-0">
                    <Link
                      to={`/test/${item.id}/instructions?kind=${item.kind}`}
                      className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-full bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] shadow-xs transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start Test</span>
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
                  {loadingMore ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}

            {hasMore && paginationIncomplete && (
              <div
                role="status"
                className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 text-center"
              >
                Showing the first {tests.length} loaded tests while using the REST fallback connection. Refresh or reconnect to load additional pages.
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
