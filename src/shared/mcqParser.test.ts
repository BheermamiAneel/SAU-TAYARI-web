import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBulkMCQText, revalidateMCQCandidates } from './mcqParser';

test('parses structured plain text MCQs with explanation in exact order', () => {
  const input = `
Q1. Which organelle is called the powerhouse of the cell?
A. Nucleus
B. Mitochondria
C. Ribosome
D. Golgi Body
Correct: B
Explanation: Mitochondria produce most cellular ATP.

Q2. Which crop is known as the king of cereals?
A. Rice
B. Wheat
C. Maize
D. Barley
Correct: B
Explanation: Wheat is widely called the king of cereals due to global cultivation.
  `;

  const result = parseBulkMCQText(input);
  assert.equal(result.summary.total, 2);
  assert.equal(result.summary.validCount, 2);
  assert.equal(result.summary.invalidCount, 0);

  assert.equal(result.items[0].order, 1);
  assert.equal(result.items[0].question, 'Which organelle is called the powerhouse of the cell?');
  assert.equal(result.items[0].options.B, 'Mitochondria');
  assert.equal(result.items[0].correctOption, 'B');
  assert.equal(result.items[0].explanation, 'Mitochondria produce most cellular ATP.');

  assert.equal(result.items[1].order, 2);
  assert.equal(result.items[1].correctOption, 'B');
});

test('parses flexible formatting and inline options without losing data', () => {
  const input = `
1) What is the pH of pure water at 25°C?
(A) 5.5  (B) 7.0  (C) 8.5  (D) 14.0
Ans: B

2) Which province hosts Sindh Agriculture University Tandojam?
a) Punjab
b) Balochistan
c) Sindh
d) Khyber Pakhtunkhwa
Answer: c
Note: Located in Tandojam, Hyderabad District, Sindh.
  `;

  const result = parseBulkMCQText(input);
  assert.equal(result.summary.total, 2);
  assert.equal(result.summary.validCount, 2);
  assert.equal(result.items[0].options.B, '7.0');
  assert.equal(result.items[0].correctOption, 'B');
  assert.equal(result.items[1].options.C, 'Sindh');
  assert.equal(result.items[1].correctOption, 'C');
  assert.equal(result.items[1].explanation, 'Located in Tandojam, Hyderabad District, Sindh.');
});

test('never guesses missing correct answer and flags missing options or duplicates', () => {
  const input = `
Q1. Which gas is essential for photosynthesis?
A. Oxygen
B. Carbon Dioxide
C. Nitrogen
D. Argon

Q2. Incomplete question?
A. Option One
B. Option Two
Correct: A

Q3. Which gas is essential for photosynthesis?
A. Oxygen
B. Carbon Dioxide
C. Nitrogen
D. Argon
Correct: B
  `;

  const result = parseBulkMCQText(input, ['Already existing question in bank?']);
  assert.equal(result.summary.total, 3);
  assert.equal(result.summary.validCount, 0);
  assert.equal(result.summary.invalidCount, 3);

  assert.equal(result.items[0].correctOption, '');
  assert.ok(result.items[0].issues.includes('missing_correct_answer'));

  assert.ok(result.items[1].issues.includes('missing_options'));

  assert.ok(result.items[2].issues.includes('duplicate_question'));

  // Fixing Q1 makes it valid on revalidation
  const fixed = [...result.items];
  fixed[0] = { ...fixed[0], correctOption: 'B' };
  const revalidated = revalidateMCQCandidates(fixed);
  assert.equal(revalidated.items[0].isValid, true);
});
