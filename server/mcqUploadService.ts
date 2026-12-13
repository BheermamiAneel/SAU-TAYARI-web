import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';
import {
  chunkItems,
  mergeMcqsIdempotently,
  parseStructuredMcqBatchInput,
  UPLOAD_BATCH_CHUNK_SIZE,
  type UploadReport,
} from '../src/shared/mcqBatch';
import {
  getMaxMcqsForKind,
  getTestKindLabel,
  resolveTestDurationMinutes,
  validateTestPublishReadiness,
} from '../src/shared/testRules';
import type { ParseMCQResult } from '../src/shared/mcqParser';
import type { MCQItem, TestKind } from '../src/shared/types';
import type { VerifiedAdminContext } from './authMiddleware';
import {
  commitMcqBatchViaRest,
  loadTestBundleViaRest,
  type LoadedTestBundle,
} from './firestoreRestClient';

export class HttpRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ServerMcqUploadDeps {
  loadBundle?: typeof loadTestBundleViaRest;
  commitBatch?: typeof commitMcqBatchViaRest;
}

export interface ServerAiGenerateDeps {
  loadBundle?: typeof loadTestBundleViaRest;
  commitBatch?: typeof commitMcqBatchViaRest;
  generateJson?: (promptPayload: {
    systemInstruction: string;
    userPrompt: string;
  }) => Promise<string>;
}

interface CachedUploadEntry {
  report: UploadReport;
  expiresAt: number;
}

const IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_SIZE = 200;
const uploadIdempotencyCache = new Map<string, CachedUploadEntry>();

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function cleanIdempotencyKey(raw: unknown): string {
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 96);
    if (cleaned.length >= 4) return cleaned;
  }
  return `srv-${crypto.randomUUID().slice(0, 12)}`;
}

function getCachedReport(cacheKey: string): UploadReport | null {
  const entry = uploadIdempotencyCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    uploadIdempotencyCache.delete(cacheKey);
    return null;
  }
  return {
    ...entry.report,
    idempotentReplay: true,
    message: `Idempotent replay: already committed ${entry.report.addedCount} MCQ(s) for key ${entry.report.idempotencyKey}.`,
  };
}

function setCachedReport(cacheKey: string, report: UploadReport): void {
  if (uploadIdempotencyCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = uploadIdempotencyCache.keys().next().value;
    if (oldestKey) uploadIdempotencyCache.delete(oldestKey);
  }
  uploadIdempotencyCache.set(cacheKey, {
    report,
    expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
  });
}

export function clearServerUploadIdempotencyCache(): void {
  uploadIdempotencyCache.clear();
}

function resolveMcqInput(body: Record<string, unknown>): unknown {
  if ('mcqs' in body && body.mcqs !== undefined) return body.mcqs;
  if ('rawText' in body && typeof body.rawText === 'string') return body.rawText;
  if ('items' in body && body.items !== undefined) return body.items;
  return [];
}

