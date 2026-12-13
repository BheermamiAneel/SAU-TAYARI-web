import type {
  AdminDashboardOverviewMetrics,
  AdminStudentMetricRow,
  HighestScorerRow,
  IndividualStudentAnalytics,
  IndividualTestAnalyticsDetail,
  NormalizedAdminAttempt,
  SubjectAnalyticsSummary,
  TestWiseAnalyticsRow,
  TimeBucketCount,
} from '../shared/adminAnalytics';
import { getTestKindLabel } from '../shared/testRules';

let activePdfGeneration = false;

export function isPdfGenerationInProgress(): boolean {
  return activePdfGeneration;
}

export async function runWithPdfLock<T>(task: () => Promise<T>): Promise<T> {
  if (activePdfGeneration) {
    throw new Error('A PDF report is already being generated. Please wait a moment.');
  }
  activePdfGeneration = true;
  try {
    return await task();
  } finally {
    activePdfGeneration = false;
  }
}

export function sanitizePdfText(value: unknown, maxLength = 220): string {
  if (value === null || value === undefined) return '';
  const text = String(value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(1, maxLength - 3))}...`;
}

export function buildPdfFilename(reportSlug: string, now: Date = new Date()): string {
  const cleanSlug =
    reportSlug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'report';
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `sau-tayari-${cleanSlug}-${y}-${m}-${d}.pdf`;
}

interface PdfColumnDef {
  header: string;
  width: number;
  align?: 'left' | 'right';
}

const EMERALD_PRIMARY: [number, number, number] = [15, 118, 110]; // #0F766E
const EMERALD_DARK: [number, number, number] = [17, 94, 89]; // #115E59
const EMERALD_SOFT: [number, number, number] = [236, 253, 245]; // #ECFDF5
const BORDER_LIGHT: [number, number, number] = [214, 224, 220];
const TEXT_MAIN: [number, number, number] = [24, 34, 32];
const TEXT_MUTED: [number, number, number] = [88, 102, 98];

async function createBasePdfDoc(reportTitle: string, subtitle: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentWidth = pageWidth - margin * 2;
  const generatedAt = new Date().toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const drawHeaderBand = (isContinuation = false) => {
    doc.setFillColor(...EMERALD_PRIMARY);
    doc.rect(0, 0, pageWidth, isContinuation ? 48 : 74, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isContinuation ? 12 : 16);
    doc.text(
      isContinuation
        ? `SAU TAYARI — ${sanitizePdfText(reportTitle, 70)} (Continued)`
        : `SAU TAYARI — ${sanitizePdfText(reportTitle, 70)}`,
      margin,
      isContinuation ? 30 : 31,
    );
    if (!isContinuation) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(sanitizePdfText(subtitle, 105), margin, 49);
      doc.setFontSize(8.5);
      doc.text(`Generated: ${generatedAt}`, margin, 64);
    }
  };

  drawHeaderBand(false);
  let y = 94;

  const ensureSpace = (neededHeight: number, onNewPage?: () => void) => {
    if (y + neededHeight > pageHeight - 44) {
      doc.addPage();
      drawHeaderBand(true);
      y = 66;
      if (onNewPage) onNewPage();
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(28);
    doc.setTextColor(...EMERALD_DARK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(sanitizePdfText(title, 90), margin, y);
    y += 6;
    doc.setDrawColor(...EMERALD_PRIMARY);
    doc.setLineWidth(1);
    doc.line(margin, y, margin + contentWidth, y);
    y += 14;
  };

  const drawKpiRow = (cards: Array<{ label: string; value: string }>) => {
    if (cards.length === 0) return;
    const cols = Math.min(cards.length, 3);
    const gap = 10;
    const cardW = (contentWidth - gap * (cols - 1)) / cols;
    const cardH = 48;

    for (let idx = 0; idx < cards.length; idx += cols) {
      ensureSpace(cardH + 12);
      const slice = cards.slice(idx, idx + cols);
      slice.forEach((card, cIdx) => {
        const x = margin + cIdx * (cardW + gap);
        doc.setFillColor(...EMERALD_SOFT);
        doc.setDrawColor(...BORDER_LIGHT);
        doc.roundedRect(x, y, cardW, cardH, 5, 5, 'FD');

        doc.setTextColor(...TEXT_MUTED);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(sanitizePdfText(card.label, 36), x + 10, y + 17);

        doc.setTextColor(...TEXT_MAIN);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text(sanitizePdfText(card.value, 28), x + 10, y + 36);
      });
      y += cardH + 10;
    }
    y += 4;
  };

  const drawTable = (
    columns: PdfColumnDef[],
    rows: Array<Array<string | number>>,
    emptyMessage = 'No records available.',
  ) => {
    if (rows.length === 0) {
      ensureSpace(26);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(emptyMessage, margin, y);
      y += 18;
      return;
    }

    const drawHeaderRow = () => {
      doc.setFillColor(...EMERALD_PRIMARY);
      doc.rect(margin, y, contentWidth, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      let x = margin;
      for (const col of columns) {
        const text = sanitizePdfText(col.header, 32);
        if (col.align === 'right') {
          doc.text(text, x + col.width - 6, y + 14, { align: 'right' });
        } else {
          doc.text(text, x + 6, y + 14);
        }
        x += col.width;
      }
      y += 22;
    };

    ensureSpace(46);
    drawHeaderRow();

    rows.forEach((row, rIdx) => {
      const wrappedCells = columns.map((col, cIdx) => {
        const val = sanitizePdfText(row[cIdx] ?? '', 140);
        return doc.splitTextToSize(val || '—', Math.max(20, col.width - 12)) as string[];
      });
      const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
      const rowHeight = Math.max(20, maxLines * 11 + 8);

      ensureSpace(rowHeight + 4, () => {
        drawHeaderRow();
      });

      if (rIdx % 2 === 1) {
        doc.setFillColor(247, 251, 249);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(...BORDER_LIGHT);
      doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...TEXT_MAIN);
      let x = margin;
      columns.forEach((col, cIdx) => {
        const lines = wrappedCells[cIdx];
        if (col.align === 'right') {
          doc.text(lines[0] || '—', x + col.width - 6, y + 13, { align: 'right' });
        } else {
          doc.text(lines, x + 6, y + 13);
        }
        x += col.width;
      });

      y += rowHeight;
    });
    y += 12;
  };

  const drawBarChart = (title: string, buckets: ReadonlyArray<TimeBucketCount>) => {
    const chartH = 104;
    ensureSpace(chartH + 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...TEXT_MAIN);
    doc.text(sanitizePdfText(title, 80), margin, y);
    y += 10;

    doc.setFillColor(249, 252, 251);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.roundedRect(margin, y, contentWidth, chartH, 4, 4, 'FD');

    const slice = buckets.slice(-14);
    const maxVal = Math.max(1, ...slice.map((b) => b.count));
    const plotX = margin + 12;
    const plotW = contentWidth - 24;
    const plotBottom = y + chartH - 22;
    const maxBarH = chartH - 40;
    const step = plotW / Math.max(1, slice.length);
    const barW = Math.max(8, Math.min(24, step * 0.58));

    slice.forEach((bucket, idx) => {
      const barH = Math.round((bucket.count / maxVal) * maxBarH);
      const bx = plotX + idx * step + (step - barW) / 2;
      const by = plotBottom - barH;
      doc.setFillColor(...EMERALD_PRIMARY);
      if (barH > 0) {
        doc.rect(bx, by, barW, barH, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...TEXT_MAIN);
      doc.text(String(bucket.count), bx + barW / 2, Math.max(y + 12, by - 3), { align: 'center' });

      if (slice.length <= 10 || idx % 2 === 0 || idx === slice.length - 1) {
        doc.setTextColor(...TEXT_MUTED);
        doc.text(sanitizePdfText(bucket.label, 8), bx + barW / 2, y + chartH - 8, { align: 'center' });
      }
    });

    y += chartH + 14;
  };

  const finalizeAndSave = (filename: string) => {
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      doc.setPage(p);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.line(margin, pageHeight - 32, pageWidth - margin, pageHeight - 32);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(
        `SAU Tayari Admin Report · Generated ${generatedAt} · No Negative Marking (+1 / 0)`,
        margin,
        pageHeight - 19,
      );
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 19, {
        align: 'right',
      });
    }
    doc.save(filename);
  };

  return {
    doc,
    margin,
    contentWidth,
    getY: () => y,
    setY: (nextY: number) => {
      y = nextY;
    },
    ensureSpace,
    drawSectionHeading,
    drawKpiRow,
    drawTable,
    drawBarChart,
    finalizeAndSave,
  };
}

// Report A: Student Management Report
export async function downloadStudentsReportPdf(params: {
  students: ReadonlyArray<
    AdminStudentMetricRow & { averagePercentage?: number | null; highestPercentage?: number | null }
  >;
  filterSummary: string;
}): Promise<void> {
  return runWithPdfLock(async () => {
    const pdf = await createBasePdfDoc(
      'Student Management Report',
      `SAU Tayari Administrative Roster · ${params.filterSummary}`,
    );

    const activeCount = params.students.filter((s) => s.status === 'active').length;
    const suspendedCount = params.students.length - activeCount;

    pdf.drawKpiRow([
      { label: 'Matching Students', value: String(params.students.length) },
      { label: 'Active Accounts', value: String(activeCount) },
      { label: 'Suspended Accounts', value: String(suspendedCount) },
    ]);

    pdf.drawSectionHeading('Student Directory');
    pdf.drawTable(
      [
        { header: 'Name', width: 120 },
        { header: 'Email', width: 165 },
        { header: 'Status', width: 65 },
        { header: 'Registered', width: 70 },
        { header: 'Attempts', width: 48, align: 'right' },
        { header: 'Avg %', width: 51, align: 'right' },
      ],
      params.students.map((s) => [
        s.fullName,
        s.email,
        s.status === 'active' ? 'Active' : 'Suspended',
        s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-PK') : '—',
        s.attemptsCount,
        typeof s.averagePercentage === 'number' ? `${s.averagePercentage}%` : '—',
      ]),
      'No students matched the selected filters.',
    );

    pdf.finalizeAndSave(buildPdfFilename('students-report'));
  });
}

// Report B: Highest Scorers Report
export async function downloadHighestScorersReportPdf(params: {
  scorers: ReadonlyArray<HighestScorerRow>;
  sampleNote: string;
}): Promise<void> {
  return runWithPdfLock(async () => {
    const pdf = await createBasePdfDoc(
      'Highest Scorers Top 10 Report',
      params.sampleNote || 'Normalized SAU Tayari +1 / 0 Scoring Standard',
    );

    const topScore = params.scorers[0]?.highestPercentage ?? 0;
    const avgTopPct =
      params.scorers.length > 0
        ? Math.round(
            (params.scorers.reduce((sum, s) => sum + s.averagePercentage, 0) /
              params.scorers.length) *
              10,
          ) / 10
        : 0;

    pdf.drawKpiRow([
      { label: 'Ranked Top Performers', value: String(params.scorers.length) },
      { label: 'Top Highest Score', value: `${topScore}%` },
      { label: 'Top-10 Mean Avg', value: `${avgTopPct}%` },
    ]);

    pdf.drawSectionHeading('Highest Scorers Leaderboard (Top 10)');
    pdf.drawTable(
      [
        { header: 'Rank', width: 46 },
        { header: 'Student Name', width: 112 },
        { header: 'Email', width: 145 },
        { header: 'Best Score', width: 78 },
        { header: 'Avg %', width: 54, align: 'right' },
        { header: 'Tests', width: 84, align: 'right' },
      ],
      params.scorers.map((r) => [
        r.isTied ? `#${r.rank} (T)` : `#${r.rank}`,
        r.studentName,
        r.studentEmail || '—',
        `${r.highestMarks}/${r.highestTotalQuestions} (${r.highestPercentage}%)`,
        `${r.averagePercentage}%`,
        r.totalAttempts,
      ]),
      'No scored test attempts available yet.',
    );

    pdf.finalizeAndSave(buildPdfFilename('highest-scorers-top10'));
  });
}

