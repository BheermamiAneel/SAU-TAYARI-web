import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpAuthError, verifyAdminRequest } from './authMiddleware';
import {
  fromFirestoreValue,
  toFirestoreValue,
  type LoadedTestBundle,
} from './firestoreRestClient';
import {
  clearServerUploadIdempotencyCache,
  handleAiMcqGenerate,
  handleServerMcqUpload,
  HttpRequestError,
} from './mcqUploadService';

function makeMockBundle(overrides: Partial<LoadedTestBundle> = {}): LoadedTestBundle {
  return {
    colName: 'mockTests',
    summaryDocPath: 'mockTests/mock-bio-1',
    summaryUpdateTime: '2026-11-20T00:00:00.000Z',
    summaryRawFields: {
      id: { stringValue: 'mock-bio-1' },
      kind: { stringValue: 'mock' },
      createdAt: { timestampValue: '2026-11-01T00:00:00.000Z' },
    },
    summaryData: {
      id: 'mock-bio-1',
      kind: 'mock',
      title: 'Biology Mock Test 1',
      category: 'Biology',
      description: 'Cell biology basics',
      durationMinutes: 100,
      displayOrder: 1,
      mcqCount: 1,
      isPublished: false,
      hasUnpublishedDraft: true,
    },
    draftDocPath: 'mockTests/mock-bio-1/content/draft',
    draftMcqs: [
      {
        id: 'mcq-existing-1',
        order: 1,
        question: 'Which organelle is called the powerhouse of the cell?',
        options: {
          A: 'Nucleus',
          B: 'Mitochondria',
          C: 'Ribosome',
          D: 'Golgi Body',
        },
        correctOption: 'B',
        explanation: 'Mitochondria synthesize ATP.',
      },
    ],
    draftMeta: {
      title: 'Biology Mock Test 1',
      category: 'Biology',
      description: 'Cell biology basics',
      durationMinutes: 100,
      displayOrder: 1,
    },
    ...overrides,
  };
}

function makePastPaperBundle(): LoadedTestBundle {
  return makeMockBundle({
    colName: 'pastPapers',
    summaryDocPath: 'pastPapers/past-2024',
    summaryRawFields: {
      id: { stringValue: 'past-2024' },
      kind: { stringValue: 'past_paper' },
      createdAt: { timestampValue: '2026-11-01T00:00:00.000Z' },
    },
    summaryData: {
      id: 'past-2024',
      kind: 'past_paper',
      title: 'SAU Past Paper 2024',
      category: 'Undergraduate Entry Test',
      description: 'Official morning shift paper',
      year: 2024,
      durationMinutes: 45,
      displayOrder: 1,
      mcqCount: 1,
      isPublished: false,
      hasUnpublishedDraft: true,
    },
    draftDocPath: 'pastPapers/past-2024/content/draft',
    draftMeta: {
      title: 'SAU Past Paper 2024',
      category: 'Undergraduate Entry Test',
      description: 'Official morning shift paper',
      year: 2024,
      durationMinutes: 45,
      displayOrder: 1,
    },
  });
}

function makeExpectedPaperBundle(): LoadedTestBundle {
  return makeMockBundle({
    colName: 'expectedPapers',
    summaryDocPath: 'expectedPapers/exp-2027-bio',
    summaryRawFields: {
      id: { stringValue: 'exp-2027-bio' },
      kind: { stringValue: 'expected_paper' },
      createdAt: { timestampValue: '2026-11-01T00:00:00.000Z' },
    },
    summaryData: {
      id: 'exp-2027-bio',
      kind: 'expected_paper',
      title: 'SAU Expected Paper Biology 2027',
      category: 'Expected Practice Paper',
      description: 'High-yield expected questions',
      durationMinutes: 50,
      displayOrder: 1,
      mcqCount: 1,
      isPublished: false,
      hasUnpublishedDraft: true,
    },
    draftDocPath: 'expectedPapers/exp-2027-bio/content/draft',
    draftMeta: {
      title: 'SAU Expected Paper Biology 2027',
      category: 'Expected Practice Paper',
      description: 'High-yield expected questions',
      durationMinutes: 50,
      displayOrder: 1,
    },
  });
}

