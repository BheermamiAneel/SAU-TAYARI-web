import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Play,
} from 'lucide-react';
import { fetchTestSummary } from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import type { PublicTestSummary } from '../shared/types';
import { PublicLayout } from '../components/PublicLayout';

export function PastPaperDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, authReady } = useApp();

  const [paper, setPaper] = useState<PublicTestSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authReady || !id) return;
    if (!isActiveAuthenticatedStudent(user)) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    fetchTestSummary(id, 'past_paper')
      .then((summary) => {
        if (!active) return;
        if (!summary || summary.kind !== 'past_paper') {
          setError('Past paper not found or not currently published.');
        } else {
          setPaper(summary);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load paper details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, id]);

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-4 space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/past-papers')}
            aria-label="Back to Past Papers"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Past Papers</span>
          </button>
        </div>

        {loading ? (
          <div
            aria-busy="true"
            aria-label="Loading past paper details"
            className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 sm:p-8 space-y-5 animate-pulse"
          >
            <div className="h-24 rounded-2xl bg-[#EFE6D8] dark:bg-[#262830]" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="h-20 rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-20 rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-20 rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-20 rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
            </div>
            <div className="h-20 rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
          </div>
        ) : !paper ? (
          <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 text-center space-y-4">
            <BookOpen className="w-10 h-10 text-[#702B32] dark:text-[#F08A98] mx-auto" />
            <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              {error || 'Past Paper Not Found'}
            </h1>
            <Link
              to="/past-papers"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Past Papers</span>
            </Link>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#702B32] via-[#5A2127] to-[#1F5E3B] p-6 text-white space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#F5B82E]">
                <span>Past Paper</span>
                {paper.year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Year {paper.year}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{paper.category}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                {paper.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#F8F4EC]/90">
                Sindh Agriculture University Entry Test Preparation Archive
              </p>
            </div>

            <div className="p-5 sm:p-7 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-3.5 text-center">
                  <Calendar className="w-4 h-4 text-[#702B32] dark:text-[#F08A98] mx-auto mb-1" />
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">Paper Year</p>
                  <p className="font-mono text-lg font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                    {paper.year || 'N/A'}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-3.5 text-center">
                  <ClipboardList className="w-4 h-4 text-[#1F5E3B] dark:text-[#5FD09A] mx-auto mb-1" />
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">Available MCQs</p>
                  <p className="font-mono text-lg font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                    {paper.totalMcqs}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-3.5 text-center">
                  <Clock className="w-4 h-4 text-[#702B32] dark:text-[#F08A98] mx-auto mb-1" />
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">Duration</p>
                  <p className="font-mono text-lg font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                    {paper.durationMinutes} Min
                  </p>
                </div>

                <div className="rounded-2xl bg-[#E5F1E9]/60 dark:bg-[#087443]/25 border border-[#1F5E3B]/20 dark:border-[#5FD09A]/30 p-3.5 text-center">
                  <CheckCircle2 className="w-4 h-4 text-[#1F5E3B] dark:text-[#7CE4B0] mx-auto mb-1" />
                  <p className="text-[11px] text-[#1F5E3B] dark:text-[#7CE4B0]">Status</p>
                  <p className="text-sm font-bold text-[#1F5E3B] dark:text-[#7CE4B0] mt-0.5">
                    {paper.availability}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Paper Information
                </h2>
                <p className="text-sm text-[#252525]/80 dark:text-[#E7E1D7]/90 leading-relaxed">
                  {paper.description ||
                    'Practice previous Sindh Agriculture University entry test questions under timed exam conditions with instant +1 / 0 marking (no negative marking) and full answer explanations.'}
                </p>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] pt-1">
                  Marking Scheme: +1 mark per correct answer, 0 marks per incorrect answer (no
                  negative marking), 0 marks for skipped questions.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <Link
                  to={`/test/${paper.id}/instructions?kind=past_paper`}
                  className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors shadow-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start / Attempt Paper</span>
                </Link>
                <Link
                  to="/past-papers"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>All Past Papers</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
