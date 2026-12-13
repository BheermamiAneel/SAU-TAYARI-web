import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDailyTrendBuckets,
  buildWeeklyTrendBuckets,
  computeActiveStudentsFromAdminDocs,
  computeHighestScorersTop10,
  computeIndividualStudentAnalytics,
  computeIndividualTestAnalyticsDetail,
  computeOverallAveragePercentage,
  computeStudentPerformanceMap,
  computeSubjectAnalytics,
  computeTestWiseAnalytics,
  deriveOverviewAttemptsSummaryFromFullWindow,
  deriveOverviewStudentMetricsFromCatalog,
  deriveOverviewTestStatsFromList,
  filterSortPaginateStudents,
  hasLegacyScoringAggregateMismatch,
  normalizeAdminAttempt,
  resolveOverviewAverageScore,
  type AdminStudentMetricRow,
  type NormalizedAdminAttempt,
} from './adminAnalytics';
import type { AdminTestSummary } from './types';

function makeAttempt(overrides: Partial<NormalizedAdminAttempt> = {}): NormalizedAdminAttempt {
  return {
    id: overrides.id ?? 'att-1',
    studentId: overrides.studentId ?? 'stu-1',
    studentName: overrides.studentName ?? 'Ali Raza',
    studentEmail: overrides.studentEmail ?? 'ali@example.com',
    testId: overrides.testId ?? 'test-1',
    testKind: overrides.testKind ?? 'mock',
    testTitle: overrides.testTitle ?? 'SAU Mock Test 1',
    testCategory: overrides.testCategory ?? 'Biology',
    submittedAt: overrides.submittedAt ?? '2026-12-03T10:00:00.000Z',
    totalQuestions: overrides.totalQuestions ?? 100,
    correctCount: overrides.correctCount ?? 80,
    incorrectCount: overrides.incorrectCount ?? 20,
    skippedCount: overrides.skippedCount ?? 0,
    obtainedMarks: overrides.obtainedMarks ?? 80,
    percentage: overrides.percentage ?? 80,
  };
}

test('normalizeAdminAttempt enforces no-negative-marking +1 / 0 scoring and email lookup', () => {
  const emailMap = new Map([['stu-legacy', 'sana@example.com']]);
  const normalized = normalizeAdminAttempt(
    {
      id: 'att-legacy',
      studentId: 'stu-legacy',
      studentName: 'Sana Mir',
      testId: 'mock-1',
      testKind: 'mock',
      testTitle: 'Legacy Mock',
      testCategory: 'Chemistry',
      submittedAt: '2026-10-01T08:00:00.000Z',
      totalQuestions: 100,
      correctCount: 65,
      incorrectCount: 35,
      skippedCount: 0,
      // Legacy negative score ignored in favor of normalized +1 / 0
      obtainedMarks: 30,
      percentage: 30,
    },
    emailMap,
  );

  assert.equal(normalized.obtainedMarks, 65);
  assert.equal(normalized.percentage, 65);
  assert.equal(normalized.studentEmail, 'sana@example.com');
});

test('computeOverallAveragePercentage handles empty arrays safely without NaN', () => {
  assert.equal(computeOverallAveragePercentage([]), 0);
  assert.equal(
    computeOverallAveragePercentage([
      makeAttempt({ percentage: 81, totalQuestions: 100 }),
      makeAttempt({ percentage: 70, totalQuestions: 100 }),
    ]),
    75.5,
  );
});

test('computeHighestScorersTop10 ranks fairly with tie-handling and caps at 10', () => {
  const emailMap = new Map<string, string>();
  const attempts: NormalizedAdminAttempt[] = [];
  for (let i = 1; i <= 12; i += 1) {
    const uid = `stu-${i}`;
    emailMap.set(uid, `stu${i}@sau.edu.pk`);
    const score = i <= 2 ? 95 : 95 - i;
    attempts.push(
      makeAttempt({
        id: `att-${i}`,
        studentId: uid,
        studentName: `Student ${String(i).padStart(2, '0')}`,
        studentEmail: '',
        correctCount: score,
        obtainedMarks: score,
        percentage: score,
      }),
    );
  }

  const top10 = computeHighestScorersTop10(attempts, emailMap);
  assert.equal(top10.length, 10);
  assert.equal(top10[0].rank, 1);
  assert.equal(top10[0].isTied, true);
  assert.equal(top10[1].rank, 1);
  assert.equal(top10[1].isTied, true);
  assert.equal(top10[2].rank, 3);
  assert.equal(top10[2].isTied, false);
  assert.equal(top10[0].studentEmail, 'stu1@sau.edu.pk');
});

