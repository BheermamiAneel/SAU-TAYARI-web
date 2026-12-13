import {
  parseBulkMCQText,
  revalidateMCQCandidates,
  validateMCQCandidate,
  type ParsedMCQCandidate,
  type ParseMCQResult,
} from './mcqParser';
import type { MCQItem, MCQOptions, OptionKey, TestKind } from './types';

export const MAX_MCQS_PER_TEST = 250;
export const UPLOAD_BATCH_CHUNK_SIZE = 25;

export interface IncomingMCQInput {
  question?: unknown;
  options?: unknown;
  correctOption?: unknown;
  correctAnswer?: unknown;
  answer?: unknown;
  explanation?: unknown;
}

export interface UploadReport {
  success: boolean;
  source: 'bulk_paste' | 'ai_studio_server';
  idempotencyKey: string;
  idempotentReplay: boolean;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testSubjectCategory?: string;
  collectionPath: string;
  mode: 'append' | 'replace';
  published: boolean;
  saveStatus?: 'Saved to Firestore' | 'Draft Saved' | 'Failed';
  publishStatus?: 'Published (Live for Students)' | 'Draft Only (Hidden from Students)';
  receivedCount: number;
  validCount: number;
  invalidCount: number;
  addedCount: number;
  skippedDuplicatesCount: number;
  skippedOverflowCount: number;
  batchesCommitted: number;
  totalMcqsInTest: number;
  invalidItems: Array<{
    index: number;
    question: string;
    issues: string[];
  }>;
  message: string;
}

export interface MergeMcqsReport {
  mergedMcqs: MCQItem[];
  addedItems: MCQItem[];
  addedCount: number;
  skippedDuplicatesCount: number;
  skippedOverflowCount: number;
  totalCount: number;
}

export function normalizeQuestionFingerprint(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLength);
}

function normalizeOptionKey(value: unknown): OptionKey | '' {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().toUpperCase();
  if (trimmed === 'A' || trimmed === 'B' || trimmed === 'C' || trimmed === 'D') {
    return trimmed;
  }
  const match = trimmed.match(/^(?:OPTION\s*)?\(?([A-D])\)?(?:[.):\s]|$)/);
  return match ? (match[1] as OptionKey) : '';
}

function extractOptions(rawOptions: unknown): MCQOptions {
  if (!rawOptions || typeof rawOptions !== 'object' || Array.isArray(rawOptions)) {
    return { A: '', B: '', C: '', D: '' };
  }
  const obj = rawOptions as Record<string, unknown>;
  return {
    A: cleanString(obj.A ?? obj.a, 500),
    B: cleanString(obj.B ?? obj.b, 500),
    C: cleanString(obj.C ?? obj.c, 500),
    D: cleanString(obj.D ?? obj.d, 500),
  };
}

export function parseStructuredMcqBatchInput(
  input: unknown,
  existingQuestions: string[] = [],
): ParseMCQResult {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return {
        items: [],
        summary: { total: 0, validCount: 0, invalidCount: 0, duplicateCount: 0 },
      };
    }

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsedJson = JSON.parse(trimmed) as unknown;
        if (
          Array.isArray(parsedJson) ||
          (parsedJson && typeof parsedJson === 'object' && 'mcqs' in parsedJson)
        ) {
          return parseStructuredMcqBatchInput(parsedJson, existingQuestions);
        }
      } catch {
        // Fall back to flexible plain-text parser when input is not JSON
      }
    }

    return parseBulkMCQText(trimmed, existingQuestions);
  }

  let rawItems: unknown[] = [];
  if (Array.isArray(input)) {
    rawItems = input;
  } else if (input && typeof input === 'object' && 'mcqs' in input) {
    const maybeArray = (input as { mcqs?: unknown }).mcqs;
    if (Array.isArray(maybeArray)) {
      rawItems = maybeArray;
    }
  }

  if (rawItems.length === 0) {
    return {
      items: [],
      summary: { total: 0, validCount: 0, invalidCount: 0, duplicateCount: 0 },
    };
  }

  const existingNorm = new Set(existingQuestions.map(normalizeQuestionFingerprint).filter(Boolean));
  const seen = new Set<string>();

  const items: ParsedMCQCandidate[] = rawItems.map((entry, idx) => {
    const item = (entry && typeof entry === 'object' ? entry : {}) as IncomingMCQInput;
    const question = cleanString(item.question, 2000);
    const options = extractOptions(item.options);
    const correctOption = normalizeOptionKey(
      item.correctOption ?? item.correctAnswer ?? item.answer,
    );
    const explanation = cleanString(item.explanation, 1500);

    return validateMCQCandidate(
      {
        tempId: `mcq-batch-${idx + 1}`,
        order: idx + 1,
        question,
        options,
        correctOption,
        explanation,
      },
      seen,
      existingNorm,
    );
  });

  return revalidateMCQCandidates(items, existingQuestions);
}

export function chunkItems<T>(items: T[], chunkSize = UPLOAD_BATCH_CHUNK_SIZE): T[][] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export function mergeMcqsIdempotently(params: {
  existingMcqs: MCQItem[];
  incomingValidMcqs: Array<Pick<MCQItem, 'question' | 'options' | 'correctOption' | 'explanation'>>;
  mode: 'append' | 'replace';
  maxCount?: number;
  idFactory: (index: number, fingerprint: string) => string;
}): MergeMcqsReport {
  const {
    existingMcqs,
    incomingValidMcqs,
    mode,
    maxCount = MAX_MCQS_PER_TEST,
    idFactory,
  } = params;

  const baseMcqs: MCQItem[] =
    mode === 'append' ? existingMcqs.map((m) => ({ ...m })) : [];

  const seenFingerprints = new Set<string>(
    baseMcqs.map((m) => normalizeQuestionFingerprint(m.question)).filter(Boolean),
  );

  const addedItems: MCQItem[] = [];
  let skippedDuplicatesCount = 0;
  let skippedOverflowCount = 0;

  for (let i = 0; i < incomingValidMcqs.length; i++) {
    const raw = incomingValidMcqs[i];
    const question = raw.question.trim().slice(0, 2000);
    const fingerprint = normalizeQuestionFingerprint(question);

    if (!question || !fingerprint || seenFingerprints.has(fingerprint)) {
      skippedDuplicatesCount += 1;
      continue;
    }

    if (baseMcqs.length + addedItems.length >= maxCount) {
      skippedOverflowCount += 1;
      continue;
    }

    seenFingerprints.add(fingerprint);
    const nextOrder = baseMcqs.length + addedItems.length + 1;

    addedItems.push({
      id: idFactory(nextOrder, fingerprint),
      order: nextOrder,
      question,
      options: {
        A: raw.options.A.trim().slice(0, 500),
        B: raw.options.B.trim().slice(0, 500),
        C: raw.options.C.trim().slice(0, 500),
        D: raw.options.D.trim().slice(0, 500),
      },
      correctOption: raw.correctOption,
      explanation: (raw.explanation || '').trim().slice(0, 1500),
    });
  }

  const mergedMcqs = [...baseMcqs, ...addedItems]
    .slice(0, maxCount)
    .map((m, idx) => ({
      ...m,
      order: idx + 1,
    }));

  return {
    mergedMcqs,
    addedItems,
    addedCount: addedItems.length,
    skippedDuplicatesCount,
    skippedOverflowCount,
    totalCount: mergedMcqs.length,
  };
}
