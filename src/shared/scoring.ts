import type { AttemptReviewItem, MCQItem, OptionKey } from './types';

export interface ScoreCalculationResult {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks: number;
  percentage: number;
  reviewItems: AttemptReviewItem[];
}

export function computeScorePercentage(correctCount: number, totalQuestions: number): number {
  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0) {
    return 0;
  }
  const safeCorrect = Math.max(0, Math.min(totalQuestions, Number(correctCount) || 0));
  return Math.round(((safeCorrect / totalQuestions) * 100) * 10) / 10;
}

export function normalizeReviewItemsMarks(reviewItems: AttemptReviewItem[]): AttemptReviewItem[] {
  return reviewItems.map((item) => ({
    ...item,
    marksAwarded: item.status === 'correct' ? 1 : 0,
  }));
}

export interface NormalizedAttemptMetrics {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks: number;
  percentage: number;
}

export function normalizeAttemptMetrics(input: {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  reviewItems?: AttemptReviewItem[];
}): NormalizedAttemptMetrics {
  const items = Array.isArray(input.reviewItems) ? input.reviewItems : [];
  const rawTotal = Number(input.totalQuestions);
  const rawCorrect = Number(input.correctCount);
  const rawIncorrect = Number(input.incorrectCount);
  const rawSkipped = Number(input.skippedCount);

  if (Number.isFinite(rawTotal) && rawTotal > 0 && Number.isFinite(rawCorrect) && rawCorrect >= 0) {
    const totalQuestions = Math.floor(rawTotal);
    const correctCount = Math.max(0, Math.min(totalQuestions, Math.floor(rawCorrect)));
    const incorrectCount = Number.isFinite(rawIncorrect) && rawIncorrect >= 0
      ? Math.min(totalQuestions - correctCount, Math.floor(rawIncorrect))
      : 0;
    const skippedCount = Number.isFinite(rawSkipped) && rawSkipped >= 0
      ? Math.min(totalQuestions - correctCount - incorrectCount, Math.floor(rawSkipped))
      : Math.max(0, totalQuestions - correctCount - incorrectCount);
    const obtainedMarks = correctCount;
    const percentage = computeScorePercentage(correctCount, totalQuestions);
    return {
      totalQuestions,
      correctCount,
      incorrectCount,
      skippedCount,
      obtainedMarks,
      percentage,
    };
  }

  if (items.length > 0) {
    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;
    for (const item of items) {
      if (item.status === 'correct') correctCount += 1;
      else if (item.status === 'incorrect') incorrectCount += 1;
      else skippedCount += 1;
    }
    const totalQuestions = items.length;
    return {
      totalQuestions,
      correctCount,
      incorrectCount,
      skippedCount,
      obtainedMarks: correctCount,
      percentage: computeScorePercentage(correctCount, totalQuestions),
    };
  }

  return {
    totalQuestions: 0,
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
    obtainedMarks: 0,
    percentage: 0,
  };
}

export function calculateTestScore(
  mcqs: MCQItem[],
  answers: Record<string, OptionKey | null | undefined>,
): ScoreCalculationResult {
  let correctCount = 0;
  let incorrectCount = 0;
  let skippedCount = 0;

  const sortedMcqs = [...mcqs].sort((a, b) => a.order - b.order);

  const reviewItems: AttemptReviewItem[] = sortedMcqs.map((mcq, index) => {
    const rawSelected = answers[mcq.id];
    const selectedOption: OptionKey | null =
      rawSelected && ['A', 'B', 'C', 'D'].includes(rawSelected) ? rawSelected : null;

    if (!selectedOption) {
      skippedCount += 1;
      return {
        mcqId: mcq.id,
        order: mcq.order || index + 1,
        question: mcq.question,
        options: mcq.options,
        selectedOption: null,
        correctOption: mcq.correctOption,
        status: 'skipped',
        marksAwarded: 0,
        explanation: mcq.explanation,
      };
    }

    if (selectedOption === mcq.correctOption) {
      correctCount += 1;
      return {
        mcqId: mcq.id,
        order: mcq.order || index + 1,
        question: mcq.question,
        options: mcq.options,
        selectedOption,
        correctOption: mcq.correctOption,
        status: 'correct',
        marksAwarded: 1,
        explanation: mcq.explanation,
      };
    }

    incorrectCount += 1;
    return {
      mcqId: mcq.id,
      order: mcq.order || index + 1,
      question: mcq.question,
      options: mcq.options,
      selectedOption,
      correctOption: mcq.correctOption,
      status: 'incorrect',
      marksAwarded: 0,
      explanation: mcq.explanation,
    };
  });

  const totalQuestions = sortedMcqs.length;
  const obtainedMarks = correctCount;
  const percentage = computeScorePercentage(correctCount, totalQuestions);

  return {
    totalQuestions,
    correctCount,
    incorrectCount,
    skippedCount,
    obtainedMarks,
    percentage,
    reviewItems,
  };
}
