import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { updateAdminStudentStatus } from '../../lib/firestoreService';
import {
  computeStudentPerformanceMap,
  filterSortPaginateStudents,
  type NormalizedAdminAttempt,
  type StudentSortOption,
  type StudentStatusFilter,
} from '../../shared/adminAnalytics';
import type { UserPublic } from '../../shared/types';
import {
  buildCsvExportFilename,
  downloadCsvFile,
  exportFilteredStudentsCsv,
} from '../../utils/csvExport';
import { downloadStudentsReportPdf } from '../../utils/adminPdfReports';

export interface AdminStudentRow extends UserPublic {
  attemptsCount: number;
}

interface AdminStudentsManagerProps {
  students: AdminStudentRow[];
  totalStudentsServer?: number;
  hasMoreServerStudents?: boolean;
  studentsPaginationIncomplete?: boolean;
  loadingMoreServerStudents?: boolean;
  onLoadMoreServerStudents?: () => Promise<void>;
  attemptsForScoreSort?: NormalizedAdminAttempt[];
  attemptsWindowSize?: number;
  hasOlderAttemptsHint?: boolean;
  onRequestScoreSortData?: () => Promise<void>;
  onViewStudentProfile?: (student: AdminStudentRow) => void;
  onRefresh: () => Promise<void>;
}

const PAGE_SIZE = 20;