test('computeTestWiseAnalytics computes total, average, highest, lowest accurately', () => {
  const published: AdminTestSummary[] = [
    {
      id: 'mock-1',
      kind: 'mock',
      title: 'Mock 1',
      category: 'Full Syllabus',
      description: '',
      durationMinutes: 90,
      displayOrder: 1,
      mcqCount: 100,
      isPublished: true,
      isArchived: false,
      hasUnpublishedDraft: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'mock-empty',
      kind: 'mock',
      title: 'Mock Empty',
      category: 'Biology',
      description: '',
      durationMinutes: 90,
      displayOrder: 2,
      mcqCount: 100,
      isPublished: true,
      isArchived: false,
      hasUnpublishedDraft: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  const attempts = [
    makeAttempt({ testId: 'mock-1', obtainedMarks: 80, percentage: 80 }),
    makeAttempt({ id: 'att-2', testId: 'mock-1', obtainedMarks: 60, percentage: 60 }),
    makeAttempt({ id: 'att-3', testId: 'mock-1', obtainedMarks: 95, percentage: 95 }),
  ];

  const rows = computeTestWiseAnalytics(published, attempts);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].testId, 'mock-1');
  assert.equal(rows[0].totalAttempts, 3);
  assert.equal(rows[0].averageScore, 78.3);
  assert.equal(rows[0].highestScore, 95);
  assert.equal(rows[0].lowestScore, 60);
  assert.equal(rows[1].testId, 'mock-empty');
  assert.equal(rows[1].totalAttempts, 0);
});

test('computeSubjectAnalytics identifies strong and weak subjects', () => {
  const attempts = [
    makeAttempt({ testCategory: 'Biology', percentage: 85 }),
    makeAttempt({ id: 'a2', testCategory: 'Biology', percentage: 75 }),
    makeAttempt({ id: 'a3', testCategory: 'Physics', percentage: 42 }),
    makeAttempt({ id: 'a4', testCategory: 'Physics', percentage: 48 }),
  ];
  const summary = computeSubjectAnalytics(attempts);
  assert.equal(summary.topPerforming[0].subject, 'Biology');
  assert.equal(summary.topPerforming[0].averagePercentage, 80);
  assert.equal(summary.needsImprovement[0].subject, 'Physics');
  assert.equal(summary.needsImprovement[0].averagePercentage, 45);
});

