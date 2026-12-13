import { computeScorePercentage, normalizeAttemptMetrics } from './scoring';
import type { AdminTestSummary, TestKind, UserPublic } from './types';

export interface AdminStudentMetricRow extends UserPublic {
  attemptsCount: number;
}

export interface RawAttemptRecord {
  id: string;
  studentId: string;
  studentName: string;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testCategory: string;
  testYear?: number;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks?: number;
  percentage?: number;
}

export interface NormalizedAdminAttempt {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testCategory: string;
  testYear?: number;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks: number;
  percentage: number;
}

export type OverviewMetricKey =
  | 'totalStudents'
  | 'activeStudents'
  | 'newRegistrationsToday'
  | 'totalPublishedTests'
  | 'totalTestAttempts'
  | 'overallAverageScore'
  | 'totalMockTests'
  | 'totalPastPapers'
  | 'totalExpectedPapers'
  | 'totalMcqs'
  | 'publishedAnnouncements'
  | 'recentSubmissions';

export interface AdminDashboardOverviewMetrics {
  totalStudents: number | null;
  activeStudents: number | null;
  newRegistrationsToday: number | null;
  totalPublishedTests: number | null;
  totalTestAttempts: number | null;
  overallAverageScore: number | null;
  overallAverageSource: 'server' | 'all_attempts' | 'unavailable' | 'none';
  totalMockTests: number | null;
  totalPastPapers: number | null;
  totalExpectedPapers: number | null;
  totalMcqs: number | null;
  publishedAnnouncements: number | null;
  failedMetrics: OverviewMetricKey[];
  isPartial: boolean;
  averageWarning?: string;
}

export interface TimeBucketCount {
  key: string;
  label: string;
  count: number;
}

export interface TestWiseAnalyticsRow {
  testId: string;
  testTitle: string;
  testKind: TestKind;
  category: string;
  totalMcqs: number;
  totalAttempts: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  averagePercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
}

export interface SubjectPerformanceRow {
  subject: string;
  attemptsCount: number;
  averagePercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
  status: 'strong' | 'moderate' | 'needs_improvement';
}

export interface SubjectAnalyticsSummary {
  subjects: SubjectPerformanceRow[];
  topPerforming: SubjectPerformanceRow[];
  needsImprovement: SubjectPerformanceRow[];
}

export interface HighestScorerRow {
  rank: number;
  isTied: boolean;
  studentId: string;
  studentName: string;
  studentEmail: string;
  highestMarks: number;
  highestTotalQuestions: number;
  highestPercentage: number;
  highestTestTitle: string;
  averagePercentage: number;
  totalAttempts: number;
}

export interface StudentPerformanceAggregate {
  studentId: string;
  totalAttempts: number;
  averagePercentage: number;
  highestPercentage: number;
  highestMarks: number;
  highestTotalQuestions: number;
}

export type StudentStatusFilter = 'all' | 'active' | 'suspended';
export type StudentSortOption =
  | 'newest'
  | 'oldest'
  | 'highest_avg'
  | 'lowest_avg';

export interface StudentFilterCriteria {
  searchQuery: string;
  statusFilter: StudentStatusFilter;
  registeredFrom: string;
  registeredTo: string;
  sortBy: StudentSortOption;
}

export interface PaginatedSlice<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface IndividualStudentAnalytics {
  student: AdminStudentMetricRow;
  totalAttemptedTests: number;
  averagePercentage: number;
  highestMarks: number;
  highestTotalQuestions: number;
  highestPercentage: number;
  highestTestTitle: string;
  recentHistory: NormalizedAdminAttempt[];
  subjectPerformance: SubjectPerformanceRow[];
}

export interface IndividualTestAnalyticsDetail {
  summary: TestWiseAnalyticsRow;
  totalServerAttempts: number;
  scoreDistribution: Array<{ label: string; count: number }>;
  recentAttempts: NormalizedAdminAttempt[];
  topAttempts: NormalizedAdminAttempt[];
}

