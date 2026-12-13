import { useMemo, useState } from 'react';
import { Award, Download, Eye, FileText, Trophy } from 'lucide-react';
import {
  getCachedStudentEmailMap,
  getCachedStudentNameMap,
} from '../../lib/adminAnalyticsService';
import {
  computeHighestScorersTop10,
  type AdminStudentMetricRow,
  type NormalizedAdminAttempt,
} from '../../shared/adminAnalytics';
import {
  buildCsvExportFilename,
  downloadCsvFile,
  exportHighestScorersCsv,
} from '../../utils/csvExport';
import { downloadHighestScorersReportPdf } from '../../utils/adminPdfReports';

interface AdminHighestScorersPanelProps {
  attempts: NormalizedAdminAttempt[];
  students: AdminStudentMetricRow[];
  totalAttemptsServer: number;
  windowSize: number;
  loading: boolean;
  onViewStudentProfile: (studentId: string) => void;
}

export function AdminHighestScorersPanel({
  attempts,
  students,
  totalAttemptsServer,
  windowSize,
  loading,
  onViewStudentProfile,
}: AdminHighestScorersPanelProps) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  const topScorers = useMemo(() => {
    const emailMap = getCachedStudentEmailMap();
    const nameMap = getCachedStudentNameMap();
    for (const s of students) {
      if (s.email) emailMap.set(s.id, s.email);
      if (s.fullName) nameMap.set(s.id, s.fullName);
    }
    return computeHighestScorersTop10(attempts, emailMap, nameMap);
  }, [attempts, students]);

  const sampleNote =
    totalAttemptsServer > attempts.length
      ? `Computed from the latest ${attempts.length} of ${totalAttemptsServer} submissions (+1 / 0 normalized scale)`
      : `Normalized SAU Tayari +1 / 0 scoring across all ${attempts.length} submission(s)`;

  const handleExportCsv = () => {
    setExportError('');
    try {
      const csv = exportHighestScorersCsv(topScorers);
      downloadCsvFile(buildCsvExportFilename('highest-scorers-top10'), csv);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleExportPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setExportError('');
    try {
      await downloadHighestScorersReportPdf({
        scorers: topScorers,
        sampleNote,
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
        Loading top 10 highest scorers...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Highest Scorers — Top 10
            </h2>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              {sampleNote} (bounded window {windowSize} · Spark-safe)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={topScorers.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:border-[#0F766E] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy || topScorers.length === 0}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{pdfBusy ? 'Generating PDF...' : 'Save as PDF'}</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {exportError}
        </div>
      )}

      {topScorers.length === 0 ? (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
          No completed test submissions available yet to rank top performers.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] text-[11px] uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-right">Highest Score</th>
                <th className="px-4 py-3 text-right">Average %</th>
                <th className="px-4 py-3 text-right">Attempted Tests</th>
                <th className="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
              {topScorers.map((row) => (
                <tr key={row.studentId} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/60">
                  <td className="px-4 py-3 font-mono font-bold tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    <span className="inline-flex items-center gap-1.5">
                      {row.rank <= 3 && (
                        <Award
                          className={`w-4 h-4 ${
                            row.rank === 1
                              ? 'text-amber-500'
                              : row.rank === 2
                                ? 'text-slate-400'
                                : 'text-amber-700'
                          }`}
                        />
                      )}
                      <span>#{row.rank}</span>
                      {row.isTied && (
                        <span className="text-[11px] font-sans font-medium text-[#252525]/60 dark:text-[#B8B2A6]">
                          (Tie)
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#252525] dark:text-[#F4EFE6]">
                    <div>{row.studentName}</div>
                    <div className="text-[11px] text-[#252525]/55 dark:text-[#8E897E] truncate max-w-[220px]">
                      Best: {row.highestTestTitle}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                    {row.studentEmail || '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <span className="font-bold text-[#0F766E] dark:text-emerald-300">
                      {row.highestPercentage}%
                    </span>{' '}
                    <span className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                      ({row.highestMarks}/{row.highestTotalQuestions})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    {row.averagePercentage}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    {row.totalAttempts}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onViewStudentProfile(row.studentId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#0F766E] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-[#0F766E]/20 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Profile</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