export function AdminStudentsManager({
  students,
  totalStudentsServer,
  hasMoreServerStudents = false,
  studentsPaginationIncomplete = false,
  loadingMoreServerStudents = false,
  onLoadMoreServerStudents,
  attemptsForScoreSort = [],
  attemptsWindowSize = 200,
  hasOlderAttemptsHint = false,
  onRequestScoreSortData,
  onViewStudentProfile,
  onRefresh,
}: AdminStudentsManagerProps) {
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatusFilter>('all');
  const [registeredFrom, setRegisteredFrom] = useState('');
  const [registeredTo, setRegisteredTo] = useState('');
  const [sortBy, setSortBy] = useState<StudentSortOption>('newest');
  const [page, setPage] = useState(1);
  const [pdfBusy, setPdfBusy] = useState(false);

  const toggleStatus = async (s: AdminStudentRow) => {
    setError('');
    try {
      const nextStatus = s.status === 'active' ? 'suspended' : 'active';
      if (s.status === nextStatus) return;
      await updateAdminStudentStatus(s.id, nextStatus);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update student status.');
    }
  };

  const performanceMap = useMemo(
    () => computeStudentPerformanceMap(attemptsForScoreSort),
    [attemptsForScoreSort],
  );

  // Full filtered & sorted list (for CSV / PDF exports honoring active filters & sort)
  const fullFiltered = useMemo(
    () =>
      filterSortPaginateStudents(
        students,
        performanceMap,
        {
          searchQuery,
          statusFilter,
          registeredFrom,
          registeredTo,
          sortBy,
        },
        1,
        Math.max(students.length, 1),
      ),
    [students, performanceMap, searchQuery, statusFilter, registeredFrom, registeredTo, sortBy],
  );

  // Paginated 20-per-page slice
  const paged = useMemo(
    () =>
      filterSortPaginateStudents(
        students,
        performanceMap,
        {
          searchQuery,
          statusFilter,
          registeredFrom,
          registeredTo,
          sortBy,
        },
        page,
        PAGE_SIZE,
      ),
    [
      students,
      performanceMap,
      searchQuery,
      statusFilter,
      registeredFrom,
      registeredTo,
      sortBy,
      page,
    ],
  );

  const handleSortChange = (nextSort: StudentSortOption) => {
    setSortBy(nextSort);
    setPage(1);
    if (
      (nextSort === 'highest_avg' || nextSort === 'lowest_avg') &&
      attemptsForScoreSort.length === 0 &&
      onRequestScoreSortData
    ) {
      void onRequestScoreSortData();
    }
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    Boolean(registeredFrom) ||
    Boolean(registeredTo) ||
    sortBy !== 'newest';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setRegisteredFrom('');
    setRegisteredTo('');
    setSortBy('newest');
    setPage(1);
  };

  const handleExportCsv = () => {
    setError('');
    try {
      const csv = exportFilteredStudentsCsv(fullFiltered.items);
      downloadCsvFile(buildCsvExportFilename('students-report'), csv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleExportPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setError('');
    try {
      const summaryParts = [
        `Status: ${statusFilter}`,
        searchQuery.trim() ? `Search: "${searchQuery.trim()}"` : null,
        registeredFrom || registeredTo
          ? `Dates: ${registeredFrom || 'Any'} to ${registeredTo || 'Today'}`
          : null,
        `Sort: ${sortBy}`,
      ].filter(Boolean);

      await downloadStudentsReportPdf({
        students: fullFiltered.items,
        filterSummary: summaryParts.join(' · '),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  const activeCount = students.filter((s) => s.status === 'active').length;
  const suspendedCount = students.length - activeCount;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
            Registered Students (
            {typeof totalStudentsServer === 'number' && totalStudentsServer > students.length
              ? `${students.length} loaded of ${totalStudentsServer}`
              : students.length}
            )
          </h2>
          <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
            Students register immediately without manual approval. You can inspect performance,
            filter records, or suspend and reactivate accounts anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={fullFiltered.items.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:border-[#0F766E] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#0F766E] dark:text-emerald-300" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy || fullFiltered.items.length === 0}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{pdfBusy ? 'Generating PDF...' : 'Save as PDF'}</span>
          </button>
        </div>
      </div>

      {students.length > 0 && (
        <div
          role="note"
          className="rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] px-4 py-2.5 text-xs text-[#252525]/80 dark:text-[#B8B2A6]"
        >
          <strong>Scope notice:</strong> Tab counts (All/Active/Suspended) and table filters reflect the{' '}
          <strong className="text-[#252525] dark:text-[#F4EFE6]">{students.length}</strong> loaded student record
          {students.length === 1 ? '' : 's'}
          {typeof totalStudentsServer === 'number' && totalStudentsServer > students.length
            ? ` (of ${totalStudentsServer} registered on the server)`
            : ''}
          . <strong>Avg %</strong> and score-based sorting reflect the loaded{' '}
          <strong className="text-[#252525] dark:text-[#F4EFE6]">
            {attemptsForScoreSort.length > 0 ? attemptsForScoreSort.length : attemptsWindowSize}
          </strong>
          -attempt analytics window
          {hasOlderAttemptsHint
            ? ' (older historical attempts beyond this window are excluded; open a student Profile for full per-student history)'
            : ''}
          .
        </div>
      )}

      {/* Filters, Search, Date Range & Sort Bar */}
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Active / Suspended Status Filter */}
          <div className="inline-flex rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#343740] p-1 self-start">
            {(
              [
                { key: 'all', label: `All (${students.length})` },
                { key: 'active', label: `Active (${activeCount})` },
                { key: 'suspended', label: `Suspended (${suspendedCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === opt.key
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#252525]/75 dark:text-[#B8B2A6] hover:text-[#252525] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search students by name or email"
              placeholder="Search student name or email..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs sm:text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div>
            <label
              htmlFor="student-reg-from"
              className="block text-[11px] font-semibold text-[#252525]/70 dark:text-[#B8B2A6] mb-1"
            >
              Registered From
            </label>
            <input
              id="student-reg-from"
              type="date"
              value={registeredFrom}
              onChange={(e) => {
                setRegisteredFrom(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs text-[#252525] dark:text-[#F4EFE6]"
            />
          </div>

          <div>
            <label
              htmlFor="student-reg-to"
              className="block text-[11px] font-semibold text-[#252525]/70 dark:text-[#B8B2A6] mb-1"
            >
              Registered To
            </label>
            <input
              id="student-reg-to"
              type="date"
              value={registeredTo}
              onChange={(e) => {
                setRegisteredTo(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs text-[#252525] dark:text-[#F4EFE6]"
            />
          </div>

          <div>
            <label
              htmlFor="student-sort-by"
              className="block text-[11px] font-semibold text-[#252525]/70 dark:text-[#B8B2A6] mb-1"
            >
              Sort Students
            </label>
            <select
              id="student-sort-by"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as StudentSortOption)}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs text-[#252525] dark:text-[#F4EFE6]"
            >
              <option value="newest">Newest Registration</option>
              <option value="oldest">Oldest Registration</option>
              <option value="highest_avg">Highest Average Score</option>
              <option value="lowest_avg">Lowest Average Score</option>
            </select>
          </div>

          <div className="flex items-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {paged.totalItems === 0 ? (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-8 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
          {students.length === 0
            ? 'No students have registered yet.'
            : 'No student accounts matched your current search or filter criteria.'}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F6] dark:bg-[#202228] border-b border-[#E7E0D4] dark:border-[#2E3036] text-xs uppercase tracking-wider text-[#252525]/65 dark:text-[#B8B2A6]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Attempts</th>
                  <th className="px-4 py-3 text-right">Avg %</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D4] dark:divide-[#2E3036]">
                {paged.items.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#202228]/70">
                    <td className="px-4 py-3 font-medium text-[#252525] dark:text-[#F4EFE6]">
                      {s.fullName}
                    </td>
                    <td className="px-4 py-3 text-[#252525]/75 dark:text-[#B8B2A6] text-xs sm:text-sm">
                      {s.email}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#252525]/70 dark:text-[#B8B2A6] whitespace-nowrap tabular-nums">
                      {s.createdAt
                        ? new Date(s.createdAt).toLocaleDateString('en-PK', {
                            dateStyle: 'medium',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                      {s.attemptsCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F766E] dark:text-emerald-300 font-semibold">
                      {typeof s.averagePercentage === 'number'
                        ? `${s.averagePercentage}%`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {s.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38633D] dark:text-[#5FD09A]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-300">
                          <Ban className="w-3.5 h-3.5" /> Suspended
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {onViewStudentProfile && (
                          <button
                            type="button"
                            onClick={() => onViewStudentProfile(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#E7E0D4] dark:border-[#343740] text-[#0F766E] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-[#0F766E]/20 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Profile</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void toggleStatus(s)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            s.status === 'active'
                              ? 'border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
                              : 'border-emerald-200 dark:border-[#5FD09A]/40 text-emerald-700 dark:text-[#5FD09A] hover:bg-emerald-50 dark:hover:bg-[#087443]/25'
                          }`}
                        >
                          {s.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 20-per-page Pagination Controls */}
          <div className="px-4 py-3 border-t border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
            <span className="tabular-nums">
              Showing {(paged.currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(paged.currentPage * PAGE_SIZE, paged.totalItems)} of {paged.totalItems}{' '}
              matching student{paged.totalItems === 1 ? '' : 's'} ({PAGE_SIZE}/page)
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {hasMoreServerStudents && onLoadMoreServerStudents && (
                <button
                  type="button"
                  disabled={loadingMoreServerStudents}
                  onClick={() => void onLoadMoreServerStudents()}
                  className="px-3 py-1.5 rounded-lg border border-[#0F766E]/35 text-[#0F766E] dark:text-emerald-300 font-semibold hover:bg-[#ECFDF5] dark:hover:bg-[#0F766E]/20 cursor-pointer disabled:opacity-50"
                >
                  {loadingMoreServerStudents ? 'Loading...' : 'Load Older Students'}
                </button>
              )}
              {hasMoreServerStudents && (!onLoadMoreServerStudents || studentsPaginationIncomplete) && (
                <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  More students exist on the server (REST fallback batch cap reached; refresh to reconnect cursor).
                </span>
              )}

              <button
                type="button"
                disabled={paged.currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] font-semibold text-[#252525] dark:text-[#E7E1D7] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-mono font-semibold tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                {paged.currentPage} / {paged.totalPages}
              </span>
              <button
                type="button"
                disabled={paged.currentPage >= paged.totalPages}
                onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] font-semibold text-[#252525] dark:text-[#E7E1D7] disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