export function roundOneDecimal(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

export function normalizeAdminAttempt(
  raw: RawAttemptRecord,
  studentEmailByUid: ReadonlyMap<string, string> = new Map(),
): NormalizedAdminAttempt {
  const normalized = normalizeAttemptMetrics({
    totalQuestions: raw.totalQuestions,
    correctCount: raw.correctCount,
    incorrectCount: raw.incorrectCount,
    skippedCount: raw.skippedCount,
  });

  const resolvedEmail = studentEmailByUid.get(raw.studentId) || '';

  return {
    id: raw.id,
    studentId: raw.studentId,
    studentName: (raw.studentName || '').trim() || 'Student',
    studentEmail: resolvedEmail,
    testId: raw.testId,
    testKind: raw.testKind,
    testTitle: (raw.testTitle || '').trim() || 'Untitled Test',
    testCategory: (raw.testCategory || '').trim() || 'General',
    testYear: raw.testYear,
    submittedAt: raw.submittedAt,
    totalQuestions: normalized.totalQuestions,
    correctCount: normalized.correctCount,
    incorrectCount: normalized.incorrectCount,
    skippedCount: normalized.skippedCount,
    obtainedMarks: normalized.obtainedMarks,
    percentage: normalized.percentage,
  };
}

export function getStartOfLocalDay(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

export function isSameLocalCalendarDay(isoDate: string, reference: Date = new Date()): boolean {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === reference.getFullYear() &&
    parsed.getMonth() === reference.getMonth() &&
    parsed.getDate() === reference.getDate()
  );
}

export function computeOverallAveragePercentage(
  attempts: ReadonlyArray<Pick<NormalizedAdminAttempt, 'percentage' | 'totalQuestions'>>,
): number {
  const valid = attempts.filter((a) => a.totalQuestions > 0 && Number.isFinite(a.percentage));
  if (valid.length === 0) return 0;
  const total = valid.reduce((sum, item) => sum + item.percentage, 0);
  return roundOneDecimal(total / valid.length);
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDayLabel(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getMondayStart(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function buildDailyTrendBuckets(
  isoTimestamps: ReadonlyArray<string>,
  daysCount = 14,
  now: Date = new Date(),
): TimeBucketCount[] {
  const safeDays = Math.max(1, Math.min(60, Math.floor(daysCount)));
  const buckets: TimeBucketCount[] = [];
  const indexByKey = new Map<string, number>();

  const today = getStartOfLocalDay(now);
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - offset);
    const key = toLocalDateKey(dt);
    indexByKey.set(key, buckets.length);
    buckets.push({
      key,
      label: formatShortDayLabel(dt),
      count: 0,
    });
  }

  for (const iso of isoTimestamps) {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) continue;
    const key = toLocalDateKey(dt);
    const idx = indexByKey.get(key);
    if (idx !== undefined) {
      buckets[idx].count += 1;
    }
  }

  return buckets;
}

export function buildWeeklyTrendBuckets(
  isoTimestamps: ReadonlyArray<string>,
  weeksCount = 8,
  now: Date = new Date(),
): TimeBucketCount[] {
  const safeWeeks = Math.max(1, Math.min(26, Math.floor(weeksCount)));
  const buckets: TimeBucketCount[] = [];
  const indexByKey = new Map<string, number>();

  const currentWeekStart = getMondayStart(now);
  for (let offset = safeWeeks - 1; offset >= 0; offset -= 1) {
    const wk = new Date(currentWeekStart);
    wk.setDate(currentWeekStart.getDate() - offset * 7);
    const key = toLocalDateKey(wk);
    indexByKey.set(key, buckets.length);
    buckets.push({
      key,
      label: `Wk ${formatShortDayLabel(wk)}`,
      count: 0,
    });
  }

  for (const iso of isoTimestamps) {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) continue;
    const wkStart = getMondayStart(dt);
    const key = toLocalDateKey(wkStart);
    const idx = indexByKey.get(key);
    if (idx !== undefined) {
      buckets[idx].count += 1;
    }
  }

  return buckets;
}

