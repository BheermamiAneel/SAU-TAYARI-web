import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { fetchAttemptById } from '../lib/firestoreService';
import { useApp } from '../context/AppContext';
import { getTestKindLabel } from '../shared/testRules';
import type { OptionKey, TestAttempt } from '../shared/types';
import { downloadAttemptPdf } from '../utils/pdfReport';
import { UnauthenticatedGuardCard } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';
import { WhatsAppResultShareSection } from '../components/WhatsAppResultShareSection';

export function TestResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { user, authReady } = useApp();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<TestAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState('');

  const handleDownloadPdf = async (target: TestAttempt) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadAttemptPdf(target);
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    if (!authReady || !user || !attemptId) return;
    let active = true;
    setLoading(true);
    fetchAttemptById(attemptId)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setError('Result not found.');
        } else {
          setAttempt(res);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load result.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, attemptId]);

  if (!authReady) {
    return (
      <PublicLayout showFooter={false}>
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-6 space-y-4 animate-pulse">
          <div className="h-10 w-36 rounded-xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          <div className="h-64 rounded-3xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
        </div>
      </PublicLayout>
    );
  }

  if (!user) {
    return (
      <PublicLayout showFooter={false}>
        <UnauthenticatedGuardCard />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/my-results')}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Results</span>
          </button>
          {attempt && (
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf(attempt)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-64 rounded-3xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
            <div className="h-40 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          </div>
        ) : !attempt ? (
          <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-10 text-center space-y-4">
            <p className="text-base font-semibold text-[#702B32] dark:text-[#F08A98]">
              {error || 'Result not found.'}
            </p>
            <Link
              to="/my-results"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to My Results</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Summary Card */}
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-sm p-5 sm:p-8 text-center space-y-5">
              <div className="space-y-2">
                <div className="w-13 h-13 rounded-full bg-[#1F5E3B] text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E3B] dark:text-[#5FD09A]">
                  {getTestKindLabel(attempt.testKind)} · {attempt.testCategory}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  {attempt.testTitle}
                </h1>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                  Student: {attempt.studentName} · Attempted{' '}
                  {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString() : ''}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#C9A45C]/50 dark:border-[#F5B51F]/35 py-5 px-4 max-w-md mx-auto">
                <p className="text-xs uppercase tracking-wider font-semibold text-[#702B32] dark:text-[#F08A98]">
                  Obtained Marks
                </p>
                <p className="font-mono text-4xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1">
                  {attempt.obtainedMarks} / {attempt.totalQuestions}
                </p>
                <p className="font-mono text-xl font-bold text-[#1F5E3B] dark:text-[#5FD09A] tabular-nums mt-1">
                  {attempt.percentage}%
                </p>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] mt-1.5">
                  Marking: +1 Correct · 0 Incorrect · 0 Skipped (No Negative Marking)
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-3.5">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Total Questions</p>
                  <p className="font-mono text-xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1">
                    {attempt.totalQuestions}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#E5F1E9]/60 dark:bg-[#087443]/25 border border-[#1F5E3B]/20 dark:border-[#5FD09A]/30 p-3.5">
                  <p className="text-xs text-[#1F5E3B] dark:text-[#7CE4B0] font-medium">Correct (+1)</p>
                  <p className="font-mono text-xl font-bold text-[#1F5E3B] dark:text-[#7CE4B0] tabular-nums mt-1">
                    {attempt.correctCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FCEEEE]/80 dark:bg-red-950/45 border border-[#C81E2B]/20 dark:border-red-800/60 p-3.5">
                  <p className="text-xs text-[#C81E2B] dark:text-red-300 font-medium">Incorrect (0)</p>
                  <p className="font-mono text-xl font-bold text-[#C81E2B] dark:text-red-300 tabular-nums mt-1">
                    {attempt.incorrectCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FDF1D6]/70 dark:bg-[#F5B51F]/20 border border-[#E0A526]/30 dark:border-[#F5B51F]/35 p-3.5">
                  <p className="text-xs text-[#8C5B00] dark:text-[#F8CC58] font-medium">Skipped (0)</p>
                  <p className="font-mono text-xl font-bold text-[#8C5B00] dark:text-[#F8CC58] tabular-nums mt-1">
                    {attempt.skippedCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => void handleDownloadPdf(attempt)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloadingPdf ? 'Preparing PDF...' : 'Download Result PDF'}</span>
                </button>
                <Link
                  to="/my-results"
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>All Results</span>
                </Link>
              </div>
            </section>

            {/* WhatsApp Result Sharing & Friend Invitation */}
            <WhatsAppResultShareSection attempt={attempt} />

            {/* Question-by-Question Answer Review */}
            <section className="space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                Question-by-Question Answer Review
              </h2>

              {attempt.reviewItems.map((item, idx) => (
                <article
                  key={item.mcqId}
                  className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 sm:p-6 space-y-4 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <h3 className="text-sm sm:text-base font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      Q{idx + 1}. {item.question}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 tabular-nums ${
                        item.status === 'correct'
                          ? 'text-[#1F5E3B] dark:text-[#5FD09A]'
                          : item.status === 'incorrect'
                            ? 'text-[#C81E2B] dark:text-red-400'
                            : 'text-[#8C5B00] dark:text-[#F8CC58]'
                      }`}
                    >
                      {item.status === 'correct' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {item.status === 'incorrect' && <XCircle className="w-3.5 h-3.5" />}
                      {item.status === 'skipped' && <MinusCircle className="w-3.5 h-3.5" />}
                      <span>
                        {item.status === 'correct'
                          ? 'Correct (+1)'
                          : item.status === 'incorrect'
                            ? 'Incorrect (0)'
                            : 'Skipped (0)'}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs bg-[#FAF6EE] dark:bg-[#202228] rounded-xl px-3.5 py-2.5 text-[#252525] dark:text-[#E7E1D7]">
                    <span>
                      Your Selected Answer:{' '}
                      <strong
                        className={
                          item.status === 'correct'
                            ? 'text-[#1F5E3B] dark:text-[#5FD09A]'
                            : item.status === 'incorrect'
                              ? 'text-[#C81E2B] dark:text-red-400'
                              : 'text-[#8C5B00] dark:text-[#F8CC58]'
                        }
                      >
                        {item.selectedOption
                          ? `${item.selectedOption}. ${item.options[item.selectedOption]}`
                          : 'Skipped'}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                      ·
                    </span>
                    <span>
                      Correct Answer:{' '}
                      <strong className="text-[#1F5E3B] dark:text-[#5FD09A]">
                        {item.correctOption}. {item.options[item.correctOption]}
                      </strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {(['A', 'B', 'C', 'D'] as OptionKey[]).map((optKey) => {
                      const isCorrectOpt = item.correctOption === optKey;
                      const isSelectedWrong =
                        item.selectedOption === optKey && item.status === 'incorrect';
                      return (
                        <div
                          key={optKey}
                          className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 ${
                            isCorrectOpt
                              ? 'bg-[#E5F1E9]/70 dark:bg-[#087443]/25 border-[#1F5E3B]/40 dark:border-[#5FD09A]/45 text-[#113A22] dark:text-[#A7F3D0] font-medium'
                              : isSelectedWrong
                                ? 'bg-[#FCEEEE] dark:bg-red-950/50 border-[#C81E2B]/40 dark:border-red-700/60 text-[#7F1D1D] dark:text-red-200'
                                : 'bg-[#FAF6EE]/60 dark:bg-[#202228] border-[#EAE2D3] dark:border-[#2E3036] text-[#252525]/85 dark:text-[#E7E1D7]'
                          }`}
                        >
                          <span className="font-mono font-bold text-xs">{optKey}.</span>
                          <span className="flex-1">{item.options[optKey]}</span>
                          {isCorrectOpt && (
                            <span className="text-[11px] font-semibold text-[#1F5E3B] dark:text-[#7CE4B0]">
                              Correct
                            </span>
                          )}
                          {isSelectedWrong && (
                            <span className="text-[11px] font-semibold text-[#C81E2B] dark:text-red-300">
                              Your Choice
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {item.explanation && (
                    <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] px-4 py-3 text-xs sm:text-sm text-[#252525] dark:text-[#E7E1D7]">
                      <strong className="text-[#1F5E3B] dark:text-[#5FD09A]">Explanation:</strong> {item.explanation}
                    </div>
                  )}
                </article>
              ))}
            </section>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