// Report C: Individual Student Report
export async function downloadIndividualStudentReportPdf(
  analytics: IndividualStudentAnalytics,
): Promise<void> {
  return runWithPdfLock(async () => {
    const pdf = await createBasePdfDoc(
      'Individual Student Performance Report',
      `${analytics.student.fullName} · ${analytics.student.email}`,
    );

    pdf.drawKpiRow([
      {
        label: 'Account Status',
        value: analytics.student.status === 'active' ? 'Active' : 'Suspended',
      },
      {
        label: 'Registration Date',
        value: analytics.student.createdAt
          ? new Date(analytics.student.createdAt).toLocaleDateString('en-PK')
          : '—',
      },
      { label: 'Attempted Tests', value: String(analytics.totalAttemptedTests) },
      { label: 'Average Score', value: `${analytics.averagePercentage}%` },
      {
        label: 'Highest Score',
        value:
          analytics.totalAttemptedTests > 0
            ? `${analytics.highestMarks}/${analytics.highestTotalQuestions} (${analytics.highestPercentage}%)`
            : 'N/A',
      },
    ]);

    if (analytics.subjectPerformance.length > 0) {
      pdf.drawSectionHeading('Subject-Wise Performance');
      pdf.drawTable(
        [
          { header: 'Subject / Category', width: 220 },
          { header: 'Attempts', width: 80, align: 'right' },
          { header: 'Average %', width: 100, align: 'right' },
          { header: 'Highest %', width: 119, align: 'right' },
        ],
        analytics.subjectPerformance.map((sub) => [
          sub.subject,
          sub.attemptsCount,
          `${sub.averagePercentage}%`,
          `${sub.highestPercentage}%`,
        ]),
      );
    }

    pdf.drawSectionHeading('Recent Test History');
    pdf.drawTable(
      [
        { header: 'Test Title', width: 185 },
        { header: 'Subject', width: 105 },
        { header: 'Marks', width: 65, align: 'right' },
        { header: 'Pct', width: 52, align: 'right' },
        { header: 'Submitted', width: 112 },
      ],
      analytics.recentHistory.map((att) => [
        att.testTitle,
        att.testCategory,
        `${att.obtainedMarks}/${att.totalQuestions}`,
        `${att.percentage}%`,
        att.submittedAt ? new Date(att.submittedAt).toLocaleString('en-PK') : '—',
      ]),
      'This student has not submitted any test attempts yet.',
    );

    pdf.finalizeAndSave(buildPdfFilename(`student-${analytics.student.fullName}`));
  });
}

