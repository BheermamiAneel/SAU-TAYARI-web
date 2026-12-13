import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTestScore,
  computeScorePercentage,
  normalizeAttemptMetrics,
  normalizeReviewItemsMarks,
} from './scoring';
import type { AttemptReviewItem, MCQItem, OptionKey } from './types';

const sampleMcqs: MCQItem[] = [
  {
    id: 'm1',
    order: 1,
    question: 'Q1',
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    correctOption: 'A',
    explanation: 'Exp 1',
  },
  {
    id: 'm2',
    order: 2,
    question: 'Q2',
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    correctOption: 'B',
    explanation: 'Exp 2',
  },
  {
    id: 'm3',
    order: 3,
    question: 'Q3',
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    correctOption: 'C',
    explanation: 'Exp 3',
  },
  {
    id: 'm4',
    order: 4,
    question: 'Q4',
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    correctOption: 'D',
    explanation: 'Exp 4',
  },
];

function buildMcqs(count: number): MCQItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `q-${idx + 1}`,
    order: idx + 1,
    question: `Question ${idx + 1}`,
    options: { A: 'Opt A', B: 'Opt B', C: 'Opt C', D: 'Opt D' },
    correctOption: 'A',
    explanation: `Explanation ${idx + 1}`,
  }));
}

function buildAnswers(
  mcqs: MCQItem[],
  correctCount: number,
  incorrectCount: number,
): Record<string, OptionKey | null> {
  const answers: Record<string, OptionKey | null> = {};
  mcqs.forEach((mcq, idx) => {
    if (idx < correctCount) {
      answers[mcq.id] = mcq.correctOption;
    } else if (idx < correctCount + incorrectCount) {
      answers[mcq.id] = mcq.correctOption === 'A' ? 'B' : 'A';
    } else {
      answers[mcq.id] = null;
    }
  });
  return answers;
}

test('calculates +1 correct, 0 wrong, 0 skipped accurately with no negative deduction', () => {
  const result = calculateTestScore(sampleMcqs, {
    m1: 'A', // +1
    m2: 'A', // 0 (wrong)
    m3: 'C', // +1
    m4: null, // 0 (skipped)
  });

  assert.equal(result.totalQuestions, 4);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.skippedCount, 1);
  assert.equal(result.obtainedMarks, 2);
  assert.equal(result.percentage, 50);
  assert.equal(result.reviewItems[0].status, 'correct');
  assert.equal(result.reviewItems[0].marksAwarded, 1);
  assert.equal(result.reviewItems[1].status, 'incorrect');
  assert.equal(result.reviewItems[1].marksAwarded, 0);
  assert.equal(result.reviewItems[3].status, 'skipped');
  assert.equal(result.reviewItems[3].marksAwarded, 0);
});

test('never deducts marks even when incorrect answers exceed correct answers', () => {
  const result = calculateTestScore(sampleMcqs, {
    m1: 'B', // 0
    m2: 'A', // 0
    m3: 'A', // 0
    m4: 'D', // +1
  });

  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 3);
  assert.equal(result.skippedCount, 0);
  assert.equal(result.obtainedMarks, 1);
  assert.equal(result.percentage, 25);
});

test('Case A: 100 questions (81 correct, 19 incorrect, 0 skipped) yields 81/100 and 81%', () => {
  const mcqs = buildMcqs(100);
  const result = calculateTestScore(mcqs, buildAnswers(mcqs, 81, 19));
  assert.equal(result.totalQuestions, 100);
  assert.equal(result.correctCount, 81);
  assert.equal(result.incorrectCount, 19);
  assert.equal(result.skippedCount, 0);
  assert.equal(result.obtainedMarks, 81);
  assert.equal(result.percentage, 81);
});

test('Case B: 100 questions (60 correct, 25 incorrect, 15 skipped) yields 60/100 and 60%', () => {
  const mcqs = buildMcqs(100);
  const result = calculateTestScore(mcqs, buildAnswers(mcqs, 60, 25));
  assert.equal(result.totalQuestions, 100);
  assert.equal(result.correctCount, 60);
  assert.equal(result.incorrectCount, 25);
  assert.equal(result.skippedCount, 15);
  assert.equal(result.obtainedMarks, 60);
  assert.equal(result.percentage, 60);
});