export function computeTestWiseAnalytics(
  publishedTests: ReadonlyArray<AdminTestSummary>,
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
): TestWiseAnalyticsRow[] {
  const grouped = new Map<string, NormalizedAdminAttempt[]>();
  for (const att of attempts) {
    if (!att.testId) continue;
    const list = grouped.get(att.testId);
    if (list) list.push(att);
    else grouped.set(att.testId, [att]);
  }

  const seenTestIds = new Set<string>();
  const rows: TestWiseAnalyticsRow[] = [];

  for (const test of publishedTests) {
    if (!test.isPublished || test.isArchived) continue;
    seenTestIds.add(test.id);
    const testAttempts = grouped.get(test.id) || [];
    rows.push(buildTestRowFromAttempts(test.id, test.title, test.kind, test.category, test.mcqCount, testAttempts));
  }

  // Include attempts for tests that may no longer be in the active published list so metrics never silently drop
  for (const [testId, testAttempts] of grouped.entries()) {
    if (seenTestIds.has(testId) || testAttempts.length === 0) continue;
    const sample = testAttempts[0];
    rows.push(
      buildTestRowFromAttempts(
        testId,
        sample.testTitle,
        sample.testKind,
        sample.testCategory,
        sample.totalQuestions,
        testAttempts,
      ),
    );
  }

  return rows.sort(
    (a, b) =>
      b.totalAttempts - a.totalAttempts ||
      b.averagePercentage - a.averagePercentage ||
      a.testTitle.localeCompare(b.testTitle),
  );
}

function buildTestRowFromAttempts(
  testId: string,
  testTitle: string,
  testKind: TestKind,
  category: string,
  totalMcqs: number,
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
): TestWiseAnalyticsRow {
  const valid = attempts.filter((a) => a.totalQuestions > 0);
  if (valid.length === 0) {
    return {
      testId,
      testTitle,
      testKind,
      category: category || 'General',
      totalMcqs,
      totalAttempts: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      averagePercentage: 0,
      highestPercentage: 0,
      lowestPercentage: 0,
    };
  }

  let marksSum = 0;
  let pctSum = 0;
  let highestScore = -Infinity;
  let lowestScore = Infinity;
  let highestPercentage = -Infinity;
  let lowestPercentage = Infinity;

  for (const item of valid) {
    marksSum += item.obtainedMarks;
    pctSum += item.percentage;
    if (item.obtainedMarks > highestScore) highestScore = item.obtainedMarks;
    if (item.obtainedMarks < lowestScore) lowestScore = item.obtainedMarks;
    if (item.percentage > highestPercentage) highestPercentage = item.percentage;
    if (item.percentage < lowestPercentage) lowestPercentage = item.percentage;
  }

  return {
    testId,
    testTitle,
    testKind,
    category: category || 'General',
    totalMcqs,
    totalAttempts: valid.length,
    averageScore: roundOneDecimal(marksSum / valid.length),
    highestScore,
    lowestScore,
    averagePercentage: roundOneDecimal(pctSum / valid.length),
    highestPercentage: roundOneDecimal(highestPercentage),
    lowestPercentage: roundOneDecimal(lowestPercentage),
  };
}

