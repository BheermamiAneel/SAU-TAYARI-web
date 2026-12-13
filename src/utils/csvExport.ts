import type {
  AdminStudentMetricRow,
  HighestScorerRow,
  IndividualStudentAnalytics,
  TestWiseAnalyticsRow,
} from '../shared/adminAnalytics';
import { getTestKindLabel } from '../shared/testRules';

export function escapeCsvCell(rawValue: string | number | boolean | null | undefined): string {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }
  const str = String(rawValue);
  // Neutralize spreadsheet formula injection on string fields starting with =, +, -, @, tab, cr
  const safeStr =
    typeof rawValue === 'string' && /^[=+\-@\t\r]/.test(str)
      ? `'${str}`
      : str;

  if (/[",\r\n]/.test(safeStr)) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

export function buildCsvContent(
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  // Prepend UTF-8 BOM so Excel parses Unicode characters accurately
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function buildCsvExportFilename(reportSlug: string, now: Date = new Date()): string {
  const cleanSlug = reportSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '') || 'report';
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `sau-tayari-${cleanSlug}-${y}-${m}-${d}.csv`;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFilteredStudentsCsv(
  students: ReadonlyArray<
    AdminStudentMetricRow & { averagePercentage?: number | null; highestPercentage?: number | null }
  >,
): string {
  const headers = [
    'Student ID',
    'Full Name',
    'Email Address',
    'Account Status',
    'Registration Date',
    'Total Attempts',
    'Average Score (%)',
    'Highest Score (%)',
  ];
  const rows = students.map((s) => [
    s.id,
    s.fullName,
    s.email,
    s.status === 'active' ? 'Active' : 'Suspended',
    s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 10) : '',
    s.attemptsCount,
    typeof s.averagePercentage === 'number' ? `${s.averagePercentage}%` : 'N/A',
    typeof s.highestPercentage === 'number' ? `${s.highestPercentage}%` : 'N/A',
  ]);
  return buildCsvContent(headers, rows);
}

export function exportHighestScorersCsv(scorers: ReadonlyArray<HighestScorerRow>): string {
  const headers = [
    'Rank',
    'Student Name',
    'Email Address',
    'Highest Score',
    'Highest Percentage (%)',
    'Best Test Title',
    'Average Percentage (%)',
    'Total Attempted Tests',
  ];
  const rows = scorers.map((row) => [
    row.isTied ? `#${row.rank} (Tie)` : `#${row.rank}`,
    row.studentName,
    row.studentEmail || 'Not recorded',
    `${row.highestMarks}/${row.highestTotalQuestions}`,
    `${row.highestPercentage}%`,
    row.highestTestTitle,
    `${row.averagePercentage}%`,
    row.totalAttempts,
  ]);
  return buildCsvContent(headers, rows);
}

export function exportIndividualStudentPerformanceCsv(
  analytics: IndividualStudentAnalytics,
): string {
  const headers = [
    'Student Name',
    'Student Email',
    'Account Status',
    'Test Title',
    'Category',
    'Test Type',
    'Correct (+1)',
    'Incorrect (0)',
    'Skipped (0)',
    'Total Questions',
    'Obtained Marks',
    'Percentage (%)',
    'Submitted At',
  ];
  const rows = analytics.recentHistory.map((att) => [
    analytics.student.fullName,
    analytics.student.email,
    analytics.student.status === 'active' ? 'Active' : 'Suspended',
    att.testTitle,
    att.testCategory,
    getTestKindLabel(att.testKind),
    att.correctCount,
    att.incorrectCount,
    att.skippedCount,
    att.totalQuestions,
    att.obtainedMarks,
    `${att.percentage}%`,
    att.submittedAt,
  ]);
  return buildCsvContent(headers, rows);
}

export function exportTestWiseAnalyticsCsv(rowsData: ReadonlyArray<TestWiseAnalyticsRow>): string {
  const headers = [
    'Test Title',
    'Test Type',
    'Category',
    'Total MCQs',
    'Total Attempts',
    'Average Score (Marks)',
    'Highest Score (Marks)',
    'Lowest Score (Marks)',
    'Average Percentage (%)',
  ];
  const rows = rowsData.map((row) => [
    row.testTitle,
    getTestKindLabel(row.testKind),
    row.category,
    row.totalMcqs,
    row.totalAttempts,
    row.totalAttempts > 0 ? row.averageScore : 'N/A',
    row.totalAttempts > 0 ? row.highestScore : 'N/A',
    row.totalAttempts > 0 ? row.lowestScore : 'N/A',
    row.totalAttempts > 0 ? `${row.averagePercentage}%` : 'N/A',
  ]);
  return buildCsvContent(headers, rows);
}
