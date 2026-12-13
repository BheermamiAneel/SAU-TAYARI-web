import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsvContent,
  buildCsvExportFilename,
  escapeCsvCell,
  exportFilteredStudentsCsv,
  exportHighestScorersCsv,
  exportIndividualStudentPerformanceCsv,
  exportTestWiseAnalyticsCsv,
} from './csvExport';

test('escapeCsvCell properly escapes quotes, commas, newlines, and formula prefixes', () => {
  assert.equal(escapeCsvCell('Simple'), 'Simple');
  assert.equal(escapeCsvCell('Hello, World'), '"Hello, World"');
  assert.equal(escapeCsvCell('He said "Hi"'), '"He said ""Hi"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell(-1), '-1');
});

test('buildCsvContent prepends UTF-8 BOM and CRLF line endings', () => {
  const csv = buildCsvContent(['Col A', 'Col B'], [['One, Two', 'Three']]);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv, '\uFEFFCol A,Col B\r\n"One, Two",Three');
});

test('buildCsvExportFilename formats report type and ISO date cleanly', () => {
  const name = buildCsvExportFilename('Highest Scorers Top10', new Date('2026-12-03T12:00:00Z'));
  assert.equal(name, 'sau-tayari-highest-scorers-top10-2026-12-03.csv');
});

test('all four admin CSV report builders emit valid rows without throwing', () => {
  const studentsCsv = exportFilteredStudentsCsv([
    {
      id: 's1',
      fullName: 'Ayesha, Khan',
      email: 'ayesha@sau.pk',
      role: 'student',
      status: 'active',
      emailVerified: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      attemptsCount: 3,
      averagePercentage: 82.5,
      highestPercentage: 90,
    },
  ]);
  assert.match(studentsCsv, /"Ayesha, Khan"/);
  assert.match(studentsCsv, /82\.5%/);

  const topCsv = exportHighestScorersCsv([
    {
      rank: 1,
      isTied: false,
      studentId: 's1',
      studentName: 'Ayesha',
      studentEmail: 'ayesha@sau.pk',
      highestMarks: 90,
      highestTotalQuestions: 100,
      highestPercentage: 90,
      highestTestTitle: 'Mock 1',
      averagePercentage: 82.5,
      totalAttempts: 3,
    },
  ]);
  assert.match(topCsv, /#1,Ayesha/);

  const studentPerfCsv = exportIndividualStudentPerformanceCsv({
    student: {
      id: 's1',
      fullName: 'Ayesha',
      email: 'ayesha@sau.pk',
      role: 'student',
      status: 'active',
      emailVerified: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      attemptsCount: 1,
    },
    totalAttemptedTests: 1,
    averagePercentage: 90,
    highestMarks: 90,
    highestTotalQuestions: 100,
    highestPercentage: 90,
    highestTestTitle: 'Mock 1',
    recentHistory: [
      {
        id: 'att1',
        studentId: 's1',
        studentName: 'Ayesha',
        studentEmail: 'ayesha@sau.pk',
        testId: 'm1',
        testKind: 'mock',
        testTitle: 'Mock 1',
        testCategory: 'Biology',
        submittedAt: '2026-12-02T10:00:00.000Z',
        totalQuestions: 100,
        correctCount: 90,
        incorrectCount: 10,
        skippedCount: 0,
        obtainedMarks: 90,
        percentage: 90,
      },
    ],
    subjectPerformance: [],
  });
  assert.match(studentPerfCsv, /Mock 1/);

  const testWiseCsv = exportTestWiseAnalyticsCsv([
    {
      testId: 'm1',
      testTitle: 'Mock 1',
      testKind: 'mock',
      category: 'Biology',
      totalMcqs: 100,
      totalAttempts: 5,
      averageScore: 76,
      highestScore: 95,
      lowestScore: 55,
      averagePercentage: 76,
      highestPercentage: 95,
      lowestPercentage: 55,
    },
  ]);
  assert.match(testWiseCsv, /Mock 1/);
});