export function computeSubjectAnalytics(
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
): SubjectAnalyticsSummary {
  const bySubject = new Map<string, NormalizedAdminAttempt[]>();
  for (const att of attempts) {
    if (att.totalQuestions <= 0) continue;
    const subject = (att.testCategory || '').trim() || 'General';
    const list = bySubject.get(subject);
    if (list) list.push(att);
    else bySubject.set(subject, [att]);
  }

  const subjects: SubjectPerformanceRow[] = [];
  for (const [subject, items] of bySubject.entries()) {
    const avgPct = roundOneDecimal(
      items.reduce((acc, i) => acc + i.percentage, 0) / items.length,
    );
    const highestPct = roundOneDecimal(Math.max(...items.map((i) => i.percentage)));
    const lowestPct = roundOneDecimal(Math.min(...items.map((i) => i.percentage)));
    const status: SubjectPerformanceRow['status'] =
      avgPct >= 70 ? 'strong' : avgPct >= 50 ? 'moderate' : 'needs_improvement';

    subjects.push({
      subject,
      attemptsCount: items.length,
      averagePercentage: avgPct,
      highestPercentage: highestPct,
      lowestPercentage: lowestPct,
      status,
    });
  }

  subjects.sort(
    (a, b) =>
      b.averagePercentage - a.averagePercentage ||
      b.attemptsCount - a.attemptsCount ||
      a.subject.localeCompare(b.subject),
  );

  const topPerforming = subjects
    .filter((s) => s.averagePercentage >= 65)
    .slice(0, 5);
  const needsImprovement = [...subjects]
    .filter((s) => s.averagePercentage < 60)
    .sort((a, b) => a.averagePercentage - b.averagePercentage)
    .slice(0, 5);

  return {
    subjects,
    topPerforming: topPerforming.length > 0 ? topPerforming : subjects.slice(0, 3),
    needsImprovement,
  };
}

export function computeStudentPerformanceMap(
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
): Map<string, StudentPerformanceAggregate> {
  const byStudent = new Map<string, NormalizedAdminAttempt[]>();
  for (const att of attempts) {
    if (!att.studentId || att.totalQuestions <= 0) continue;
    const list = byStudent.get(att.studentId);
    if (list) list.push(att);
    else byStudent.set(att.studentId, [att]);
  }

  const result = new Map<string, StudentPerformanceAggregate>();
  for (const [studentId, items] of byStudent.entries()) {
    let pctSum = 0;
    let best = items[0];
    for (const item of items) {
      pctSum += item.percentage;
      if (
        item.percentage > best.percentage ||
        (item.percentage === best.percentage && item.obtainedMarks > best.obtainedMarks)
      ) {
        best = item;
      }
    }
    result.set(studentId, {
      studentId,
      totalAttempts: items.length,
      averagePercentage: roundOneDecimal(pctSum / items.length),
      highestPercentage: roundOneDecimal(best.percentage),
      highestMarks: best.obtainedMarks,
      highestTotalQuestions: best.totalQuestions,
    });
  }
  return result;
}

export function computeHighestScorersTop10(
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
  studentEmailByUid: ReadonlyMap<string, string> = new Map(),
  studentNameByUid: ReadonlyMap<string, string> = new Map(),
): HighestScorerRow[] {
  const byStudent = new Map<string, NormalizedAdminAttempt[]>();
  for (const att of attempts) {
    if (!att.studentId || att.totalQuestions <= 0) continue;
    const list = byStudent.get(att.studentId);
    if (list) list.push(att);
    else byStudent.set(att.studentId, [att]);
  }

  const candidates: Array<Omit<HighestScorerRow, 'rank' | 'isTied'>> = [];
  for (const [studentId, items] of byStudent.entries()) {
    let best = items[0];
    let pctSum = 0;
    for (const item of items) {
      pctSum += item.percentage;
      if (
        item.percentage > best.percentage ||
        (item.percentage === best.percentage && item.obtainedMarks > best.obtainedMarks)
      ) {
        best = item;
      }
    }
    const name =
      studentNameByUid.get(studentId) ||
      items.find((i) => i.studentName && i.studentName !== 'Student')?.studentName ||
      best.studentName ||
      'Student';
    const email =
      studentEmailByUid.get(studentId) ||
      items.find((i) => Boolean(i.studentEmail))?.studentEmail ||
      '';

    candidates.push({
      studentId,
      studentName: name,
      studentEmail: email,
      highestMarks: best.obtainedMarks,
      highestTotalQuestions: best.totalQuestions,
      highestPercentage: roundOneDecimal(best.percentage),
      highestTestTitle: best.testTitle,
      averagePercentage: roundOneDecimal(pctSum / items.length),
      totalAttempts: items.length,
    });
  }

  candidates.sort(
    (a, b) =>
      b.highestPercentage - a.highestPercentage ||
      b.highestMarks - a.highestMarks ||
      b.averagePercentage - a.averagePercentage ||
      b.totalAttempts - a.totalAttempts ||
      a.studentName.localeCompare(b.studentName),
  );

  // Assign standard competition ranking (1, 1, 3) on equal highestPercentage + highestMarks + averagePercentage
  const ranked: HighestScorerRow[] = [];
  for (let i = 0; i < candidates.length && i < 10; i += 1) {
    const cur = candidates[i];
    const prev = i > 0 ? candidates[i - 1] : null;
    const sameAsPrev =
      prev !== null &&
      prev.highestPercentage === cur.highestPercentage &&
      prev.highestMarks === cur.highestMarks &&
      prev.averagePercentage === cur.averagePercentage;

    const next = i + 1 < candidates.length ? candidates[i + 1] : null;
    const sameAsNext =
      next !== null &&
      next.highestPercentage === cur.highestPercentage &&
      next.highestMarks === cur.highestMarks &&
      next.averagePercentage === cur.averagePercentage;

    const rank = sameAsPrev ? ranked[i - 1].rank : i + 1;
    ranked.push({
      ...cur,
      rank,
      isTied: sameAsPrev || sameAsNext,
    });
  }

  return ranked;
}

