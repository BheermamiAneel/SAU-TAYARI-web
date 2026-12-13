import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ClipboardList, Clock, FileCheck2 } from 'lucide-react';
import { fetchTestSummary } from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import { getTestKindLabel } from '../shared/testRules';
import type { PublicTestSummary, TestKind } from '../shared/types';
import { PublicLayout } from '../components/PublicLayout';

export function TestInstructionsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const kindParam = searchParams.get('kind');
  const kindHint: TestKind | undefined =
    kindParam === 'past_paper'
      ? 'past_paper'
      : kindParam === 'expected_paper'
        ? 'expected_paper'
        : kindParam === 'mock'
          ? 'mock'
          : undefined;

  const { user, authReady } = useApp();
  const navigate = useNavigate();

  const [test, setTest] = useState<PublicTestSummary | null>(null);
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
    fetchTestSummary(id, kindHint)
      .then((summary) => {
        if (!active) return;
        if (!summary) {
          setError('Test not found or not currently published.');
        } else {
          setTest(summary);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Test not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, id, kindHint]);

  const handleStartTest = () => {
    if (!id || !test) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.status !== 'active') {
      setError('Your student account is suspended. Please contact the administrator.');
      return;
    }
    navigate(`/test/${id}/live?kind=${test.kind}`);
  };

  const resolvedKind = test?.kind || kindHint;
  const backPath =
    resolvedKind === 'past_paper'
      ? '/past-papers'
      : resolvedKind === 'expected_paper'
        ? '/expected-papers'
        : '/mock-tests';

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {loading ? (
          <div
            aria-busy="true"
            aria-label="Loading test instructions"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-6 sm:p-8 space-y-5 animate-pulse"
          >
            <div className="h-7 w-2/3 mx-auto rounded-lg bg-[#EFE6D8] dark:bg-[#262830]" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="h-20 rounded-xl bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-20 rounded-xl bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-20 rounded-xl bg-[#F5EFE4] dark:bg-[#20222A]" />
            </div>
            <div className="h-32 rounded-xl bg-[#F5EFE4] dark:bg-[#20222A]" />
          </div>
        ) : !test ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center space-y-4">
            <p className="text-base font-semibold text-[#702B32] dark:text-[#F08A98]">
              {error || 'Test not found.'}
            </p>
            <Link
              to={backPath}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Tests</span>
            </Link>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-sm p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2 border-b border-[#E7E0D4] dark:border-[#2E3036] pb-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] text-[#702B32] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
                <ClipboardList className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#38633D] dark:text-[#5FD09A]">
                {getTestKindLabel(test.kind)} · {test.category}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                {test.title}
              </h1>
              <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">Test Instructions</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-4">
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Total MCQs</p>
                <p className="font-mono font-bold text-xl text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1">
                  {test.totalMcqs}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-4">
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Test Duration</p>
                <p className="font-mono font-bold text-xl text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1 inline-flex items-center justify-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#38633D] dark:text-[#5FD09A]" />
                  {test.durationMinutes} Min
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-4">
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Marking Scheme</p>
                <p className="font-mono font-bold text-base text-[#1F5E3B] dark:text-[#5FD09A] tabular-nums mt-1">
                  +1 / 0 / 0
                </p>
                <p className="text-[11px] font-medium text-[#252525]/65 dark:text-[#B8B2A6] mt-0.5">
                  No Negative Marking
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#252525]/85 dark:text-[#E7E1D7]/90">
              <h2 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#38633D] dark:text-[#5FD09A]" />
                <span>Important Instructions</span>
              </h2>
              <ul className="space-y-2 list-disc pl-5">
                <li>Read all questions carefully before selecting an answer.</li>
                <li>Each question has four options (A, B, C, and D). One question is shown at a time.</li>
                <li>
                  Marking rule: <strong>+1 mark</strong> for each correct answer,{' '}
                  <strong>0 marks</strong> for each incorrect answer (no negative marking), and{' '}
                  <strong>0 marks</strong> for unattempted/skipped questions.
                </li>
                <li>
                  You can navigate freely between questions using Previous, Next, or the Question
                  Palette, and clear any selected option. Your selections remain saved on this device until
                  final submission.
                </li>
                <li>
                  The test submits automatically when the countdown timer reaches zero.
                </li>
              </ul>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            {!user && (
              <div className="rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/45 p-4 text-sm text-[#252525] dark:text-[#F4EFE6]">
                Please log in or register to start this test and save your official score report.
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <Link
                to={backPath}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Link>
              <button
                type="button"
                onClick={handleStartTest}
                disabled={test.totalMcqs === 0}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>{user ? 'Start Test' : 'Login to Start Test'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