test('verifyAdminRequest enforces missing/invalid tokens and verified admin email policy', async () => {
  await assert.rejects(
    () => verifyAdminRequest(undefined),
    (err: unknown) => err instanceof HttpAuthError && err.status === 401,
  );

  await assert.rejects(
    () => verifyAdminRequest('Basic abc'),
    (err: unknown) => err instanceof HttpAuthError && err.status === 401,
  );

  await assert.rejects(
    () =>
      verifyAdminRequest('Bearer bad-token', async () => {
        throw new Error('expired');
      }),
    (err: unknown) => err instanceof HttpAuthError && err.status === 401,
  );

  await assert.rejects(
    () =>
      verifyAdminRequest('Bearer student-token', async () => ({
        uid: 'stu-1',
        email: 'student@sau.edu.pk',
        email_verified: true,
      })),
    (err: unknown) => err instanceof HttpAuthError && err.status === 403,
  );

  await assert.rejects(
    () =>
      verifyAdminRequest('Bearer unverified-admin', async () => ({
        uid: 'adm-1',
        email: 'aneelbheermani@gmail.com',
        email_verified: false,
      })),
    (err: unknown) => err instanceof HttpAuthError && err.status === 403,
  );

  const verified = await verifyAdminRequest('Bearer valid-admin', async () => ({
    uid: 'adm-1',
    email: 'AneelBheermani@gmail.com',
    email_verified: true,
  }));
  assert.equal(verified.uid, 'adm-1');
  assert.equal(verified.email, 'aneelbheermani@gmail.com');
  assert.equal(verified.emailVerified, true);
  assert.equal(verified.idToken, 'valid-admin');
});

test('Firestore REST value encoding/decoding preserves maps, arrays, integers, and booleans', () => {
  const sample = {
    order: 1,
    question: 'What is pH of pure water?',
    options: { A: '5', B: '7', C: '9', D: '14' },
    correctOption: 'B',
    active: true,
  };
  const encoded = toFirestoreValue(sample);
  const decoded = fromFirestoreValue(encoded);
  assert.deepEqual(decoded, sample);
});