// Report D: Test Analytics Report
export async function downloadTestAnalyticsReportPdf(params: {
  rows: ReadonlyArray<TestWiseAnalyticsRow>;
  selectedDetail?: IndividualTestAnalyticsDetail | null;
  sampleNote?: string;
}): Promise<void> {
  return runWithPdfLock(async () => {
    const title = params.selectedDetail
      ? `Test Analytics — ${params.selectedDetail.summary.testTitle}`
      : 'Test-Wise Analytics Report';
    const pdf = await createBasePdfDoc(
      title,
      params.sampleNote || 'SAU Tayari Published Test Performance Breakdown',
    );

    if (params.selectedDetail) {
      const s = params.selectedDetail.summary;
      pdf.drawKpiRow([
        { label: 'Test Type', value: getTestKindLabel(s.testKind) },
        { label: 'Total Attempts', value: String(params.selectedDetail.totalServerAttempts) },
        { label: 'Average Marks', value: s.totalAttempts > 0 ? String(s.averageScore) : 'N/A' },
        { label: 'Average %', value: s.totalAttempts > 0 ? `${s.averagePercentage}%` : 'N/A' },
        { label: 'Highest Marks', value: s.totalAttempts > 0 ? String(s.highestScore) : 'N/A' },
        { label: 'Lowest Marks', value: s.totalAttempts > 0 ? String(s.lowestScore) : 'N/A' },
      ]);

      pdf.drawSectionHeading('Top Test Submissions');
      pdf.drawTable(
        [
          { header: 'Student', width: 155 },
          { header: 'Email', width: 175 },
          { header: 'Score', width: 70, align: 'right' },
          { header: 'Pct', width: 55, align: 'right' },
          { header: 'Date', width: 64 },
        ],
        params.selectedDetail.topAttempts.map((att) => [
          att.studentName,
          att.studentEmail || '—',
          `${att.obtainedMarks}/${att.totalQuestions}`,
          `${att.percentage}%`,
          att.submittedAt ? new Date(att.submittedAt).toLocaleDateString('en-PK') : '—',
        ]),
        'No attempts recorded for this test yet.',
      );
    } else {
      const totalAttempts = params.rows.reduce((sum, r) => sum + r.totalAttempts, 0);
      pdf.drawKpiRow([
        { label: 'Published Tests', value: String(params.rows.length) },
        { label: 'Total Attempts Analyzed', value: String(totalAttempts) },
      ]);

      pdf.drawSectionHeading('Test-Wise Performance Matrix');
      pdf.drawTable(
        [
          { header: 'Test Title', width: 170 },
          { header: 'Category', width: 95 },
          { header: 'Attempts', width: 54, align: 'right' },
          { header: 'Avg', width: 45, align: 'right' },
          { header: 'High', width: 45, align: 'right' },
          { header: 'Low', width: 45, align: 'right' },
          { header: 'Avg %', width: 65, align: 'right' },
        ],
        params.rows.map((r) => [
          r.testTitle,
          r.category,
          r.totalAttempts,
          r.totalAttempts > 0 ? r.averageScore : '—',
          r.totalAttempts > 0 ? r.highestScore : '—',
          r.totalAttempts > 0 ? r.lowestScore : '—',
          r.totalAttempts > 0 ? `${r.averagePercentage}%` : '—',
        ]),
        'No published test analytics available.',
      );
    }

    pdf.finalizeAndSave(
      buildPdfFilename(
        params.selectedDetail
          ? `test-analytics-${params.selectedDetail.summary.testTitle}`
          : 'test-analytics',
      ),
    );
  });
}