export function filterSortPaginateStudents(
  students: ReadonlyArray<AdminStudentMetricRow>,
  performanceMap: ReadonlyMap<string, StudentPerformanceAggregate>,
  criteria: StudentFilterCriteria,
  requestedPage = 1,
  pageSize = 20,
): PaginatedSlice<AdminStudentMetricRow & { averagePercentage: number | null; highestPercentage: number | null }> {
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const q = criteria.searchQuery.trim().toLowerCase();
  const fromTime = criteria.registeredFrom
    ? new Date(`${criteria.registeredFrom}T00:00:00`).getTime()
    : null;
  const toTime = criteria.registeredTo
    ? new Date(`${criteria.registeredTo}T23:59:59.999`).getTime()
    : null;

  const enriched = students
    .filter((s) => {
      if (criteria.statusFilter !== 'all' && s.status !== criteria.statusFilter) {
        return false;
      }
      if (q) {
        const matchesName = (s.fullName || '').toLowerCase().includes(q);
        const matchesEmail = (s.email || '').toLowerCase().includes(q);
        if (!matchesName && !matchesEmail) return false;
      }
      if (fromTime !== null || toTime !== null) {
        const createdMs = new Date(s.createdAt).getTime();
        if (!Number.isFinite(createdMs)) return false;
        if (fromTime !== null && Number.isFinite(fromTime) && createdMs < fromTime) return false;
        if (toTime !== null && Number.isFinite(toTime) && createdMs > toTime) return false;
      }
      return true;
    })
    .map((s) => {
      const perf = performanceMap.get(s.id);
      return {
        ...s,
        averagePercentage: perf ? perf.averagePercentage : null,
        highestPercentage: perf ? perf.highestPercentage : null,
      };
    });

  enriched.sort((a, b) => {
    if (criteria.sortBy === 'oldest') {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    if (criteria.sortBy === 'highest_avg') {
      if (a.averagePercentage === null && b.averagePercentage === null) {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (a.averagePercentage === null) return 1;
      if (b.averagePercentage === null) return -1;
      return (
        b.averagePercentage - a.averagePercentage ||
        b.attemptsCount - a.attemptsCount ||
        a.fullName.localeCompare(b.fullName)
      );
    }
    if (criteria.sortBy === 'lowest_avg') {
      if (a.averagePercentage === null && b.averagePercentage === null) {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (a.averagePercentage === null) return 1;
      if (b.averagePercentage === null) return -1;
      return (
        a.averagePercentage - b.averagePercentage ||
        b.attemptsCount - a.attemptsCount ||
        a.fullName.localeCompare(b.fullName)
      );
    }
    // Default: newest
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const totalItems = enriched.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Math.floor(requestedPage)));
  const startIndex = (currentPage - 1) * safePageSize;

  return {
    items: enriched.slice(startIndex, startIndex + safePageSize),
    totalItems,
    totalPages,
    currentPage,
    pageSize: safePageSize,
  };
}

export function computeIndividualStudentAnalytics(
  student: AdminStudentMetricRow,
  rawAttempts: ReadonlyArray<NormalizedAdminAttempt>,
): IndividualStudentAnalytics {
  const sorted = [...rawAttempts]
    .filter((a) => a.totalQuestions > 0)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const totalAttemptedTests = sorted.length;
  const averagePercentage = computeOverallAveragePercentage(sorted);

  let highest = sorted[0] || null;
  for (const att of sorted) {
    if (
      !highest ||
      att.percentage > highest.percentage ||
      (att.percentage === highest.percentage && att.obtainedMarks > highest.obtainedMarks)
    ) {
      highest = att;
    }
  }

  const subjectSummary = computeSubjectAnalytics(sorted);

  return {
    student,
    totalAttemptedTests,
    averagePercentage,
    highestMarks: highest ? highest.obtainedMarks : 0,
    highestTotalQuestions: highest ? highest.totalQuestions : 0,
    highestPercentage: highest ? highest.percentage : 0,
    highestTestTitle: highest ? highest.testTitle : '',
    recentHistory: sorted,
    subjectPerformance: subjectSummary.subjects,
  };
}

export function computeIndividualTestAnalyticsDetail(
  test: AdminTestSummary,
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
  totalServerAttempts: number,
): IndividualTestAnalyticsDetail {
  const sortedRecent = [...attempts]
    .filter((a) => a.totalQuestions > 0)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const topAttempts = [...sortedRecent]
    .sort(
      (a, b) =>
        b.percentage - a.percentage ||
        b.obtainedMarks - a.obtainedMarks ||
        new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    )
    .slice(0, 10);

  const summary = buildTestRowFromAttempts(
    test.id,
    test.title,
    test.kind,
    test.category,
    test.mcqCount,
    sortedRecent,
  );

  const buckets = [
    { label: '0–39%', count: 0 },
    { label: '40–59%', count: 0 },
    { label: '60–79%', count: 0 },
    { label: '80–100%', count: 0 },
  ];
  for (const att of sortedRecent) {
    const pct = computeScorePercentage(att.correctCount, att.totalQuestions);
    if (pct < 40) buckets[0].count += 1;
    else if (pct < 60) buckets[1].count += 1;
    else if (pct < 80) buckets[2].count += 1;
    else buckets[3].count += 1;
  }

  return {
    summary,
    totalServerAttempts: Math.max(totalServerAttempts, summary.totalAttempts),
    scoreDistribution: buckets,
    recentAttempts: sortedRecent,
    topAttempts,
  };
}

export function deriveOverviewStudentMetricsFromCatalog(
  students: ReadonlyArray<Pick<AdminStudentMetricRow, 'status' | 'createdAt'>>,
  referenceDate: Date = new Date(),
): {
  totalStudents: number;
  activeStudents: number;
  newRegistrationsToday: number;
} {
  let activeStudents = 0;
  let newRegistrationsToday = 0;
  for (const s of students) {
    if (s.status === 'active') activeStudents += 1;
    if (isSameLocalCalendarDay(s.createdAt, referenceDate)) {
      newRegistrationsToday += 1;
    }
  }
  return {
    totalStudents: students.length,
    activeStudents,
    newRegistrationsToday,
  };
}

export function deriveOverviewTestStatsFromList(
  tests: ReadonlyArray<Pick<AdminTestSummary, 'isPublished' | 'mcqCount'>>,
): {
  totalCount: number;
  publishedCount: number;
  totalMcqs: number;
} {
  let publishedCount = 0;
  let totalMcqs = 0;
  for (const t of tests) {
    if (t.isPublished) publishedCount += 1;
    const count = Number(t.mcqCount || 0);
    if (Number.isFinite(count) && count > 0) totalMcqs += count;
  }
  return {
    totalCount: tests.length,
    publishedCount,
    totalMcqs,
  };
}

export function computeActiveStudentsFromAdminDocs(
  activeAllUsers: number,
  adminStatuses: ReadonlyArray<unknown>,
): number {
  const activeAdmins = adminStatuses.filter((status) => status === 'active').length;
  return Math.max(0, activeAllUsers - activeAdmins);
}

export interface OverviewAverageServerAggregates {
  avgPct: number | null;
  sumCorrect: number;
  sumObtained: number;
}

export function hasLegacyScoringAggregateMismatch(
  aggregates: Pick<OverviewAverageServerAggregates, 'sumCorrect' | 'sumObtained'>,
): boolean {
  return Math.abs(aggregates.sumCorrect - aggregates.sumObtained) > 0.01;
}

export function resolveOverviewAverageScore(params: {
  totalTestAttempts: number | null;
  fullAttemptsWindow?: ReadonlyArray<NormalizedAdminAttempt> | null;
  recentSubmissions: ReadonlyArray<NormalizedAdminAttempt>;
  serverAggregates?: OverviewAverageServerAggregates | null;
  serverAggregateFailed?: boolean;
}): {
  overallAverageScore: number | null;
  overallAverageSource: AdminDashboardOverviewMetrics['overallAverageSource'];
  averageWarning?: string;
} {
  const {
    totalTestAttempts,
    fullAttemptsWindow,
    recentSubmissions,
    serverAggregates,
    serverAggregateFailed = false,
  } = params;

  if (fullAttemptsWindow) {
    if (fullAttemptsWindow.length === 0) {
      return { overallAverageScore: 0, overallAverageSource: 'none' };
    }
    return {
      overallAverageScore: computeOverallAveragePercentage(fullAttemptsWindow),
      overallAverageSource: 'all_attempts',
    };
  }

  if (totalTestAttempts === null) {
    return {
      overallAverageScore: null,
      overallAverageSource: 'unavailable',
      averageWarning: 'Total attempt count could not be verified.',
    };
  }

  if (totalTestAttempts === 0) {
    return { overallAverageScore: 0, overallAverageSource: 'none' };
  }

  // Only treat recentSubmissions as platform-wide if it genuinely holds ALL attempts on the server
  if (totalTestAttempts <= recentSubmissions.length && recentSubmissions.length > 0) {
    return {
      overallAverageScore: computeOverallAveragePercentage(recentSubmissions),
      overallAverageSource: 'all_attempts',
    };
  }

  if (serverAggregateFailed || !serverAggregates || serverAggregates.avgPct === null) {
    return {
      overallAverageScore: null,
      overallAverageSource: 'unavailable',
      averageWarning:
        'Platform-wide average could not be aggregated cleanly (incomplete 10-attempt sample was not substituted).',
    };
  }

  if (hasLegacyScoringAggregateMismatch(serverAggregates)) {
    return {
      overallAverageScore: null,
      overallAverageSource: 'unavailable',
      averageWarning:
        'Historical negative-marked attempts exist on the server and exceed the bounded +1 / 0 normalization window.',
    };
  }

  return {
    overallAverageScore: roundOneDecimal(Math.max(0, Math.min(100, serverAggregates.avgPct))),
    overallAverageSource: 'server',
  };
}

export function deriveOverviewAttemptsSummaryFromFullWindow(
  attempts: ReadonlyArray<NormalizedAdminAttempt>,
): {
  totalTestAttempts: number;
  overallAverageScore: number;
  overallAverageSource: 'all_attempts' | 'none';
  recentSubmissions: NormalizedAdminAttempt[];
} {
  const recentSubmissions = [...attempts]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, 10);
  const totalTestAttempts = attempts.length;
  if (totalTestAttempts === 0) {
    return {
      totalTestAttempts: 0,
      overallAverageScore: 0,
      overallAverageSource: 'none',
      recentSubmissions: [],
    };
  }
  return {
    totalTestAttempts,
    overallAverageScore: computeOverallAveragePercentage(attempts),
    overallAverageSource: 'all_attempts',
    recentSubmissions,
  };
}