test('handleServerMcqUpload enforces 100-MCQ Mock publish rule, allows partial Draft saves, and publishes 100-MCQ Mocks & Past Papers', async () => {
  clearServerUploadIdempotencyCache();
  const admin = {
    uid: 'adm-1',
    email: 'aneelbheermani@gmail.com',
    emailVerified: true,
    idToken: 'tok-123',
  };

  await assert.rejects(
    () =>
      handleServerMcqUpload({
        admin,
        body: { testId: 'bad id with spaces', testKind: 'mock', mcqs: [] },
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 400,
  );

  await assert.rejects(
    () =>
      handleServerMcqUpload({
        admin,
        body: { testId: 'missing-test', testKind: 'mock', mcqs: [] },
        deps: { loadBundle: async () => null },
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 404,
  );

  // Build 30 new valid MCQs + 1 duplicate of existing + 1 invalid (missing option D)
  const partialIncoming = [
    {
      question: 'Which organelle is called the powerhouse of the cell?',
      options: { A: 'Nucleus', B: 'Mitochondria', C: 'Ribosome', D: 'Golgi' },
      correctOption: 'B',
      explanation: 'Duplicate of existing question.',
    },
    {
      question: 'Incomplete MCQ missing option D?',
      options: { A: 'One', B: 'Two', C: 'Three', D: '' },
      correctOption: 'A',
      explanation: 'Missing D.',
    },
    ...Array.from({ length: 30 }, (_, idx) => ({
      question: `SAU Biology Question #${idx + 1}: Which nutrient supports leaf growth?`,
      options: { A: 'Nitrogen', B: 'Helium', C: 'Neon', D: 'Argon' },
      correctOption: 'A',
      explanation: 'Nitrogen is essential for chlorophyll and amino acids.',
    })),
  ];

  // Attempting to publish an incomplete Mock Test (<100 MCQs) MUST fail cleanly with 400
  await assert.rejects(
    () =>
      handleServerMcqUpload({
        admin,
        body: {
          testId: 'mock-bio-1',
          testKind: 'mock',
          mode: 'append',
          publishNow: true,
          idempotencyKey: 'mock-incomplete-pub',
          mcqs: partialIncoming.slice(2),
        },
        deps: {
          loadBundle: async () => makeMockBundle(),
          commitBatch: async () => {
            throw new Error('Should not commit when Mock Test has <100 MCQs with publishNow=true');
          },
        },
      }),
    (err: unknown) =>
      err instanceof HttpRequestError &&
      err.status === 400 &&
      /100 valid MCQs/i.test(err.message),
  );

  // Saving the same partial Mock Test batch as Draft MUST succeed across chunked batches
  const draftCommittedCalls: Array<{ count: number; publishNow: boolean }> = [];
  const bundle = makeMockBundle();

  const draftReport = await handleServerMcqUpload({
    admin,
    body: {
      testId: 'mock-bio-1',
      testKind: 'mock',
      mode: 'append',
      publishNow: false,
      idempotencyKey: 'batch-key-draft-001',
      mcqs: partialIncoming,
    },
    deps: {
      loadBundle: async () => bundle,
      commitBatch: async ({ mcqs, publishNow }) => {
        draftCommittedCalls.push({ count: mcqs.length, publishNow });
        return { updateTime: `2026-11-20T00:00:0${draftCommittedCalls.length}.000Z` };
      },
    },
  });

  assert.equal(draftReport.success, true);
  assert.equal(draftReport.idempotentReplay, false);
  assert.equal(draftReport.receivedCount, 32);
  assert.equal(draftReport.validCount, 30);
  assert.equal(draftReport.invalidCount, 1);
  assert.equal(draftReport.skippedDuplicatesCount, 1);
  assert.equal(draftReport.addedCount, 30);
  assert.equal(draftReport.totalMcqsInTest, 31); // 1 existing + 30 new
  assert.equal(draftReport.batchesCommitted, 2); // chunk size 25 => 25 + 5
  assert.equal(draftReport.published, false);
  assert.equal(draftReport.saveStatus, 'Draft Saved');
  assert.equal(draftReport.publishStatus, 'Draft Only (Hidden from Students)');
  assert.equal(draftReport.collectionPath, 'mockTests/mock-bio-1/content/draft');
  assert.deepEqual(draftCommittedCalls, [
    { count: 26, publishNow: false },
    { count: 31, publishNow: false },
  ]);

  // Replay with same idempotencyKey must NOT commit again
  const replayReport = await handleServerMcqUpload({
    admin,
    body: {
      testId: 'mock-bio-1',
      testKind: 'mock',
      mode: 'append',
      publishNow: false,
      idempotencyKey: 'batch-key-draft-001',
      mcqs: partialIncoming,
    },
    deps: {
      loadBundle: async () => {
        throw new Error('Should not reload on idempotent replay');
      },
      commitBatch: async () => {
        throw new Error('Should not recommit on idempotent replay');
      },
    },
  });

  assert.equal(replayReport.idempotentReplay, true);
  assert.equal(replayReport.addedCount, 30);

  // Publishing a complete 100-MCQ Mock Test succeeds across 4 chunks
  const full100 = Array.from({ length: 100 }, (_, idx) => ({
    question: `SAU Full Mock Q${idx + 1}: Which element is macronutrient #${idx + 1}?`,
    options: { A: 'Nitrogen', B: 'Argon', C: 'Neon', D: 'Xenon' },
    correctOption: 'A',
    explanation: 'Essential plant nutrient.',
  }));
  const mock100Calls: Array<{ count: number; publishNow: boolean }> = [];
  const fullMockReport = await handleServerMcqUpload({
    admin,
    body: {
      testId: 'mock-bio-1',
      testKind: 'mock',
      mode: 'replace',
      publishNow: true,
      idempotencyKey: 'mock-full-100',
      mcqs: full100,
    },
    deps: {
      loadBundle: async () => makeMockBundle(),
      commitBatch: async ({ mcqs, publishNow }) => {
        mock100Calls.push({ count: mcqs.length, publishNow });
        return { updateTime: '2026-11-20T00:02:00.000Z' };
      },
    },
  });

  assert.equal(fullMockReport.success, true);
  assert.equal(fullMockReport.totalMcqsInTest, 100);
  assert.equal(fullMockReport.batchesCommitted, 4);
  assert.equal(fullMockReport.published, true);
  assert.equal(fullMockReport.saveStatus, 'Saved to Firestore');
  assert.equal(fullMockReport.publishStatus, 'Published (Live for Students)');
  assert.equal(fullMockReport.collectionPath, 'mockTests/mock-bio-1/content/published');
  assert.deepEqual(mock100Calls, [
    { count: 25, publishNow: false },
    { count: 50, publishNow: false },
    { count: 75, publishNow: false },
    { count: 100, publishNow: true },
  ]);

  // Past Paper publishes cleanly with flexible count (<100 valid MCQs)
  const paperReport = await handleServerMcqUpload({
    admin,
    body: {
      testId: 'past-2024',
      testKind: 'past_paper',
      mode: 'append',
      publishNow: true,
      idempotencyKey: 'past-paper-pub-001',
      mcqs: partialIncoming.slice(2), // 30 clean valid MCQs
    },
    deps: {
      loadBundle: async () => makePastPaperBundle(),
      commitBatch: async () => ({ updateTime: '2026-11-20T00:03:00.000Z' }),
    },
  });
  assert.equal(paperReport.success, true);
  assert.equal(paperReport.published, true);
  assert.equal(paperReport.totalMcqsInTest, 31);
  assert.equal(paperReport.testSubjectCategory, 'Undergraduate Entry Test');
  assert.equal(paperReport.collectionPath, 'pastPapers/past-2024/content/published');
});

test('handleAiMcqGenerate validates Gemini JSON, detects duplicates, and optionally auto-uploads', async () => {
  clearServerUploadIdempotencyCache();
  const admin = {
    uid: 'adm-1',
    email: 'aneelbheermani@gmail.com',
    emailVerified: true,
    idToken: 'tok-123',
  };
  const bundle = makeMockBundle();
  let committed = false;

  const result = await handleAiMcqGenerate({
    admin,
    body: {
      testId: 'mock-bio-1',
      testKind: 'mock',
      prompt: 'Generate 2 Sindh irrigation and cell biology MCQs',
      count: 2,
      difficulty: 'medium',
      autoUpload: true,
      publishNow: false,
      idempotencyKey: 'ai-gen-001',
    },
    deps: {
      loadBundle: async () => bundle,
      commitBatch: async ({ mcqs }) => {
        committed = true;
        assert.equal(mcqs.length, 2);
        return { updateTime: '2026-11-20T00:01:00.000Z' };
      },
      generateJson: async () =>
        JSON.stringify({
          assistantMessage: 'Generated 2 MCQs (1 duplicate skipped, 1 new).',
          mcqs: [
            {
              question: 'Which organelle is called the powerhouse of the cell?',
              options: { A: 'Nucleus', B: 'Mitochondria', C: 'Ribosome', D: 'Golgi Body' },
              correctOption: 'B',
              explanation: 'Already in test.',
            },
            {
              question: 'Which barrage feeds the Rohri Canal in Sindh?',
              options: { A: 'Kotri', B: 'Sukkur', C: 'Guddu', D: 'Taunsa' },
              correctOption: 'B',
              explanation: 'Rohri Canal originates from Sukkur Barrage.',
            },
          ],
        }),
    },
  });

  assert.equal(committed, true);
  assert.equal(result.parsed.summary.total, 2);
  assert.equal(result.parsed.summary.validCount, 1);
  assert.equal(result.parsed.summary.duplicateCount, 1);
  assert.ok(result.uploadReport);
  assert.equal(result.uploadReport.addedCount, 1);
  assert.equal(result.uploadReport.skippedDuplicatesCount, 1);
  assert.equal(result.uploadReport.collectionPath, 'mockTests/mock-bio-1/content/draft');
});

test('Expected Papers upload and publish to expectedPapers collection via server & AI services', async () => {
  clearServerUploadIdempotencyCache();
  const admin = {
    uid: 'adm-1',
    email: 'aneelbheermani@gmail.com',
    emailVerified: true,
    idToken: 'tok-123',
  };

  const expectedUpload = await handleServerMcqUpload({
    admin,
    body: {
      testId: 'exp-2027-bio',
      testKind: 'expected_paper',
      mode: 'append',
      publishNow: true,
      idempotencyKey: 'expected-pub-001',
      mcqs: [
        {
          question: 'Which crop is commonly referred to as Silver Fiber in Sindh?',
          options: { A: 'Wheat', B: 'Cotton', C: 'Rice', D: 'Sugarcane' },
          correctOption: 'B',
          explanation: 'Cotton is widely known as Silver Fiber.',
        },
      ],
    },
    deps: {
      loadBundle: async () => makeExpectedPaperBundle(),
      commitBatch: async () => ({ updateTime: '2026-11-29T00:00:00.000Z' }),
    },
  });

  assert.equal(expectedUpload.success, true);
  assert.equal(expectedUpload.published, true);
  assert.equal(expectedUpload.totalMcqsInTest, 2);
  assert.equal(expectedUpload.collectionPath, 'expectedPapers/exp-2027-bio/content/published');

  const expectedAi = await handleAiMcqGenerate({
    admin,
    body: {
      testId: 'exp-2027-bio',
      testKind: 'expected_paper',
      prompt: 'Generate 1 expected SAU horticulture MCQ',
      count: 1,
      difficulty: 'medium',
      autoUpload: true,
      publishNow: false,
      idempotencyKey: 'expected-ai-001',
    },
    deps: {
      loadBundle: async () => makeExpectedPaperBundle(),
      commitBatch: async () => ({ updateTime: '2026-11-29T00:01:00.000Z' }),
      generateJson: async () =>
        JSON.stringify({
          assistantMessage: 'Generated 1 MCQ.',
          mcqs: [
            {
              question: 'Which city in Sindh is most famous for Sindhri mangoes?',
              options: { A: 'Mirpurkhas', B: 'Thatta', C: 'Jacobabad', D: 'Ghotki' },
              correctOption: 'A',
              explanation: 'Mirpurkhas is renowned for Sindhri mangoes.',
            },
          ],
        }),
    },
  });

  assert.equal(expectedAi.parsed.summary.validCount, 1);
  assert.equal(expectedAi.uploadReport?.collectionPath, 'expectedPapers/exp-2027-bio/content/draft');
});
