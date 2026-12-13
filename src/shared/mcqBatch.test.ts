import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkItems,
  MAX_MCQS_PER_TEST,
  mergeMcqsIdempotently,
  parseStructuredMcqBatchInput,
} from './mcqBatch';
import type { MCQItem } from './types';

test('parses structured JSON MCQ arrays and normalizes answer aliases', () => {
  const result = parseStructuredMcqBatchInput([
    {
      question: 'Which crop is a Rabi crop in Sindh?',
      options: { A: 'Cotton', B: 'Wheat', C: 'Rice', D: 'Sugarcane' },
      correctAnswer: 'b)',
      explanation: 'Wheat is sown in winter (Rabi season).',
    },
    {
      question: 'Invalid MCQ missing option D',
      options: { A: 'One', B: 'Two', C: 'Three', D: '' },
      correctOption: 'A',
      explanation: '',
    },
  ]);

  assert.equal(result.summary.total, 2);
  assert.equal(result.summary.validCount, 1);
  assert.equal(result.summary.invalidCount, 1);
  assert.equal(result.items[0].correctOption, 'B');
  assert.equal(result.items[1].issues.includes('missing_options'), true);
});

test('parses JSON strings cleanly and falls back to plain text parser when not JSON', () => {
  const jsonPayload = JSON.stringify({
    mcqs: [
      {
        question: 'Where is SAU situated?',
        options: { A: 'Tandojam', B: 'Sukkur', C: 'Thatta', D: 'Dadu' },
        correctOption: 'A',
        explanation: 'SAU main campus is in Tandojam.',
      },
    ],
  });
  const jsonRes = parseStructuredMcqBatchInput(jsonPayload);
  assert.equal(jsonRes.summary.validCount, 1);
  assert.equal(jsonRes.items[0].options.A, 'Tandojam');

  const textRes = parseStructuredMcqBatchInput(
    'Q1. What is the SI unit of force?\nA. Joule\nB. Newton\nC. Watt\nD. Pascal\nCorrect: B',
  );
  assert.equal(textRes.summary.validCount, 1);
  assert.equal(textRes.items[0].correctOption, 'B');
});

test('mergeMcqsIdempotently skips duplicates across retries in append mode', () => {
  const existing: MCQItem[] = [
    {
      id: 'mcq-1',
      order: 1,
      question: 'Which organelle is the powerhouse of the cell?',
      options: { A: 'Nucleus', B: 'Mitochondria', C: 'Ribosome', D: 'Golgi' },
      correctOption: 'B',
      explanation: 'ATP production.',
    },
  ];

  const incoming = [
    {
      question: 'Which organelle is the powerhouse of the cell?!',
      options: { A: 'Nucleus', B: 'Mitochondria', C: 'Ribosome', D: 'Golgi' },
      correctOption: 'B' as const,
      explanation: 'Duplicate with punctuation difference.',
    },
    {
      question: 'Which gas makes up 78% of the atmosphere?',
      options: { A: 'Oxygen', B: 'Carbon dioxide', C: 'Nitrogen', D: 'Argon' },
      correctOption: 'C' as const,
      explanation: 'Nitrogen is ~78%.',
    },
    {
      question: 'Which gas makes up 78% of the atmosphere?',
      options: { A: 'Oxygen', B: 'Carbon dioxide', C: 'Nitrogen', D: 'Argon' },
      correctOption: 'C' as const,
      explanation: 'Intra-batch duplicate.',
    },
  ];

  const firstRun = mergeMcqsIdempotently({
    existingMcqs: existing,
    incomingValidMcqs: incoming,
    mode: 'append',
    idFactory: (idx) => `mcq-gen-${idx}`,
  });

  assert.equal(firstRun.addedCount, 1);
  assert.equal(firstRun.skippedDuplicatesCount, 2);
  assert.equal(firstRun.totalCount, 2);
  assert.equal(firstRun.mergedMcqs[1].order, 2);

  // Replaying exact same batch is idempotent
  const secondRun = mergeMcqsIdempotently({
    existingMcqs: firstRun.mergedMcqs,
    incomingValidMcqs: incoming,
    mode: 'append',
    idFactory: (idx) => `mcq-gen-${idx}`,
  });

  assert.equal(secondRun.addedCount, 0);
  assert.equal(secondRun.skippedDuplicatesCount, 3);
  assert.equal(secondRun.totalCount, 2);
});

test('mergeMcqsIdempotently respects 250 MCQ maximum and replace mode', () => {
  const incoming = Array.from({ length: MAX_MCQS_PER_TEST + 5 }, (_, idx) => ({
    question: `Sample unique SAU question number ${idx + 1}`,
    options: { A: 'Opt A', B: 'Opt B', C: 'Opt C', D: 'Opt D' },
    correctOption: 'A' as const,
    explanation: '',
  }));

  const merged = mergeMcqsIdempotently({
    existingMcqs: [],
    incomingValidMcqs: incoming,
    mode: 'replace',
    idFactory: (idx) => `mcq-${idx}`,
  });

  assert.equal(merged.addedCount, MAX_MCQS_PER_TEST);
  assert.equal(merged.skippedOverflowCount, 5);
  assert.equal(merged.totalCount, MAX_MCQS_PER_TEST);
});

test('chunkItems splits batches into safe deterministic chunks', () => {
  const chunks = chunkItems([1, 2, 3, 4, 5, 6, 7], 3);
  assert.deepEqual(chunks, [[1, 2, 3], [4, 5, 6], [7]]);
});