test('Case C: 100 questions (0 correct, 100 incorrect) yields 0/100 and 0%', () => {
  const mcqs = buildMcqs(100);
  const result = calculateTestScore(mcqs, buildAnswers(mcqs, 0, 100));
  assert.equal(result.totalQuestions, 100);
  assert.equal(result.correctCount, 0);
  assert.equal(result.incorrectCount, 100);
  assert.equal(result.skippedCount, 0);
  assert.equal(result.obtainedMarks, 0);
  assert.equal(result.percentage, 0);
});

test('Case D: 100 questions (100 correct) yields 100/100 and 100%', () => {
  const mcqs = buildMcqs(100);
  const result = calculateTestScore(mcqs, buildAnswers(mcqs, 100, 0));
  assert.equal(result.totalQuestions, 100);
  assert.equal(result.correctCount, 100);
  assert.equal(result.incorrectCount, 0);
  assert.equal(result.skippedCount, 0);
  assert.equal(result.obtainedMarks, 100);
  assert.equal(result.percentage, 100);
});

test('Case E: 50 questions (30 correct, 10 incorrect, 10 skipped) yields 30/50 and 60%', () => {
  const mcqs = buildMcqs(50);
  const result = calculateTestScore(mcqs, buildAnswers(mcqs, 30, 10));
  assert.equal(result.totalQuestions, 50);
  assert.equal(result.correctCount, 30);
  assert.equal(result.incorrectCount, 10);
  assert.equal(result.skippedCount, 10);
  assert.equal(result.obtainedMarks, 30);
  assert.equal(result.percentage, 60);
});

test('handles zero totalQuestions safely without NaN or division by zero', () => {
  const emptyResult = calculateTestScore([], {});
  assert.equal(emptyResult.totalQuestions, 0);
  assert.equal(emptyResult.obtainedMarks, 0);
  assert.equal(emptyResult.percentage, 0);
  assert.equal(computeScorePercentage(10, 0), 0);
  assert.equal(computeScorePercentage(10, -5), 0);
});

test('normalizes historical negative-marked attempt metrics and reviewItems cleanly without mutating records', () => {
  const legacyReviewItems: AttemptReviewItem[] = [
    {
      mcqId: 'm1',
      order: 1,
      question: 'Q1',
      options: { A: 'a', B: 'b', C: 'c', D: 'd' },
      selectedOption: 'A',
      correctOption: 'A',
      status: 'correct',
      marksAwarded: 1,
      explanation: 'Exp 1',
    },
    {
      mcqId: 'm2',
      order: 2,
      question: 'Q2',
      options: { A: 'a', B: 'b', C: 'c', D: 'd' },
      selectedOption: 'A',
      correctOption: 'B',
      status: 'incorrect',
      marksAwarded: -1,
      explanation: 'Exp 2',
    },
    {
      mcqId: 'm3',
      order: 3,
      question: 'Q3',
      options: { A: 'a', B: 'b', C: 'c', D: 'd' },
      selectedOption: null,
      correctOption: 'C',
      status: 'skipped',
      marksAwarded: 0,
      explanation: 'Exp 3',
    },
  ];

  const normalizedItems = normalizeReviewItemsMarks(legacyReviewItems);
  assert.equal(normalizedItems[0].marksAwarded, 1);
  assert.equal(normalizedItems[1].marksAwarded, 0);
  assert.equal(normalizedItems[2].marksAwarded, 0);
  assert.equal(legacyReviewItems[1].marksAwarded, -1); // original input untouched

  const normalizedSummary = normalizeAttemptMetrics({
    totalQuestions: 100,
    correctCount: 60,
    incorrectCount: 25,
    skippedCount: 15,
  });
  assert.equal(normalizedSummary.obtainedMarks, 60);
  assert.equal(normalizedSummary.percentage, 60);

  const fallbackFromItems = normalizeAttemptMetrics({
    totalQuestions: 0,
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
    reviewItems: legacyReviewItems,
  });
  assert.equal(fallbackFromItems.totalQuestions, 3);
  assert.equal(fallbackFromItems.correctCount, 1);
  assert.equal(fallbackFromItems.obtainedMarks, 1);
  assert.equal(fallbackFromItems.percentage, 33.3);

  const emptyMetrics = normalizeAttemptMetrics({
    totalQuestions: 0,
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
  });
  assert.equal(emptyMetrics.obtainedMarks, 0);
  assert.equal(emptyMetrics.percentage, 0);
});
