import { useEffect, useState } from 'react';
import {
  Award,
  Ban,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Mail,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { fetchIndividualStudentReportData } from '../../lib/adminAnalyticsService';
import type {
  AdminStudentMetricRow,
  IndividualStudentAnalytics,
} from '../../shared/adminAnalytics';
import { getTestKindLabel } from '../../shared/testRules';
import {
  buildCsvExportFilename,
  downloadCsvFile,
  exportIndividualStudentPerformanceCsv,
} from '../../utils/csvExport';
import { downloadIndividualStudentReportPdf } from '../../utils/adminPdfReports';

interface AdminStudentProfileModalProps {
  target: { student?: AdminStudentMetricRow; studentId: string } | null;
  onClose: () => void;
}

export function AdminStudentProfileModal({
  target,
  onClose,
}: AdminStudentProfileModalProps) {
  const [data, setData] = useState<IndividualStudentAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    if (!target) {
      setData(null);
      setError('');
      setExportError('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setExportError('');

    const arg = target.student || target.studentId;
    void fetchIndividualStudentReportData(arg)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load student profile.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  const handleExportCsv = () => {
    if (!data) return;
    setExportError('');
    try {
      const csv = exportIndividualStudentPerformanceCsv(data);
      const filename = buildCsvExportFilename(`student-performance-${data.student.fullName}`);
      downloadCsvFile(filename, csv);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleExportPdf = async () => {
    if (!data || pdfBusy) return;
    setPdfBusy(true);
    setExportError('');
    try {
      await downloadIndividualStudentReportPdf(data);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to generate PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-profile-modal-title"
      className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#0F766E]/10 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="student-profile-modal-title"
                className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6] truncate"
              >
                {data ? data.student.fullName : target.student?.fullName || 'Student Profile'}
              </h2>
              <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                Individual Student Performance &amp; History
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {data && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => void handleExportPdf()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{pdfBusy ? 'Saving...' : 'Save PDF'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student profile"
              className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {exportError && (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
              {exportError}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
              Loading student profile &amp; attempt history...
            </div>
          ) : error ? (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
              {error}
            </div>
          ) : data ? (
            <>
              {/* Account Metadata */}
              <div className="rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-[#0F766E] dark:text-emerald-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[#252525]/60 dark:text-[#B8B2A6]">Email Address</p>
                    <p className="font-semibold text-[#252525] dark:text-[#F4EFE6] truncate">
                      {data.student.email || 'Not recorded'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {data.student.status === 'active' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-emerald-300 shrink-0" />
                  ) : (
                    <Ban className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  )}
                  <div>
                    <p className="text-[#252525]/60 dark:text-[#B8B2A6]">Account Status</p>
                    <p
                      className={`font-semibold ${
                        data.student.status === 'active'
                          ? 'text-[#0F766E] dark:text-emerald-300'
                          : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {data.student.status === 'active' ? 'Active' : 'Suspended'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0F766E] dark:text-emerald-300 shrink-0" />
                  <div>
                    <p className="text-[#252525]/60 dark:text-[#B8B2A6]">Registration Date</p>
                    <p className="font-semibold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                      {data.student.createdAt
                        ? new Date(data.student.createdAt).toLocaleDateString('en-PK', {
                            dateStyle: 'medium',
                          })
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Performance KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Total Attempted Tests</p>
                  <p className="font-mono text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1">
                    {data.totalAttemptedTests}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
                    Average Score
                  </p>
                  <p className="font-mono text-2xl font-bold text-[#0F766E] dark:text-emerald-300 tabular-nums mt-1">
                    {data.totalAttemptedTests > 0 ? `${data.averagePercentage}%` : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                    Highest Score
                  </p>
                  <p className="font-mono text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-1">
                    {data.totalAttemptedTests > 0
                      ? `${data.highestMarks}/${data.highestTotalQuestions} (${data.highestPercentage}%)`
                      : '—'}
                  </p>
                  {data.highestTestTitle && (
                    <p className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6] truncate mt-0.5">
                      {data.highestTestTitle}
                    </p>
                  )}
                </div>
              </div>

              {/* Subject-wise Performance */}
              {data.subjectPerformance.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-bold text-[#252525] dark:text-[#F4EFE6] flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-[#0F766E] dark:text-emerald-300" />
                    Subject-Wise Performance
                  </h3>
                  <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 space-y-3">
                    {data.subjectPerformance.map((sub) => (
                      <div key={sub.subject} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#252525] dark:text-[#F4EFE6]">
                            {sub.subject} ({sub.attemptsCount} attempt{sub.attemptsCount === 1 ? '' : 's'})
                          </span>
                          <span className="font-mono font-semibold text-[#0F766E] dark:text-emerald-300 tabular-nums">
                            {sub.averagePercentage}% avg · {sub.highestPercentage}% best
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EFECE6] dark:bg-[#262830] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0F766E] dark:bg-emerald-400"
                            style={{ width: `${Math.min(100, Math.max(2, sub.averagePercentage))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Test History */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Recent Test History ({data.recentHistory.length})
                </h3>
                {data.recentHistory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D8D0C2] dark:border-[#343740] p-6 text-center text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                    This student has not submitted any test attempts yet.
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
                        <tr>
                          <th className="px-3.5 py-2.5">Test Title</th>
                          <th className="px-3.5 py-2.5">Category</th>
                          <th className="px-3.5 py-2.5 text-right">Score</th>
                          <th className="px-3.5 py-2.5 text-right">Percentage</th>
                          <th className="px-3.5 py-2.5">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
                        {data.recentHistory.map((att) => (
                          <tr key={att.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/60">
                            <td className="px-3.5 py-2.5 font-medium text-[#252525] dark:text-[#F4EFE6]">
                              <div>{att.testTitle}</div>
                              <div className="text-[11px] text-[#252525]/55 dark:text-[#8E897E]">
                                {getTestKindLabel(att.testKind)}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 text-[#252525]/75 dark:text-[#B8B2A6]">
                              {att.testCategory}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                              {att.obtainedMarks}/{att.totalQuestions}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                              {att.percentage}%
                            </td>
                            <td className="px-3.5 py-2.5 text-[#252525]/70 dark:text-[#B8B2A6] whitespace-nowrap tabular-nums">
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
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