test('filterSortPaginateStudents handles search, status, date filter, score sorting, and 20/page pagination', () => {
  const students: AdminStudentMetricRow[] = Array.from({ length: 25 }, (_, idx) => ({
    id: `u-${idx + 1}`,
    fullName: idx === 0 ? 'Zoya Ahmed' : `Student ${String(idx + 1).padStart(2, '0')}`,
    email: idx === 0 ? 'zoya@sau.pk' : `student${idx + 1}@sau.pk`,
    role: 'student',
    status: idx % 5 === 0 ? 'suspended' : 'active',
    emailVerified: true,
    createdAt: `2026-12-${String((idx % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
    attemptsCount: idx + 1,
  }));

  const perfMap = computeStudentPerformanceMap([
    makeAttempt({ studentId: 'u-2', percentage: 92 }),
    makeAttempt({ id: 'att-b', studentId: 'u-3', percentage: 55 }),
  ]);

  const page1 = filterSortPaginateStudents(
    students,
    perfMap,
    {
      searchQuery: '',
      statusFilter: 'all',
      registeredFrom: '',
      registeredTo: '',
      sortBy: 'highest_avg',
    },
    1,
    20,
  );
  assert.equal(page1.totalItems, 25);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.items.length, 20);
  assert.equal(page1.items[0].id, 'u-2');
  assert.equal(page1.items[1].id, 'u-3');

  const searchActive = filterSortPaginateStudents(
    students,
    perfMap,
    {
      searchQuery: 'zoya',
      statusFilter: 'suspended',
      registeredFrom: '2026-12-01',
      registeredTo: '2026-12-02',
      sortBy: 'newest',
    },
    1,
    20,
  );
  assert.equal(searchActive.totalItems, 1);
  assert.equal(searchActive.items[0].fullName, 'Zoya Ahmed');
});

test('buildDailyTrendBuckets and buildWeeklyTrendBuckets produce ordered buckets', () => {
  const ref = new Date('2026-12-03T12:00:00');
  const daily = buildDailyTrendBuckets(['2026-12-03T08:00:00', '2026-12-02T09:00:00'], 5, ref);
  assert.equal(daily.length, 5);
  assert.equal(daily[daily.length - 1].count, 1);
  assert.equal(daily[daily.length - 2].count, 1);

  const weekly = buildWeeklyTrendBuckets(['2026-12-03T08:00:00'], 4, ref);
  assert.equal(weekly.length, 4);
  assert.equal(weekly[weekly.length - 1].count, 1);
});

test('computeIndividualStudentAnalytics and computeIndividualTestAnalyticsDetail compute breakdowns accurately', () => {
  const student: AdminStudentMetricRow = {
    id: 'u-1',
    fullName: 'Bilal Khan',
    email: 'bilal@sau.pk',
    role: 'student',
    status: 'active',
    emailVerified: true,
    createdAt: '2026-11-15T10:00:00.000Z',
    attemptsCount: 2,
  };
  const attempts = [
    makeAttempt({ id: '1', studentId: 'u-1', testCategory: 'Biology', correctCount: 90, obtainedMarks: 90, percentage: 90 }),
    makeAttempt({ id: '2', studentId: 'u-1', testCategory: 'Chemistry', correctCount: 70, obtainedMarks: 70, percentage: 70 }),
  ];

  const profile = computeIndividualStudentAnalytics(student, attempts);
  assert.equal(profile.totalAttemptedTests, 2);
  assert.equal(profile.averagePercentage, 80);
  assert.equal(profile.highestMarks, 90);
  assert.equal(profile.subjectPerformance.length, 2);

  const testDetail = computeIndividualTestAnalyticsDetail(
    {
      id: 'test-1',
      kind: 'mock',
      title: 'Mock 1',
      category: 'Biology',
      description: '',
      durationMinutes: 90,
      displayOrder: 1,
      mcqCount: 100,
      isPublished: true,
      hasUnpublishedDraft: false,
      createdAt: '',
      updatedAt: '',
    },
    attempts,
    2,
  );
  assert.equal(testDetail.totalServerAttempts, 2);
  assert.equal(testDetail.scoreDistribution.find((b) => b.label === '80–100%')?.count, 1);
});

test('deriveOverviewStudentMetricsFromCatalog, deriveOverviewTestStatsFromList, and deriveOverviewAttemptsSummaryFromFullWindow preserve KPI calculations', () => {
  const refDate = new Date('2026-12-03T15:00:00');
  const todayMorning = new Date('2026-12-03T09:15:00').toISOString();
  const yesterday = new Date('2026-12-02T20:00:00').toISOString();

  const studentMetrics = deriveOverviewStudentMetricsFromCatalog(
    [
      { status: 'active', createdAt: todayMorning },
      { status: 'suspended', createdAt: todayMorning },
      { status: 'active', createdAt: yesterday },
    ],
    refDate,
  );
  assert.deepEqual(studentMetrics, {
    totalStudents: 3,
    activeStudents: 2,
    newRegistrationsToday: 2,
  });

  const testStats = deriveOverviewTestStatsFromList([
    { isPublished: true, mcqCount: 100 },
    { isPublished: false, mcqCount: 50 },
    { isPublished: true, mcqCount: 25 },
  ]);
  assert.deepEqual(testStats, {
    totalCount: 3,
    publishedCount: 2,
    totalMcqs: 175,
  });

  const emptySummary = deriveOverviewAttemptsSummaryFromFullWindow([]);
  assert.equal(emptySummary.totalTestAttempts, 0);
  assert.equal(emptySummary.overallAverageScore, 0);
  assert.equal(emptySummary.overallAverageSource, 'none');
  assert.equal(emptySummary.recentSubmissions.length, 0);

  const manyAttempts = Array.from({ length: 12 }, (_, idx) =>
    makeAttempt({
      id: `att-${idx + 1}`,
      submittedAt: `2026-12-03T${String(idx + 10).padStart(2, '0')}:00:00.000Z`,
      percentage: idx < 6 ? 80 : 60,
    }),
  );
  const fullSummary = deriveOverviewAttemptsSummaryFromFullWindow(manyAttempts);
  assert.equal(fullSummary.totalTestAttempts, 12);
  assert.equal(fullSummary.overallAverageScore, 70);
  assert.equal(fullSummary.overallAverageSource, 'all_attempts');
  assert.equal(fullSummary.recentSubmissions.length, 10);
  assert.equal(fullSummary.recentSubmissions[0].id, 'att-12');
});

test('computeActiveStudentsFromAdminDocs subtracts only active admins and never goes negative', () => {
  assert.equal(
    computeActiveStudentsFromAdminDocs(12, ['active', 'suspended', undefined, 'active']),
    10,
  );
  assert.equal(computeActiveStudentsFromAdminDocs(1, ['active', 'active']), 0);
});

test('resolveOverviewAverageScore keeps +1/0 consistency and refuses incomplete 10-attempt samples', () => {
  // Server aggregate matches normalized +1/0 sums -> uses server average cleanly
  assert.equal(
    hasLegacyScoringAggregateMismatch({ sumCorrect: 500, sumObtained: 500 }),
    false,
  );
  const serverConsistent = resolveOverviewAverageScore({
    totalTestAttempts: 120,
    recentSubmissions: [makeAttempt({ percentage: 99 })],
    serverAggregates: { avgPct: 68.44, sumCorrect: 500, sumObtained: 500 },
  });
  assert.equal(serverConsistent.overallAverageScore, 68.4);
  assert.equal(serverConsistent.overallAverageSource, 'server');

  // Legacy negative-marked mismatch without full normalization window -> unavailable instead of diverging
  assert.equal(
    hasLegacyScoringAggregateMismatch({ sumCorrect: 500, sumObtained: 410 }),
    true,
  );
  const mismatchedLargeDataset = resolveOverviewAverageScore({
    totalTestAttempts: 750,
    recentSubmissions: [makeAttempt({ percentage: 90 })],
    serverAggregates: { avgPct: 55, sumCorrect: 500, sumObtained: 410 },
  });
  assert.equal(mismatchedLargeDataset.overallAverageScore, null);
  assert.equal(mismatchedLargeDataset.overallAverageSource, 'unavailable');

  // Full attempts window overrides server legacy mismatch cleanly with normalized +1/0 average
  const normalizedFull = resolveOverviewAverageScore({
    totalTestAttempts: 2,
    fullAttemptsWindow: [
      makeAttempt({ id: 'a1', percentage: 80 }),
      makeAttempt({ id: 'a2', percentage: 60 }),
    ],
    recentSubmissions: [makeAttempt({ id: 'a1', percentage: 80 })],
    serverAggregates: { avgPct: 50, sumCorrect: 140, sumObtained: 100 },
  });
  assert.equal(normalizedFull.overallAverageScore, 70);
  assert.equal(normalizedFull.overallAverageSource, 'all_attempts');

  // Server aggregate failed with >10 attempts -> MUST NOT silently compute from 10-attempt sample
  const failedAggregate = resolveOverviewAverageScore({
    totalTestAttempts: 50,
    recentSubmissions: [makeAttempt({ id: 'a1', percentage: 95 })],
    serverAggregateFailed: true,
  });
  assert.equal(failedAggregate.overallAverageScore, null);
  assert.equal(failedAggregate.overallAverageSource, 'unavailable');

  // When recentSubmissions genuinely contains all attempts (e.g. 1 of 1), it is safe to use
  const completeRecent = resolveOverviewAverageScore({
    totalTestAttempts: 1,
    recentSubmissions: [makeAttempt({ id: 'a1', percentage: 75 })],
    serverAggregateFailed: true,
  });
  assert.equal(completeRecent.overallAverageScore, 75);
  assert.equal(completeRecent.overallAverageSource, 'all_attempts');

  // Unknown total attempt count -> unavailable
  const unknownCount = resolveOverviewAverageScore({
    totalTestAttempts: null,
    recentSubmissions: [makeAttempt({ id: 'a1', percentage: 75 })],
  });
  assert.equal(unknownCount.overallAverageScore, null);
  assert.equal(unknownCount.overallAverageSource, 'unavailable');
});

