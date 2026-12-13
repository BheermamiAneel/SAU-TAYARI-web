import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, Eraser, Send } from 'lucide-react';
import {
  saveLocalTestAnswers,
  startOrResumeLocalTestAttempt,
  submitTestAttemptBatch,
  type ActiveTestDraft,
} from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import type { OptionKey, PublicMCQItem, TestKind } from '../shared/types';
import { BrandLogo } from '../components/BrandLogo';
import { UnauthenticatedGuardCard } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

export function LiveTestPage() {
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
  const fallbackBackPath =
    kindHint === 'past_paper'
      ? '/past-papers'
      : kindHint === 'expected_paper'
        ? '/expected-papers'
        : '/mock-tests';

  const { user, authReady } = useApp();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<ActiveTestDraft | null>(null);
  const [mcqs, setMcqs] = useState<PublicMCQItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, OptionKey | null>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    if (!authReady || !user || !id) return;
    let active = true;
    setLoading(true);
    setError('');
    startOrResumeLocalTestAttempt(user, id, kindHint)
      .then(({ draft: loadedDraft, mcqs: loadedMcqs }) => {
        if (!active) return;
        setDraft(loadedDraft);
        setMcqs(loadedMcqs);
        setAnswers(loadedDraft.answers || {});
        const rem = Math.max(
          0,
          Math.floor((new Date(loadedDraft.expiresAt).getTime() - Date.now()) / 1000),
        );
        setSecondsLeft(rem);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load test.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, id, kindHint]);

  const handleSubmitTest = useCallback(async () => {
    if (!draft || !user || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    setError('');

    try {
      const attempt = await submitTestAttemptBatch(user, {
        ...draft,
        answers: answersRef.current,
      });
      navigate(`/results/${attempt.id}`, { replace: true });
    } catch (err) {
      submittedRef.current = false;
      setSubmitting(false);
      setError(err instanceof Error ? err.message : 'Submission failed. Please retry.');
    }
  }, [draft, user, navigate]);

  // Countdown timer + auto-submit when expired (preserves original expiresAt across refresh)
  useEffect(() => {
    if (!draft) return;
    const checkTimer = () => {
      const rem = Math.max(
        0,
        Math.floor((new Date(draft.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(rem);
      if (rem <= 0 && !submittedRef.current) {
        void handleSubmitTest();
        return true;
      }
      return false;
    };

    if (checkTimer()) return;

    const interval = setInterval(() => {
      if (checkTimer()) {
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [draft, handleSubmitTest]);

  // Local-first answer updates (zero Firestore writes per answer selection)
  const selectOption = (mcqId: string, option: OptionKey | null) => {
    if (!user || !draft || submittedRef.current) return;
    setAnswers((prev) => {
      const next = { ...prev, [mcqId]: option };
      saveLocalTestAnswers(user.id, draft.testId, next);
      return next;
    });
  };

  if (!authReady) {
    return (
      <PublicLayout>
        <div
          aria-busy="true"
          aria-label="Preparing test session"
          className="max-w-5xl mx-auto px-4 py-8 space-y-4 animate-pulse"
        >
          <div className="h-14 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          <div className="h-72 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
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

  if (loading) {
    return (
      <PublicLayout>
        <div
          aria-busy="true"
          aria-label="Loading test questions"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse"
        >
          <div className="lg:col-span-8 h-96 rounded-2xl bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#2E3036]" />
          <div className="lg:col-span-4 h-72 rounded-2xl bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#2E3036]" />
        </div>
      </PublicLayout>
    );
  }

  if (!draft || mcqs.length === 0) {
    return (
      <PublicLayout>
        <div className="max-w-xl mx-auto my-12 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-8 text-center space-y-4">
          <p className="text-base font-semibold text-[#702B32] dark:text-[#F08A98]">
            {error || 'No questions available in this test.'}
          </p>
          <Link
            to={fallbackBackPath}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Tests</span>
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const currentMcq = mcqs[currentIndex];
  const selected = answers[currentMcq.id] || null;
  const answeredCount = mcqs.filter((m) => Boolean(answers[m.id])).length;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isLowTime = secondsLeft <= 60;

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#111214] text-[#252525] dark:text-[#F4EFE6] flex flex-col">
      {/* Live Test Top Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#18191E] border-b border-[#E7E0D4] dark:border-[#2E3036] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo compact />
          <div className="hidden sm:block h-6 w-px bg-[#E7E0D4] dark:bg-[#2E3036]" />
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
              {draft.testTitle}
            </h1>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
              {answeredCount} of {mcqs.length} answered
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggleButton variant="compact" />

          <div
            aria-label="Remaining time"
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono font-bold text-sm sm:text-base tabular-nums ${
              isLowTime
                ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-700 text-red-700 dark:text-red-300'
                : 'bg-[#F7F1E7] dark:bg-[#202228] border-[#C9A45C]/50 dark:border-[#F5B51F]/40 text-[#702B32] dark:text-[#F8CC58]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formattedTime}</span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Submit Test</span>
            <span className="sm:hidden">Submit</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="max-w-6xl mx-auto w-full px-4 pt-4">
          <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {error}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <section className="lg:col-span-8 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-xs p-5 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-[#E7E0D4] dark:border-[#2E3036] pb-4">
            <span className="text-sm font-semibold text-[#38633D] dark:text-[#5FD09A] tabular-nums">
              Question {currentIndex + 1} of {mcqs.length}
            </span>
            {selected && (
              <button
                type="button"
                onClick={() => selectOption(currentMcq.id, null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear Selection</span>
              </button>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-semibold text-[#252525] dark:text-[#F4EFE6] leading-relaxed">
            {currentMcq.question}
          </h2>

          <fieldset className="space-y-3">
            <legend className="sr-only">Answer options</legend>
            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => {
              const isSelected = selected === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectOption(currentMcq.id, key)}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center gap-3.5 cursor-pointer min-h-[52px] ${
                    isSelected
                      ? 'bg-[#F7F1E7] dark:bg-[#2A191D] border-[#702B32] dark:border-[#F08A98] ring-1 ring-[#702B32] dark:ring-[#F08A98]'
                      : 'bg-white dark:bg-[#141519] border-[#E7E0D4] dark:border-[#2E3036] hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50 hover:bg-[#FAF9F6] dark:hover:bg-[#202228]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg font-mono font-bold text-sm flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#702B32] text-white'
                        : 'bg-[#FAF9F6] dark:bg-[#202228] border border-[#D8D0C2] dark:border-[#343740] text-[#252525] dark:text-[#F4EFE6]'
                    }`}
                  >
                    {key}
                  </span>
                  <span className="text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] flex-1">
                    {currentMcq.options[key]}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-[#702B32] dark:text-[#F08A98] shrink-0" />}
                </button>
              );
            })}
          </fieldset>

          <div className="pt-4 border-t border-[#E7E0D4] dark:border-[#2E3036] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] disabled:opacity-45 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {currentIndex < mcqs.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(mcqs.length - 1, i + 1))}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer"
              >
                <span>Finish & Submit</span>
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Question Navigation Palette */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">Question Palette</h2>
            <span className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
              {answeredCount}/{mcqs.length}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {mcqs.map((m, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = Boolean(answers[m.id]);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Jump to question ${idx + 1}`}
                  className={`h-10 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#702B32] text-white ring-2 ring-[#C9A45C]'
                      : isAnswered
                        ? 'bg-[#38633D] text-white'
                        : 'bg-[#FAF9F6] dark:bg-[#202228] border border-[#D8D0C2] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#252525]/75 dark:text-[#B8B2A6] pt-2 border-t border-[#E7E0D4] dark:border-[#2E3036]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#702B32]" />
              Current
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#38633D]" />
              Answered
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#FAF9F6] dark:bg-[#202228] border border-[#D8D0C2] dark:border-[#343740]" />
              Skipped
            </span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Test'}
          </button>
        </aside>
      </main>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 id="submit-confirm-title" className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Submit Test?
            </h2>
            <p className="text-sm text-[#252525]/80 dark:text-[#E7E1D7]/85">
              You have answered <strong>{answeredCount}</strong> out of{' '}
              <strong>{mcqs.length}</strong> questions. Unanswered questions will be marked as
              skipped (0 marks). Once submitted, answers cannot be changed.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
              >
                Continue Test
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitTest()}
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
