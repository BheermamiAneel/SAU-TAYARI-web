import type { AdminTestSummary, McqCategory } from './types';

export const DEFAULT_MCQ_CATEGORY_NAMES = [
  'Biology',
  'Chemistry',
  'Physics',
  'Mathematics',
  'English',
  'General Knowledge & Agriculture',
  'Full Syllabus Mock',
  'Undergraduate Entry Test',
  'Expected Practice Paper',
] as const;

export function normalizeCategoryName(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 120);
}

export function normalizeCategoryKey(raw: string): string {
  return normalizeCategoryName(raw).toLowerCase();
}

export function slugifyCategoryName(raw: string): string {
  const normalized = normalizeCategoryName(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return normalized || 'category';
}

export function validateCategoryName(
  raw: string,
  existingCategories: Array<Pick<McqCategory, 'id' | 'name'>>,
  excludeId?: string,
): { ok: true; name: string; slug: string } | { ok: false; error: string } {
  const name = normalizeCategoryName(raw);
  if (!name) {
    return { ok: false, error: 'Please enter a category name.' };
  }
  if (name.length > 120) {
    return { ok: false, error: 'Category name must be 120 characters or fewer.' };
  }
  if (isDuplicateCategoryName(name, existingCategories, excludeId)) {
    return { ok: false, error: `A category named "${name}" already exists.` };
  }
  return {
    ok: true,
    name,
    slug: slugifyCategoryName(name),
  };
}

export function isDuplicateCategoryName(
  candidateName: string,
  existingCategories: Array<Pick<McqCategory, 'id' | 'name'>>,
  excludeId?: string,
): boolean {
  const targetKey = normalizeCategoryKey(candidateName);
  if (!targetKey) return false;
  return existingCategories.some(
    (cat) => cat.id !== excludeId && normalizeCategoryKey(cat.name) === targetKey,
  );
}

export function countTestsUsingCategory(
  categoryName: string,
  allTests: Array<Pick<AdminTestSummary, 'category'>>,
): number {
  const key = normalizeCategoryKey(categoryName);
  if (!key) return 0;
  return allTests.filter((t) => normalizeCategoryKey(t.category) === key).length;
}

export function buildCategoryDocumentId(name: string, suffix: string): string {
  const slug = slugifyCategoryName(name).slice(0, 48);
  const safeSuffix = suffix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || '1';
  return `cat-${slug}-${safeSuffix}`;
}