function buildStableMcqId(prefix = 'mcq'): string {
  return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export async function handleServerMcqUpload(params: {
  admin: VerifiedAdminContext;
  body: unknown;
  deps?: ServerMcqUploadDeps;
}): Promise<UploadReport> {
  const { admin, body, deps } = params;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpRequestError(400, 'Request body must be a JSON object.');
  }

  const payload = body as Record<string, unknown>;
  const testId = typeof payload.testId === 'string' ? payload.testId.trim() : '';
  if (!VALID_ID_RE.test(testId)) {
    throw new HttpRequestError(400, 'A valid target testId is required.');
  }

  const testKind: TestKind =
    payload.testKind === 'past_paper'
      ? 'past_paper'
      : payload.testKind === 'expected_paper'
        ? 'expected_paper'
        : payload.testKind === 'mock'
          ? 'mock'
          : (() => {
              throw new HttpRequestError(
                400,
                'testKind must be "mock", "past_paper", or "expected_paper".',
              );
            })();

  const mode: 'append' | 'replace' = payload.mode === 'replace' ? 'replace' : 'append';
  const publishNow = payload.publishNow === true;
  const idempotencyKey = cleanIdempotencyKey(payload.idempotencyKey);

  const cacheKey = `${admin.uid}:${testKind}:${testId}:${mode}:${publishNow ? 'pub' : 'draft'}:${idempotencyKey}`;
  const cached = getCachedReport(cacheKey);
  if (cached) {
    return cached;
  }

  const loadBundle = deps?.loadBundle ?? loadTestBundleViaRest;
  const commitBatch = deps?.commitBatch ?? commitMcqBatchViaRest;

  const bundle = await loadBundle({
    testId,
    testKind,
    idToken: admin.idToken,
  });

  if (!bundle) {
    throw new HttpRequestError(
      404,
      `Target ${getTestKindLabel(testKind)} (${testId}) was not found.`,
    );
  }

  const existingMcqs = mode === 'append' ? bundle.draftMcqs : [];
  const existingQuestions = existingMcqs.map((m) => m.question);
  const rawInput = resolveMcqInput(payload);
  const parsed = parseStructuredMcqBatchInput(rawInput, existingQuestions);

  if (parsed.items.length === 0) {
    throw new HttpRequestError(
      400,
      'No MCQs found in request payload. Provide a non-empty mcqs array or rawText.',
    );
  }

  const validCandidates = parsed.items.filter((item) => item.isValid);
  const duplicateCandidates = parsed.items.filter(
    (item) =>
      !item.isValid &&
      item.issues.length === 1 &&
      item.issues[0] === 'duplicate_question',
  );
  const invalidCandidates = parsed.items.filter(
    (item) =>
      !item.isValid &&
      !(item.issues.length === 1 && item.issues[0] === 'duplicate_question'),
  );

  const maxForKind = getMaxMcqsForKind(testKind);
  const merge = mergeMcqsIdempotently({
    existingMcqs,
    incomingValidMcqs: validCandidates.map((c) => ({
      question: c.question,
      options: c.options,
      correctOption: c.correctOption as MCQItem['correctOption'],
      explanation: c.explanation,
    })),
    mode,
    maxCount: maxForKind,
    idFactory: () => buildStableMcqId('mcq'),
  });

  if (publishNow) {
    if (invalidCandidates.length > 0) {
      throw new HttpRequestError(
        400,
        `Cannot publish while ${invalidCandidates.length} uploaded MCQ(s) have validation errors. Fix all errors or save as Draft first.`,
      );
    }
    const readiness = validateTestPublishReadiness({
      kind: testKind,
      title: bundle.draftMeta.title,
      durationMinutes: resolveTestDurationMinutes(testKind, bundle.draftMeta.durationMinutes),
      mcqs: merge.mergedMcqs,
    });
    if (!readiness.canPublish) {
      throw new HttpRequestError(400, readiness.reason || 'Test is not ready to publish.');
    }
  }

  let batchesCommitted = 0;
  let currentBundle: LoadedTestBundle = bundle;

  if (merge.addedCount > 0) {
    const chunks = chunkItems(merge.addedItems, UPLOAD_BATCH_CHUNK_SIZE);
    let cumulativeMcqs: MCQItem[] =
      mode === 'append' ? existingMcqs.map((m) => ({ ...m })) : [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const isLastChunk = i === chunks.length - 1;
      cumulativeMcqs = [...cumulativeMcqs, ...chunk].map((m, idx) => ({
        ...m,
        order: idx + 1,
      }));

      const commitRes = await commitBatch({
        bundle: currentBundle,
        testKind,
        mcqs: cumulativeMcqs,
        publishNow: isLastChunk ? publishNow : false,
        idToken: admin.idToken,
      });

      batchesCommitted += 1;
      currentBundle = {
        ...currentBundle,
        summaryUpdateTime: commitRes.updateTime || currentBundle.summaryUpdateTime,
        summaryData: {
          ...currentBundle.summaryData,
          isPublished: isLastChunk && publishNow ? true : currentBundle.summaryData.isPublished,
          mcqCount:
            (isLastChunk && publishNow) || !currentBundle.summaryData.isPublished
              ? cumulativeMcqs.length
              : currentBundle.summaryData.mcqCount,
        },
      };
    }
  } else if (
    publishNow &&
    !bundle.summaryData.isPublished &&
    bundle.draftMcqs.length > 0
  ) {
    await commitBatch({
      bundle: currentBundle,
      testKind,
      mcqs: bundle.draftMcqs,
      publishNow: true,
      idToken: admin.idToken,
    });
    batchesCommitted = 1;
  }

  const finalPublished = publishNow ? true : Boolean(bundle.summaryData.isPublished);
  const collectionPath = `${bundle.colName}/${testId}/content/${publishNow ? 'published' : 'draft'}`;
  const skippedDuplicatesCount = duplicateCandidates.length + merge.skippedDuplicatesCount;

  const message =
    merge.addedCount > 0
      ? `Uploaded ${merge.addedCount} MCQ(s) to "${bundle.draftMeta.title}" across ${batchesCommitted} batch(es)${publishNow ? ' and published for students' : ' (saved permanently in draft)'}.`
      : skippedDuplicatesCount > 0 && invalidCandidates.length === 0
        ? `No new MCQs added (${skippedDuplicatesCount} duplicate question(s) skipped).`
        : 'No valid MCQs were added. Review validation issues and retry.';

  const report: UploadReport = {
    success: merge.addedCount > 0 || (batchesCommitted > 0 && publishNow),
    source: 'ai_studio_server',
    idempotencyKey,
    idempotentReplay: false,
    testId,
    testKind,
    testTitle: bundle.draftMeta.title,
    testSubjectCategory: bundle.draftMeta.category,
    collectionPath,
    mode,
    published: finalPublished,
    saveStatus: batchesCommitted > 0 ? (publishNow ? 'Saved to Firestore' : 'Draft Saved') : 'Saved to Firestore',
    publishStatus: finalPublished ? 'Published (Live for Students)' : 'Draft Only (Hidden from Students)',
    receivedCount: parsed.items.length,
    validCount: validCandidates.length,
    invalidCount: invalidCandidates.length,
    addedCount: merge.addedCount,
    skippedDuplicatesCount,
    skippedOverflowCount: merge.skippedOverflowCount,
    batchesCommitted,
    totalMcqsInTest: merge.totalCount,
    invalidItems: invalidCandidates.slice(0, 25).map((item) => ({
      index: item.order,
      question: item.question.slice(0, 120) || '(Empty question)',
      issues: item.issueMessages,
    })),
    message,
  };

  if (report.success || batchesCommitted > 0) {
    setCachedReport(cacheKey, report);
  }

  return report;
}

