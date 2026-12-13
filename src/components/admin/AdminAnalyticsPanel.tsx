import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Database,
  FileText,
  TrendingUp,
} from 'lucide-react';
import {
  buildDailyTrendBuckets,
  buildWeeklyTrendBuckets,
  computeSubjectAnalytics,
  computeTestWiseAnalytics,
  type AdminStudentMetricRow,
  type NormalizedAdminAttempt,
  type TimeBucketCount,
} from '../../shared/adminAnalytics';
import type { AdminTestSummary } from '../../shared/types';

interface AdminAnalyticsPanelProps {
  students: AdminStudentMetricRow[];
  attempts: NormalizedAdminAttempt[];
  publishedTests: AdminTestSummary[];
  totalAttemptsServer: number;
  windowSize: number;
  hasOlderAttemptsHint: boolean;
  loading: boolean;
  onExpandWindow: () => Promise<void>;
  onSaveSummaryPdf: () => Promise<void>;
  pdfBusy: boolean;
}

function SvgBarTrendChart({
  title,
  buckets,
  accentColor = '#0F766E',
}: {
  title: string;
  buckets: TimeBucketCount[];
  accentColor?: string;
}) {
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  const width = 560;
  const height = 180;
  const padX = 20;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.max(10, Math.min(28, slotW * 0.58));

  return (
    <div className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#252525] dark:text-[#F4EFE6]">{title}</p>
        <span className="text-[11px] font-mono text-[#252525]/60 dark:text-[#B8B2A6] tabular-nums">
          Total: {buckets.reduce((s, b) => s + b.count, 0)}
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={title}
          className="w-full h-44 min-w-[360px]"
        >
          {/* Baseline */}
          <line
            x1={padX}
            y1={padTop + plotH}
            x2={width - padX}
            y2={padTop + plotH}
            stroke="currentColor"
            className="text-[#D8D0C2] dark:text-[#343740]"
            strokeWidth="1"
          />

          {buckets.map((bucket, idx) => {
            const barH = Math.round((bucket.count / maxCount) * plotH);
            const x = padX + idx * slotW + (slotW - barW) / 2;
            const y = padTop + plotH - barH;
            const showLabel =
              buckets.length <= 10 || idx % 2 === 0 || idx === buckets.length - 1;

            return (
              <g key={bucket.key}>
                <rect
                  x={x}
                  y={barH > 0 ? y : padTop + plotH - 2}
                  width={barW}
                  height={barH > 0 ? barH : 2}
                  rx="3"
                  fill={barH > 0 ? accentColor : 'rgba(148, 163, 184, 0.35)'}
                >
                  <title>{`${bucket.label}: ${bucket.count}`}</title>
                </rect>
                {bucket.count > 0 && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    className="fill-[#252525] dark:fill-[#F4EFE6]"
                  >
                    {bucket.count}
                  </text>
                )}
                {showLabel && (
                  <text
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="9.5"
                    className="fill-[#252525]/65 dark:fill-[#B8B2A6]"
                  >
                    {bucket.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function AdminAnalyticsPanel({
  students,
  attempts,
  publishedTests,
  totalAttemptsServer,
  windowSize,
  hasOlderAttemptsHint,
  loading,
  onExpandWindow,
  onSaveSummaryPdf,
  pdfBusy,
}: AdminAnalyticsPanelProps) {
  const [regGranularity, setRegGranularity] = useState<'daily' | 'weekly'>('daily');
  const [attemptGranularity, setAttemptGranularity] = useState<'daily' | 'weekly'>('daily');

  const regDaily = useMemo(
    () => buildDailyTrendBuckets(students.map((s) => s.createdAt), 14),
    [students],
  );
  const regWeekly = useMemo(
    () => buildWeeklyTrendBuckets(students.map((s) => s.createdAt), 8),
    [students],
  );

  const attDaily = useMemo(
    () => buildDailyTrendBuckets(attempts.map((a) => a.submittedAt), 14),
    [attempts],
  );
  const attWeekly = useMemo(
    () => buildWeeklyTrendBuckets(attempts.map((a) => a.submittedAt), 8),
    [attempts],
  );

  const testAnalytics = useMemo(
    () => computeTestWiseAnalytics(publishedTests, attempts).slice(0, 10),
    [publishedTests, attempts],
  );

  const subjectAnalytics = useMemo(
    () => computeSubjectAnalytics(attempts),
    [attempts],
  );

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
        Loading lazy analytics charts &amp; insights...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 sm:p-5">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
            Registration, Test &amp; Subject Analytics
          </h2>
          <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
            Lazy-loaded insights · Analyzing {attempts.length.toLocaleString()} of{' '}
            {Math.max(totalAttemptsServer, attempts.length).toLocaleString()} total submissions
            (window limit {windowSize})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasOlderAttemptsHint && windowSize < 500 && (
            <button
              type="button"
              onClick={() => void onExpandWindow()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:border-[#0F766E] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
              <span>Load Up to 500 Attempts</span>
            </button>
          )}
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

      {/* Registration & Attempt Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-emerald-300" />
              <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                Registration Analytics
              </h3>
            </div>
            <div className="inline-flex rounded-lg bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#343740] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setRegGranularity('daily')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  regGranularity === 'daily'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#252525]/70 dark:text-[#B8B2A6]'
                }`}
              >
                Daily (14d)
              </button>
              <button
                type="button"
                onClick={() => setRegGranularity('weekly')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  regGranularity === 'weekly'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#252525]/70 dark:text-[#B8B2A6]'
                }`}
              >
                Weekly (8w)
              </button>
            </div>
          </div>

          <SvgBarTrendChart
            title={
              regGranularity === 'daily'
                ? 'Daily Student Registrations (Last 14 Days)'
                : 'Weekly Student Registrations (Last 8 Weeks)'
            }
            buckets={regGranularity === 'daily' ? regDaily : regWeekly}
            accentColor="#0F766E"
          />
        </div>

        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#38633D] dark:text-emerald-300" />
              <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                Test Attempt Trends
              </h3>
            </div>
            <div className="inline-flex rounded-lg bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#343740] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setAttemptGranularity('daily')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  attemptGranularity === 'daily'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#252525]/70 dark:text-[#B8B2A6]'
                }`}
              >
                Daily (14d)
              </button>
              <button
                type="button"
                onClick={() => setAttemptGranularity('weekly')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  attemptGranularity === 'weekly'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#252525]/70 dark:text-[#B8B2A6]'
                }`}
              >
                Weekly (8w)
              </button>
            </div>
          </div>

          <SvgBarTrendChart
            title={
              attemptGranularity === 'daily'
                ? 'Daily Test Attempts (Last 14 Days)'
                : 'Weekly Test Attempts (Last 8 Weeks)'
            }
            buckets={attemptGranularity === 'daily' ? attDaily : attWeekly}
            accentColor="#0D9488"
          />
        </div>
      </div>

      {/* Attempts & Avg Score per Test */}
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
              Total Attempts &amp; Average Score per Test
            </h3>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Comparison of submission volume and normalized average percentage across top tests
            </p>
          </div>
        </div>

        {testAnalytics.length === 0 ? (
          <p className="text-sm text-[#252525]/65 dark:text-[#B8B2A6] py-6 text-center">
            No published tests with analytics data yet.
          </p>
        ) : (
          <div className="space-y-3">
            {testAnalytics.map((row) => (
              <div
                key={row.testId}
                className="rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] p-3.5 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <span className="font-semibold text-[#252525] dark:text-[#F4EFE6] truncate">
                    {row.testTitle}
                  </span>
                  <span className="font-mono text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums shrink-0">
                    {row.totalAttempts} attempt{row.totalAttempts === 1 ? '' : 's'} · Avg{' '}
                    <strong className="text-[#0F766E] dark:text-emerald-300">
                      {row.totalAttempts > 0 ? `${row.averagePercentage}%` : '—'}
                    </strong>
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E7E0D4] dark:bg-[#2C2F38] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0F766E] dark:bg-emerald-400 transition-all"
                    style={{
                      width: `${
                        row.totalAttempts > 0
                          ? Math.min(100, Math.max(3, row.averagePercentage))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subject Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
              Subject-Wise Average Performance
            </h3>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Derived from normalized attempt categories (+1 correct, 0 incorrect/skipped)
            </p>
          </div>

          {subjectAnalytics.subjects.length === 0 ? (
            <p className="text-sm text-[#252525]/65 dark:text-[#B8B2A6] py-6 text-center">
              No subject performance data recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {subjectAnalytics.subjects.map((sub) => (
                <div key={sub.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#252525] dark:text-[#F4EFE6]">
                      {sub.subject} ({sub.attemptsCount})
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#0F766E] dark:text-emerald-300">
                      {sub.averagePercentage}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EFECE6] dark:bg-[#262830] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sub.status === 'strong'
                          ? 'bg-[#0F766E] dark:bg-emerald-400'
                          : sub.status === 'moderate'
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-red-600 dark:bg-red-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(3, sub.averagePercentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0F766E] dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Top-Performing Subjects
            </h3>
            {subjectAnalytics.topPerforming.length === 0 ? (
              <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                No subject averages recorded yet.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {subjectAnalytics.topPerforming.map((sub) => (
                  <li
                    key={sub.subject}
                    className="flex items-center justify-between rounded-lg bg-[#ECFDF5] dark:bg-[#0F766E]/20 px-3 py-2"
                  >
                    <span className="font-medium text-[#252525] dark:text-[#F4EFE6] truncate">
                      {sub.subject}
                    </span>
                    <span className="font-mono font-bold text-[#0F766E] dark:text-emerald-300 tabular-nums">
                      {sub.averagePercentage}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              Subjects Requiring Improvement
            </h3>
            {subjectAnalytics.needsImprovement.length === 0 ? (
              <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                All evaluated subjects are currently averaging 60% or higher.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {subjectAnalytics.needsImprovement.map((sub) => (
                  <li
                    key={sub.subject}
                    className="flex items-center justify-between rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2"
                  >
                    <span className="font-medium text-[#252525] dark:text-[#F4EFE6] truncate">
                      {sub.subject}
                    </span>
                    <span className="font-mono font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                      {sub.averagePercentage}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