// Report E: Dashboard Summary Report
export async function downloadDashboardSummaryReportPdf(params: {
  overview: AdminDashboardOverviewMetrics;
  recentSubmissions: ReadonlyArray<NormalizedAdminAttempt>;
  registrationTrend?: ReadonlyArray<TimeBucketCount>;
  attemptTrend?: ReadonlyArray<TimeBucketCount>;
  subjectAnalytics?: SubjectAnalyticsSummary;
  topScorers?: ReadonlyArray<HighestScorerRow>;
}): Promise<void> {
  return runWithPdfLock(async () => {
    const pdf = await createBasePdfDoc(
      'Admin Dashboard Summary Report',
      'Platform Overview, Trends, Subject Performance & Recent Activity',
    );

    const fmtCount = (v: number | null) => (v === null ? 'Unavailable' : String(v));
    const avgDisplay =
      params.overview.overallAverageScore === null
        ? 'Unavailable'
        : params.overview.totalTestAttempts === 0 || params.overview.overallAverageSource === 'none'
          ? '—'
          : `${params.overview.overallAverageScore}%`;

    pdf.drawSectionHeading('Platform Overview');
    pdf.drawKpiRow([
      { label: 'Total Students', value: fmtCount(params.overview.totalStudents) },
      { label: 'Active Students', value: fmtCount(params.overview.activeStudents) },
      { label: 'New Registrations Today', value: fmtCount(params.overview.newRegistrationsToday) },
      { label: 'Total Published Tests', value: fmtCount(params.overview.totalPublishedTests) },
      { label: 'Total Test Attempts', value: fmtCount(params.overview.totalTestAttempts) },
      { label: 'Overall Average Score', value: avgDisplay },
    ]);

    if (params.registrationTrend && params.registrationTrend.length > 0) {
      pdf.drawBarChart('Daily Student Registrations (Recent Window)', params.registrationTrend);
    }

    if (params.attemptTrend && params.attemptTrend.length > 0) {
      pdf.drawBarChart('Daily Test Attempts (Recent Window)', params.attemptTrend);
    }

    if (params.subjectAnalytics && params.subjectAnalytics.subjects.length > 0) {
      pdf.drawSectionHeading('Subject-Wise Performance Summary');
      pdf.drawTable(
        [
          { header: 'Subject / Category', width: 225 },
          { header: 'Attempts', width: 90, align: 'right' },
          { header: 'Average %', width: 100, align: 'right' },
          { header: 'Highest %', width: 104, align: 'right' },
        ],
        params.subjectAnalytics.subjects.map((sub) => [
          sub.subject,
          sub.attemptsCount,
          `${sub.averagePercentage}%`,
          `${sub.highestPercentage}%`,
        ]),
      );
    }

    if (params.topScorers && params.topScorers.length > 0) {
      pdf.drawSectionHeading('Top Performers Snapshot');
      pdf.drawTable(
        [
          { header: 'Rank', width: 45 },
          { header: 'Student', width: 145 },
          { header: 'Email', width: 165 },
          { header: 'Highest', width: 85, align: 'right' },
          { header: 'Avg %', width: 79, align: 'right' },
        ],
        params.topScorers.slice(0, 5).map((r) => [
          `#${r.rank}`,
          r.studentName,
          r.studentEmail || '—',
          `${r.highestMarks}/${r.highestTotalQuestions}`,
          `${r.averagePercentage}%`,
        ]),
      );
    }

    pdf.drawSectionHeading('Recent Student Activity (Latest Submissions)');
    pdf.drawTable(
      [
        { header: 'Student', width: 115 },
        { header: 'Email', width: 140 },
        { header: 'Test Title', width: 120 },
        { header: 'Score', width: 55, align: 'right' },
        { header: 'Pct', width: 45, align: 'right' },
        { header: 'Submitted', width: 44 },
      ],
      params.recentSubmissions.slice(0, 10).map((att) => [
        att.studentName,
        att.studentEmail || '—',
        att.testTitle,
        `${att.obtainedMarks}/${att.totalQuestions}`,
        `${att.percentage}%`,
        att.submittedAt ? new Date(att.submittedAt).toLocaleDateString('en-PK') : '—',
      ]),
      'No recent student submissions recorded.',
    );

    pdf.finalizeAndSave(buildPdfFilename('dashboard-summary'));
  });
}