export interface AiChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiMcqGenerateResult {
  assistantMessage: string;
  parsed: ParseMCQResult;
  uploadReport?: UploadReport;
  model: string;
}

const GEMINI_MCQ_MODEL = 'gemini-4-hydrogen';

async function defaultGenerateJsonWithGemini(promptPayload: {
  systemInstruction: string;
  userPrompt: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpRequestError(
      503,
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio Settings > Secrets to generate MCQs with Gemini.',
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const response = await ai.models.generateContent({
    model: GEMINI_MCQ_MODEL,
    contents: promptPayload.userPrompt,
    config: {
      systemInstruction: promptPayload.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assistantMessage: {
            type: Type.STRING,
            description: 'Short helpful summary of the generated MCQ batch for the administrator.',
          },
          mcqs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.OBJECT,
                  properties: {
                    A: { type: Type.STRING },
                    B: { type: Type.STRING },
                    C: { type: Type.STRING },
                    D: { type: Type.STRING },
                  },
                  required: ['A', 'B', 'C', 'D'],
                },
                correctOption: {
                  type: Type.STRING,
                  enum: ['A', 'B', 'C', 'D'],
                },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctOption', 'explanation'],
            },
          },
        },
        required: ['assistantMessage', 'mcqs'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new HttpRequestError(502, 'Gemini returned an empty response. Please retry.');
  }
  return text;
}

export async function handleAiMcqGenerate(params: {
  admin: VerifiedAdminContext;
  body: unknown;
  deps?: ServerAiGenerateDeps;
}): Promise<AiMcqGenerateResult> {
  const { admin, body, deps } = params;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpRequestError(400, 'Request body must be a JSON object.');
  }

  const payload = body as Record<string, unknown>;
  const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  if (prompt.length < 3 || prompt.length > 4000) {
    throw new HttpRequestError(
      400,
      'Please enter a topic or instruction between 3 and 4000 characters.',
    );
  }

  const requestedCount = Math.max(
    1,
    Math.min(30, Math.round(Number(payload.count || 5) || 5)),
  );
  const difficulty =
    payload.difficulty === 'easy' || payload.difficulty === 'hard'
      ? payload.difficulty
      : 'medium';

  const testId = typeof payload.testId === 'string' ? payload.testId.trim() : '';
  const testKind: TestKind | undefined =
    payload.testKind === 'past_paper'
      ? 'past_paper'
      : payload.testKind === 'expected_paper'
        ? 'expected_paper'
        : payload.testKind === 'mock'
          ? 'mock'
          : undefined;
  const mode: 'append' | 'replace' = payload.mode === 'replace' ? 'replace' : 'append';
  const publishNow = payload.publishNow === true;
  const autoUpload = payload.autoUpload === true;

  if (autoUpload && (!VALID_ID_RE.test(testId) || !testKind)) {
    throw new HttpRequestError(
      400,
      'Target testId and testKind are required when autoUpload is enabled.',
    );
  }

  const loadBundle = deps?.loadBundle ?? loadTestBundleViaRest;
  let existingQuestions: string[] = [];
  let resolvedTestTitle = typeof payload.testTitle === 'string' ? payload.testTitle.trim() : '';
  let resolvedTestCategory =
    typeof payload.testCategory === 'string' ? payload.testCategory.trim() : '';

  if (VALID_ID_RE.test(testId) && testKind) {
    const bundle = await loadBundle({
      testId,
      testKind,
      idToken: admin.idToken,
    });
    if (!bundle) {
      throw new HttpRequestError(
        404,
        `Target ${getTestKindLabel(testKind)} (${testId}) was not found.`,
      );
    }
    resolvedTestTitle = bundle.draftMeta.title;
    resolvedTestCategory = bundle.draftMeta.category;
    if (mode === 'append') {
      existingQuestions = bundle.draftMcqs.map((m) => m.question);
    }
  }

  const historyMessages: AiChatMessageInput[] = Array.isArray(payload.messages)
    ? payload.messages
        .filter(
          (m): m is AiChatMessageInput =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as AiChatMessageInput).role === 'user' ||
              (m as AiChatMessageInput).role === 'assistant') &&
            typeof (m as AiChatMessageInput).content === 'string',
        )
        .slice(-8)
    : [];

  const systemInstruction = [
    'You are an expert Sindh Agriculture University (SAU) Tandojam entry test MCQ author.',
    'Generate factually accurate, unambiguous single-best-answer multiple-choice questions for undergraduate/postgraduate SAU entry test preparation.',
    'Every MCQ MUST include 4 distinct options (A, B, C, D), one verified correctOption ("A", "B", "C", or "D"), and a concise 1-2 sentence explanation.',
    'Never repeat any existing question stem provided in the context.',
    'Return ONLY valid JSON matching the requested schema.',
  ].join(' ');

  const contextLines: string[] = [
    `Target Test: ${resolvedTestTitle || 'SAU Entry Test'} (${resolvedTestCategory || 'General'})`,
    `Requested Count: ${requestedCount} MCQs`,
    `Difficulty: ${difficulty}`,
  ];

  if (existingQuestions.length > 0) {
    const stems = existingQuestions.slice(-50).map((q, idx) => `${idx + 1}. ${q.slice(0, 140)}`);
    contextLines.push(`Existing Questions to AVOID repeating:\n${stems.join('\n')}`);
  }

  if (historyMessages.length > 0) {
    const convo = historyMessages
      .map((m) => `${m.role === 'user' ? 'Admin' : 'Assistant'}: ${m.content.slice(0, 600)}`)
      .join('\n');
    contextLines.push(`Recent Chat Context:\n${convo}`);
  }

  contextLines.push(`Current Admin Request:\n${prompt}`);

  const generateJson = deps?.generateJson ?? defaultGenerateJsonWithGemini;
  const rawJson = await generateJson({
    systemInstruction,
    userPrompt: contextLines.join('\n\n'),
  });

  let parsedOutput: { assistantMessage?: unknown; mcqs?: unknown };
  try {
    parsedOutput = JSON.parse(rawJson) as { assistantMessage?: unknown; mcqs?: unknown };
  } catch {
    throw new HttpRequestError(502, 'Gemini output was not valid JSON. Please retry.');
  }

  const parsed = parseStructuredMcqBatchInput(parsedOutput.mcqs ?? parsedOutput, existingQuestions);
  if (parsed.items.length === 0) {
    throw new HttpRequestError(
      502,
      'Gemini did not return any structured MCQs. Refine your prompt and try again.',
    );
  }

  const assistantMessage =
    typeof parsedOutput.assistantMessage === 'string' && parsedOutput.assistantMessage.trim()
      ? parsedOutput.assistantMessage.trim()
      : `Generated ${parsed.summary.total} MCQ(s) (${parsed.summary.validCount} valid).`;

  let uploadReport: UploadReport | undefined;
  if (autoUpload && testId && testKind) {
    uploadReport = await handleServerMcqUpload({
      admin,
      body: {
        testId,
        testKind,
        mode,
        publishNow,
        idempotencyKey: payload.idempotencyKey,
        mcqs: parsedOutput.mcqs ?? [],
      },
      deps: {
        loadBundle,
        commitBatch: deps?.commitBatch,
      },
    });
  }

  return {
    assistantMessage,
    parsed,
    uploadReport,
    model: GEMINI_MCQ_MODEL,
  };
}
