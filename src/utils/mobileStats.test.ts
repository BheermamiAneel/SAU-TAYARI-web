import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllLocalTestDrafts,
  computeResultsOverview,
  countLocalTestDrafts,
  filterTestsCatalog,
  getInitials,
} from './mobileStats';
import type { PublicTestAttemptSummary, PublicTestSummary } from '../shared/types';

test('getInitials extracts uppercase initials cleanly', () => {
  assert.equal(getInitials('Ahmed Shah'), 'AS');
  assert.equal(getInitials('Sana'), 'SA');
  assert.equal(getInitials('Muhammad Ali Raza'), 'MR');
  assert.equal(getInitials(''), 'ST');
});

test('computeResultsOverview aggregates empty and populated real attempt arrays accurately', () => {
  const empty = computeResultsOverview([]);
  assert.equal(empty.attemptedCount, 0);
  assert.equal(empty.averagePercentage, 0);
  assert.equal(empty.totalObtainedMarks, 0);

  const sampleAttempts: PublicTestAttemptSummary[] = [
    {
      id: 'att-1',
      testId: 'mock-1',
      testKind: 'mock',
      testTitle: 'SAU Biology Mock 1',
      testCategory: 'Biology',
      submittedAt: '2026-11-18T10:00:00.000Z',
      totalQuestions: 20,
      correctCount: 15,
      incorrectCount: 3,
      skippedCount: 2,
      // Legacy stored negative-marked values (15 - 3 = 12, 60%) should be normalized to 15/20 (75%)
      obtainedMarks: 12,
      percentage: 60,
    },
    {
      id: 'att-2',
      testId: 'pp-2024',
      testKind: 'past_paper',
      testTitle: 'SAU Past Paper 2024',
      testCategory: 'General Science',
      testYear: 2024,
      submittedAt: '2026-11-19T10:00:00.000Z',
      totalQuestions: 20,
      correctCount: 18,
      incorrectCount: 1,
      skippedCount: 1,
      // Legacy stored negative-marked values (18 - 1 = 17, 85%) should be normalized to 18/20 (90%)
      obtainedMarks: 17,
      percentage: 85,
    },
  ];

  const stats = computeResultsOverview(sampleAttempts);
  assert.equal(stats.attemptedCount, 2);
  assert.equal(stats.averagePercentage, 82.5);
  assert.equal(stats.bestPercentage, 90);
  assert.equal(stats.totalObtainedMarks, 33);
  assert.equal(stats.totalPossibleMarks, 40);
  assert.equal(stats.totalCorrect, 33);
  assert.equal(stats.totalIncorrect, 4);
  assert.equal(stats.totalSkipped, 3);
  assert.equal(stats.correctRate, 82.5);
  assert.equal(stats.incorrectRate, 10);
  assert.equal(stats.skippedRate, 7.5);
  assert.equal(stats.overallPercentage, 82.5);
});

test('filterTestsCatalog filters by search term, category, and year accurately', () => {
  const sampleTests: PublicTestSummary[] = [
    {
      id: 'pp-2024',
      kind: 'past_paper',
      title: 'SAU Entry Test Past Paper 2024',
      category: 'Agriculture & Science',
      description: 'Official 2024 pattern paper',
      year: 2024,
      durationMinutes: 60,
      totalMcqs: 50,
      displayOrder: 1,
      availability: 'Available',
    },
    {
      id: 'pp-2023',
      kind: 'past_paper',
      title: 'SAU Biology Past Paper 2023',
      category: 'Biology',
      description: 'Botany and zoology questions',
      year: 2023,
      durationMinutes: 45,
      totalMcqs: 40,
      displayOrder: 2,
      availability: 'Available',
    },
  ];

  assert.equal(filterTestsCatalog(sampleTests, { search: '2024' }).length, 1);
  assert.equal(filterTestsCatalog(sampleTests, { category: 'Biology' }).length, 1);
  assert.equal(filterTestsCatalog(sampleTests, { year: '2023' })[0].id, 'pp-2023');
  assert.equal(filterTestsCatalog(sampleTests, { search: 'botany', year: '2024' }).length, 0);
});

test('countLocalTestDrafts and clearAllLocalTestDrafts handle drafts safely and return 0 when localStorage throws', () => {
  const originalStorage = globalThis.localStorage;
  try {
    const store = new Map<string, string>([
      ['sau_tayari_draft_stu_1_mock_1', '{"answers":{}}'],
      ['sau_tayari_draft_stu_1_mock_2', '{"answers":{}}'],
      ['sau_tayari_draft_stu_2_mock_1', '{"answers":{}}'],
      ['unrelated_key', 'value'],
    ]);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return store.size;
        },
        key(index: number) {
          return Array.from(store.keys())[index] ?? null;
        },
        removeItem(key: string) {
          store.delete(key);
        },
      },
    });

    assert.equal(countLocalTestDrafts('stu_1'), 2);
    assert.equal(countLocalTestDrafts('stu_2'), 1);
    assert.equal(countLocalTestDrafts(''), 0);

    assert.equal(clearAllLocalTestDrafts('stu_1'), 2);
    assert.equal(countLocalTestDrafts('stu_1'), 0);
    assert.equal(countLocalTestDrafts('stu_2'), 1);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          throw new DOMException('Blocked by private browsing policy', 'SecurityError');
        },
        key() {
          throw new DOMException('Blocked', 'SecurityError');
        },
        removeItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      },
    });

    assert.equal(countLocalTestDrafts('stu_1'), 0);
    assert.equal(clearAllLocalTestDrafts('stu_1'), 0);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: originalStorage,
      });
    }
  }
});

