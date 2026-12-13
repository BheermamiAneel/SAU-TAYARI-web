import { useMemo, useState } from 'react';
import { BarChart2, Download, FileText, X } from 'lucide-react';
import { fetchIndividualTestAnalyticsData } from '../../lib/adminAnalyticsService';
import {
  computeTestWiseAnalytics,
  type IndividualTestAnalyticsDetail,
  type NormalizedAdminAttempt,
} from '../../shared/adminAnalytics';
import { getTestKindLabel } from '../../shared/testRules';
import type { AdminTestSummary } from '../../shared/types';
import {
  buildCsvExportFilename,
  downloadCsvFile,
  exportTestWiseAnalyticsCsv,
} from '../../utils/csvExport';
import { downloadTestAnalyticsReportPdf } from '../../utils/adminPdfReports';

interface AdminTestAnalyticsPanelProps {
  publishedTests: AdminTestSummary[];
  attempts: NormalizedAdminAttempt[];
  totalAttemptsServer: number;
  loading: boolean;
  onViewStudentProfile: (studentId: string) => void;
}

export function AdminTestAnalyticsPanel({
  publishedTests,
  attempts,
  totalAttemptsServer,
  loading,
  onViewStudentProfile,
}: AdminTestAnalyticsPanelProps) {
  const [selectedDetail, setSelectedDetail] = useState<IndividualTestAnalyticsDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  const rows = useMemo(
    () => computeTestWiseAnalytics(publishedTests, attempts),
    [publishedTests, attempts],
  );

  const testById = useMemo(() => {
    const map = new Map<string, AdminTestSummary>();
    for (const t of publishedTests) map.set(t.id, t);
    return map;
  }, [publishedTests]);

  const openIndividualTestAnalytics = async (rowTestId: string, fallbackTitle: string) => {
    const existing = testById.get(rowTestId);
    const targetTest: AdminTestSummary = existing || {
      id: rowTestId,
      kind: 'mock',
      title: fallbackTitle,
      category: 'General',
      description: '',
      durationMinutes: 90,
      displayOrder: 1,
      mcqCount: 100,
      isPublished: true,
      hasUnpublishedDraft: false,
      createdAt: '',
      updatedAt: '',
    };

    setDetailLoading(true);
    setDetailError('');
    try {
      const detail = await fetchIndividualTestAnalyticsData(targetTest);
      setSelectedDetail(detail);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to load individual test analytics.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportCsv = () => {
    setExportError('');
    try {
      const csv = exportTestWiseAnalyticsCsv(rows);
      downloadCsvFile(buildCsvExportFilename('test-wise-analytics'), csv);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleExportPdf = async (detailOverride?: IndividualTestAnalyticsDetail | null) => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setExportError('');
    try {
      await downloadTestAnalyticsReportPdf({
        rows,
        selectedDetail: detailOverride ?? null,
        sampleNote:
          totalAttemptsServer > attempts.length
            ? `Derived from latest ${attempts.length} of ${totalAttemptsServer} total submissions (+1 / 0 scale)`
            : 'SAU Tayari Normalized +1 / 0 Scoring Standard',
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to generate PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
        Loading test-wise analytics...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#0F766E]/10 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-emerald-300 flex items-center justify-center shrink-0">
            <BarChart2 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Test-Wise Analytics ({rows.length})
            </h2>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Click any test to inspect exact per-test attempt distribution &amp; top scorers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:border-[#0F766E] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy || rows.length === 0}
            onClick={() => void handleExportPdf(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{pdfBusy ? 'Generating PDF...' : 'Save Report PDF'}</span>
          </button>
        </div>
      </div>

      {(exportError || detailError) && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {exportError || detailError}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
          No published tests available for analytics yet.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] text-[11px] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
              <tr>
                <th className="px-4 py-3">Test Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Attempts</th>
                <th className="px-4 py-3 text-right">Avg Score</th>
                <th className="px-4 py-3 text-right">Highest</th>
                <th className="px-4 py-3 text-right">Lowest</th>
                <th className="px-4 py-3 text-right">Avg %</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
              {rows.map((row) => (
                <tr key={row.testId} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/60">
                  <td className="px-4 py-3 font-medium text-[#252525] dark:text-[#F4EFE6]">
                    <div>{row.testTitle}</div>
                    <div className="text-[11px] text-[#252525]/55 dark:text-[#8E897E]">
                      {getTestKindLabel(row.testKind)} · {row.totalMcqs} MCQs
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                    {row.category}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    {row.totalAttempts}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    {row.totalAttempts > 0 ? row.averageScore : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F766E] dark:text-emerald-300">
                    {row.totalAttempts > 0 ? row.highestScore : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525]/75 dark:text-[#B8B2A6]">
                    {row.totalAttempts > 0 ? row.lowestScore : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                    {row.totalAttempts > 0 ? `${row.averagePercentage}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={detailLoading}
                      onClick={() => void openIndividualTestAnalytics(row.testId, row.testTitle)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#0F766E] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-[#0F766E]/20 cursor-pointer"
                    >
                      <span>Open Analytics</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Individual Test Analytics Modal */}
      {selectedDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="individual-test-analytics-title"
          className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="individual-test-analytics-title"
                  className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6] truncate"
                >
                  {selectedDetail.summary.testTitle}
                </h3>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                  {getTestKindLabel(selectedDetail.summary.testKind)} · {selectedDetail.summary.category}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => void handleExportPdf(selectedDetail)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{pdfBusy ? 'Saving...' : 'Save Test PDF'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Close test analytics"
                  onClick={() => setSelectedDetail(null)}
                  className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-3.5">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Total Attempts</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#252525] dark:text-[#F4EFE6] mt-0.5">
                    {selectedDetail.totalServerAttempts}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-3.5">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Average Score</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#0F766E] dark:text-emerald-300 mt-0.5">
                    {selectedDetail.summary.totalAttempts > 0
                      ? `${selectedDetail.summary.averagePercentage}%`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-3.5">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Highest Marks</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#252525] dark:text-[#F4EFE6] mt-0.5">
                    {selectedDetail.summary.totalAttempts > 0
                      ? selectedDetail.summary.highestScore
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-3.5">
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">Lowest Marks</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#252525] dark:text-[#F4EFE6] mt-0.5">
                    {selectedDetail.summary.totalAttempts > 0
                      ? selectedDetail.summary.lowestScore
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Score Distribution */}
              <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 space-y-3">
                <h4 className="font-display text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Score Band Distribution
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {selectedDetail.scoreDistribution.map((band) => (
                    <div
                      key={band.label}
                      className="rounded-lg bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#343740] p-3 text-center"
                    >
                      <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">{band.label}</p>
                      <p className="font-mono text-lg font-bold text-[#0F766E] dark:text-emerald-300 tabular-nums mt-0.5">
                        {band.count}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Attempts */}
              <div className="space-y-2">
                <h4 className="font-display text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Top Performers on This Test
                </h4>
                {selectedDetail.topAttempts.length === 0 ? (
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] py-4 text-center">
                    No student submissions recorded for this test yet.
                  </p>
                ) : (
                  <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
                        <tr>
                          <th className="px-3.5 py-2.5">Student</th>
                          <th className="px-3.5 py-2.5">Email</th>
                          <th className="px-3.5 py-2.5 text-right">Score</th>
                          <th className="px-3.5 py-2.5 text-right">Percentage</th>
                          <th className="px-3.5 py-2.5">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
                        {selectedDetail.topAttempts.map((att) => (
                          <tr key={att.id}>
                            <td className="px-3.5 py-2.5 font-medium text-[#252525] dark:text-[#F4EFE6]">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDetail(null);
                                  onViewStudentProfile(att.studentId);
                                }}
                                className="hover:text-[#0F766E] dark:hover:text-emerald-300 hover:underline cursor-pointer"
                              >
                                {att.studentName}
                              </button>
                            </td>
                            <td className="px-3.5 py-2.5 text-[#252525]/70 dark:text-[#B8B2A6]">
                              {att.studentEmail || '—'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                              {att.obtainedMarks}/{att.totalQuestions}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                              {att.percentage}%
                            </td>
                            <td className="px-3.5 py-2.5 text-[#252525]/70 dark:text-[#B8B2A6] whitespace-nowrap tabular-nums">
                              {att.submittedAt
                                ? new Date(att.submittedAt).toLocaleDateString('en-PK')
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
