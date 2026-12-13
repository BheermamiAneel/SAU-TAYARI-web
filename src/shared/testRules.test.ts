import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAdminTestStatus,
  getMaxMcqsForKind,
  getTestKindLabel,
  MOCK_TEST_FIXED_DURATION_MINUTES,
  MOCK_TEST_REQUIRED_MCQS,
  resolveTestDurationMinutes,
  validateTestPublishReadiness,
} from './testRules';
import type { MCQItem } from './types';

function makeValidMcq(index: number): MCQItem {
  return {
    id: `mcq-${index}`,
    order: index,
    question: `SAU Biology & Agriculture Sample Question #${index}: Which process produces ATP?`,
    options: {
      A: 'Cellular Respiration',
      B: 'Osmosis',
      C: 'Transpiration',
      D: 'Germination',
    },
    correctOption: 'A',
    explanation: 'Cellular respiration generates ATP in mitochondria.',
  };
}

test('Mock Tests enforce fixed 100-MCQ cap and 100-minute non-editable duration', () => {
  assert.equal(MOCK_TEST_REQUIRED_MCQS, 100);
  assert.equal(MOCK_TEST_FIXED_DURATION_MINUTES, 100);
  assert.equal(resolveTestDurationMinutes('mock', 20), 100);
  assert.equal(resolveTestDurationMinutes('mock', 150), 100);
  assert.equal(getMaxMcqsForKind('mock'), 100);

  assert.equal(resolveTestDurationMinutes('past_paper', 45), 45);
  assert.equal(resolveTestDurationMinutes('past_paper', 0), 20);
  assert.equal(resolveTestDurationMinutes('past_paper', 500), 300);
  assert.equal(getMaxMcqsForKind('past_paper'), 250);

  assert.equal(resolveTestDurationMinutes('expected_paper', 75), 75);
  assert.equal(resolveTestDurationMinutes('expected_paper', 0), 20);
  assert.equal(resolveTestDurationMinutes('expected_paper', 500), 300);
  assert.equal(getMaxMcqsForKind('expected_paper'), 250);

  assert.equal(getTestKindLabel('mock'), 'Mock Test');
  assert.equal(getTestKindLabel('past_paper'), 'Past Paper');
  assert.equal(getTestKindLabel('expected_paper'), 'Expected Paper');
});

test('Mock Tests reject publishing when incomplete (<100) or containing invalid/duplicate MCQs', () => {
  const partialMcqs = Array.from({ length: 40 }, (_, i) => makeValidMcq(i + 1));
  const partialResult = validateTestPublishReadiness({
    kind: 'mock',
    title: 'SAU Mock Test 1',
    durationMinutes: 100,
    mcqs: partialMcqs,
  });
  assert.equal(partialResult.canPublish, false);
  assert.equal(partialResult.validCount, 40);
  assert.match(partialResult.reason || '', /exactly 100 valid MCQs/i);

  const duplicateMcqs = [
    ...Array.from({ length: 99 }, (_, i) => makeValidMcq(i + 1)),
    makeValidMcq(1),
  ];
  const dupResult = validateTestPublishReadiness({
    kind: 'mock',
    title: 'SAU Mock Test 1',
    durationMinutes: 100,
    mcqs: duplicateMcqs,
  });
  assert.equal(dupResult.canPublish, false);
  assert.equal(dupResult.duplicateCount, 1);

  const completeMcqs = Array.from({ length: 100 }, (_, i) => makeValidMcq(i + 1));
  const readyResult = validateTestPublishReadiness({
    kind: 'mock',
    title: 'SAU Mock Test 1',
    durationMinutes: 100,
    mcqs: completeMcqs,
  });
  assert.equal(readyResult.canPublish, true);
  assert.equal(readyResult.validCount, 100);
  assert.equal(readyResult.invalidCount, 0);
});

test('Past Papers and Expected Papers publish flexibly with >=1 valid MCQ and evaluate statuses', () => {
  const paperMcqs = Array.from({ length: 15 }, (_, i) => makeValidMcq(i + 1));
  const paperResult = validateTestPublishReadiness({
    kind: 'past_paper',
    title: 'SAU Entry Test Past Paper 2024',
    durationMinutes: 60,
    mcqs: paperMcqs,
  });
  assert.equal(paperResult.canPublish, true);
  assert.equal(paperResult.validCount, 15);

  const expectedResult = validateTestPublishReadiness({
    kind: 'expected_paper',
    title: 'SAU Expected Entry Paper 2027',
    durationMinutes: 50,
    mcqs: paperMcqs,
  });
  assert.equal(expectedResult.canPublish, true);
  assert.equal(expectedResult.validCount, 15);

  const emptyPaper = validateTestPublishReadiness({
    kind: 'past_paper',
    title: 'SAU Entry Test Past Paper 2024',
    durationMinutes: 60,
    mcqs: [],
  });
  assert.equal(emptyPaper.canPublish, false);

  const emptyExpected = validateTestPublishReadiness({
    kind: 'expected_paper',
    title: 'SAU Expected Entry Paper 2027',
    durationMinutes: 50,
    mcqs: [],
  });
  assert.equal(emptyExpected.canPublish, false);
  assert.match(emptyExpected.reason || '', /Expected Papers must contain at least 1 valid MCQ/i);

  assert.equal(evaluateAdminTestStatus({ isPublished: true, isArchived: false }), 'published');
  assert.equal(evaluateAdminTestStatus({ isPublished: false, isArchived: false }), 'draft');
  assert.equal(evaluateAdminTestStatus({ isPublished: true, isArchived: true }), 'archived');
});
