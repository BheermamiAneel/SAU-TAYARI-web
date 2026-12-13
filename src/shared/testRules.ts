import { revalidateMCQCandidates, type ParsedMCQCandidate } from './mcqParser';
import type { AdminTestSummary, MCQItem, TestKind } from './types';

export const MOCK_TEST_REQUIRED_MCQS = 100;
export const MOCK_TEST_FIXED_DURATION_MINUTES = 100;
export const PAST_PAPER_MIN_MCQS = 1;
export const PAST_PAPER_MAX_MCQS = 250;

export function resolveTestDurationMinutes(
  kind: TestKind,
  requestedMinutes?: number,
): number {
  if (kind === 'mock') {
    return MOCK_TEST_FIXED_DURATION_MINUTES;
  }
  const numeric = Number(requestedMinutes);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 20;
  }
  return Math.max(1, Math.min(300, Math.round(numeric)));
}

export function getTestKindLabel(kind: TestKind): string {
  if (kind === 'past_paper') return 'Past Paper';
  if (kind === 'expected_paper') return 'Expected Paper';
  return 'Mock Test';
}

export function getMaxMcqsForKind(kind: TestKind): number {
  return kind === 'mock' ? MOCK_TEST_REQUIRED_MCQS : PAST_PAPER_MAX_MCQS;
}

export function evaluateAdminTestStatus(
  test: Pick<AdminTestSummary, 'isPublished' | 'isArchived'>,
): 'archived' | 'published' | 'draft' {
  if (test.isArchived) return 'archived';
  if (test.isPublished) return 'published';
  return 'draft';
}

export interface TestPublishReadinessResult {
  canPublish: boolean;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  missingExplanationCount: number;
  reason?: string;
}

export function validateTestPublishReadiness(params: {
  kind: TestKind;
  title: string;
  durationMinutes: number;
  mcqs: MCQItem[];
}): TestPublishReadinessResult {
  const cleanTitle = params.title.trim();
  if (cleanTitle.length < 2) {
    return {
      canPublish: false,
      validCount: 0,
      invalidCount: params.mcqs.length,
      duplicateCount: 0,
      missingExplanationCount: 0,
      reason: 'A manual test title (at least 2 characters) is required before publishing.',
    };
  }

  const candidates: ParsedMCQCandidate[] = params.mcqs.map((m, idx) => ({
    tempId: m.id || `mcq-${idx + 1}`,
    order: idx + 1,
    question: String(m.question || ''),
    options: {
      A: String(m.options?.A || ''),
      B: String(m.options?.B || ''),
      C: String(m.options?.C || ''),
      D: String(m.options?.D || ''),
    },
    correctOption: m.correctOption || '',
    explanation: String(m.explanation || ''),
    issues: [],
    issueMessages: [],
    isValid: false,
  }));

  const validated = revalidateMCQCandidates(candidates, []);
  const { validCount, invalidCount, duplicateCount } = validated.summary;
  const missingExplanationCount = validated.items.filter(
    (item) => !item.explanation.trim(),
  ).length;

  if (duplicateCount > 0) {
    return {
      canPublish: false,
      validCount,
      invalidCount,
      duplicateCount,
      missingExplanationCount,
      reason: `Cannot publish while ${duplicateCount} duplicate MCQ(s) remain in the test. Remove or fix duplicates first.`,
    };
  }

  if (invalidCount > 0) {
    return {
      canPublish: false,
      validCount,
      invalidCount,
      duplicateCount,
      missingExplanationCount,
      reason: `Cannot publish while ${invalidCount} MCQ(s) have validation errors (missing question, options A–D, or correct answer).`,
    };
  }

  if (params.kind === 'mock') {
    if (params.durationMinutes !== MOCK_TEST_FIXED_DURATION_MINUTES) {
      return {
        canPublish: false,
        validCount,
        invalidCount,
        duplicateCount,
        missingExplanationCount,
        reason: `Mock Tests must have a fixed duration of ${MOCK_TEST_FIXED_DURATION_MINUTES} minutes.`,
      };
    }
    if (validCount !== MOCK_TEST_REQUIRED_MCQS) {
      return {
        canPublish: false,
        validCount,
        invalidCount,
        duplicateCount,
        missingExplanationCount,
        reason: `Mock Tests must contain exactly ${MOCK_TEST_REQUIRED_MCQS} valid MCQs before publishing (currently ${validCount}/${MOCK_TEST_REQUIRED_MCQS}). Save as Draft until all ${MOCK_TEST_REQUIRED_MCQS} MCQs are uploaded.`,
      };
    }
  } else {
    const kindPlural = params.kind === 'expected_paper' ? 'Expected Papers' : 'Past Papers';
    if (validCount < PAST_PAPER_MIN_MCQS) {
      return {
        canPublish: false,
        validCount,
        invalidCount,
        duplicateCount,
        missingExplanationCount,
        reason: `${kindPlural} must contain at least 1 valid MCQ before publishing.`,
      };
    }
    if (validCount > PAST_PAPER_MAX_MCQS) {
      return {
        canPublish: false,
        validCount,
        invalidCount,
        duplicateCount,
        missingExplanationCount,
        reason: `${kindPlural} cannot exceed ${PAST_PAPER_MAX_MCQS} MCQs.`,
      };
    }
  }

  return {
    canPublish: true,
    validCount,
    invalidCount,
    duplicateCount,
    missingExplanationCount,
  };
}
