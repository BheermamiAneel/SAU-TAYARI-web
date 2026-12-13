import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCategoryDocumentId,
  countTestsUsingCategory,
  isDuplicateCategoryName,
  normalizeCategoryKey,
  normalizeCategoryName,
  slugifyCategoryName,
  validateCategoryName,
} from './categories';

test('normalizeCategoryName, normalizeCategoryKey, and slugifyCategoryName handle whitespace and punctuation', () => {
  assert.equal(normalizeCategoryName('  Soil   Science &  Agronomy  '), 'Soil Science & Agronomy');
  assert.equal(normalizeCategoryKey('  Biology  '), 'biology');
  assert.equal(slugifyCategoryName('Plant Pathology & Entomology'), 'plant-pathology-entomology');
  assert.equal(slugifyCategoryName('   '), 'category');
});

test('validateCategoryName rejects empty and case-insensitive duplicates', () => {
  const existing = [
    { id: 'cat-bio-1', name: 'Biology' },
    { id: 'cat-chem-2', name: 'Chemistry' },
  ];

  const emptyRes = validateCategoryName('   ', existing);
  assert.equal(emptyRes.ok, false);

  const dupRes = validateCategoryName('  biology ', existing);
  assert.equal(dupRes.ok, false);
  if (!dupRes.ok) {
    assert.match(dupRes.error, /already exists/i);
  }

  // Updating the same category ID with case change should be allowed
  const sameIdRes = validateCategoryName('BIOLOGY', existing, 'cat-bio-1');
  assert.equal(sameIdRes.ok, true);

  const freshRes = validateCategoryName('Expected Practice Paper', existing);
  assert.equal(freshRes.ok, true);
  if (freshRes.ok) {
    assert.equal(freshRes.name, 'Expected Practice Paper');
    assert.equal(freshRes.slug, 'expected-practice-paper');
  }
});

test('isDuplicateCategoryName, countTestsUsingCategory, and buildCategoryDocumentId behave deterministically', () => {
  const existing = [{ id: 'cat-1', name: 'Agriculture' }];
  assert.equal(isDuplicateCategoryName('agriculture', existing), true);
  assert.equal(isDuplicateCategoryName('agriculture', existing, 'cat-1'), false);
  assert.equal(isDuplicateCategoryName('Physics', existing), false);

  const tests = [
    { category: 'Biology' },
    { category: 'agriculture' },
    { category: '  Agriculture ' },
    { category: 'Chemistry' },
  ];
  assert.equal(countTestsUsingCategory('Agriculture', tests), 2);
  assert.equal(countTestsUsingCategory('Physics', tests), 0);

  const docId = buildCategoryDocumentId('General Knowledge & Agriculture', 'abc123');
  assert.equal(docId, 'cat-general-knowledge-agriculture-abc123');
});
