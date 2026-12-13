import React, { useMemo, useState } from 'react';
import {
  Archive,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  EyeOff,
  FileUp,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  archiveAdminTest,
  createAdminTestDraft,
  fetchAdminTestDraft,
  generateSafeId,
  permanentlyDeleteAdminTest,
  publishAdminTest,
  restoreArchivedAdminTest,
  unpublishAdminTest,
  updateAdminTestDraft,
  updateAdminTestMcqsDraft,
} from '../../lib/firestoreService';
import { DEFAULT_MCQ_CATEGORY_NAMES, normalizeCategoryKey } from '../../shared/categories';
import {
  revalidateMCQCandidates,
  type ParsedMCQCandidate,
} from '../../shared/mcqParser';
import {
  evaluateAdminTestStatus,
  getTestKindLabel,
  MOCK_TEST_FIXED_DURATION_MINUTES,
  MOCK_TEST_REQUIRED_MCQS,
  validateTestPublishReadiness,
} from '../../shared/testRules';
import type { AdminTestSummary, MCQItem, McqCategory, OptionKey, TestKind } from '../../shared/types';
import { McqCategoriesManager } from './McqCategoriesManager';

interface AdminTestsManagerProps {
  kind: TestKind;
  tests: AdminTestSummary[];
  allTestsLoaded?: boolean;
  categories?: McqCategory[];
  onRefresh: () => Promise<void>;
  onJumpToMcqUpload: (testId: string) => void;
}

type ConfirmActionState =
  | { type: 'unpublish'; test: AdminTestSummary }
  | { type: 'archive'; test: AdminTestSummary }
  | { type: 'restore'; test: AdminTestSummary }
  | { type: 'delete'; test: AdminTestSummary }
  | null;

export function AdminTestsManager({
  kind,
  tests,
  allTestsLoaded = false,
  categories = [],
  onRefresh,
  onJumpToMcqUpload,
}: AdminTestsManagerProps) {
  const sameKindTests = useMemo(
    () =>
      tests
        .filter((t) => t.kind === kind)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [tests, kind],
  );

  const activeTests = useMemo(
    () => sameKindTests.filter((t) => evaluateAdminTestStatus(t) !== 'archived'),
    [sameKindTests],
  );
  const archivedTests = useMemo(
    () => sameKindTests.filter((t) => evaluateAdminTestStatus(t) === 'archived'),
    [sameKindTests],
  );

  const defaultCategoryForKind =
    categories[0]?.name ||
    (kind === 'past_paper'
      ? 'Undergraduate Entry Test'
      : kind === 'expected_paper'
        ? 'Expected Practice Paper'
        : 'Full Syllabus Mock Test');

  const [viewScope, setViewScope] = useState<'active' | 'archived'>('active');
  const [showCreate, setShowCreate] = useState(false);
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false);
  const [editingTest, setEditingTest] = useState<AdminTestSummary | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(defaultCategoryForKind);
  const [description, setDescription] = useState('');
  const [year, setYear] = useState<number>(2025);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    kind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : 60,
  );
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [confirmError, setConfirmError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Review & Edit MCQs Modal State
  const [reviewingTest, setReviewingTest] = useState<AdminTestSummary | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewCandidates, setReviewCandidates] = useState<ParsedMCQCandidate[]>([]);
  const [reviewEditingId, setReviewEditingId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const label = getTestKindLabel(kind);
  const visibleTests = viewScope === 'active' ? activeTests : archivedTests;

  const categoryOptions = useMemo(() => {
    const base =
      categories.length > 0
        ? categories.map((c) => c.name)
        : [...DEFAULT_MCQ_CATEGORY_NAMES];
    const seen = new Set(base.map(normalizeCategoryKey));
    const list = [...base];
    const current = category.trim();
    if (current && !seen.has(normalizeCategoryKey(current))) {
      list.unshift(current);
    }
    return list;
  }, [categories, category]);

  const openCreate = () => {
    setEditingTest(null);
    setTitle('');
    setCategory(defaultCategoryForKind);
    setDescription('');
    setYear(2025);
    setDurationMinutes(kind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : 60);
    setDisplayOrder(sameKindTests.length + 1);
    setShowCreate(true);
    setError('');
    setFeedback('');
  };

  const openEdit = (t: AdminTestSummary) => {
    setEditingTest(t);
    setTitle(t.title);
    setCategory(t.category);
    setDescription(t.description);
    setYear(t.year || 2025);
    setDurationMinutes(kind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : t.durationMinutes);
    setDisplayOrder(t.displayOrder);
    setShowCreate(true);
    setError('');
    setFeedback('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    const resolvedDuration =
      kind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : durationMinutes;
    try {
      if (editingTest) {
        await updateAdminTestDraft(editingTest, {
          title,
          category,
          description,
          year: kind === 'past_paper' ? year : undefined,
          durationMinutes: resolvedDuration,
          displayOrder,
        });
        setFeedback(
          editingTest.isPublished
            ? `Saved metadata changes to draft for "${title}". Click "Publish Changes" when ready to update live students.`
            : `Updated draft "${title}".`,
        );
      } else {
        await createAdminTestDraft({
          kind,
          title,
          category,
          description,
          year: kind === 'past_paper' ? year : undefined,
          durationMinutes: resolvedDuration,
          displayOrder,
        });
        setFeedback(
          kind === 'mock'
            ? `Created Mock Test draft "${title}". Upload ${MOCK_TEST_REQUIRED_MCQS} MCQs and review before publishing.`
            : `Created ${label} draft "${title}". Upload MCQs and review before publishing.`,
        );
      }
      setShowCreate(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (test: AdminTestSummary) => {
    setError('');
    setFeedback('');
    setBusyActionId(test.id);
    try {
      await publishAdminTest(test);
      await onRefresh();
      setFeedback(`Published "${test.title}" successfully! Students can now attempt this test.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish.');
    } finally {
      setBusyActionId(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, test } = confirmAction;
    setError('');
    setConfirmError('');
    setFeedback('');
    setBusyActionId(test.id);
    try {
      if (type === 'unpublish') {
        await unpublishAdminTest(test);
        setFeedback(
          `"${test.title}" has been unpublished and hidden from students. All MCQs and student attempts remain preserved.`,
        );
      } else if (type === 'archive') {
        await archiveAdminTest(test);
        setFeedback(
          `"${test.title}" moved to Archived. All MCQs and student attempt records remain intact.`,
        );
      } else if (type === 'restore') {
        await restoreArchivedAdminTest(test);
        setFeedback(
          `"${test.title}" restored to Drafts in Active Tests.`,
        );
      } else if (type === 'delete') {
        await permanentlyDeleteAdminTest(test);
        setFeedback(
          `Permanently deleted "${test.title}" (${test.mcqCount} MCQs). Other tests, categories, and historical student attempts remain intact.`,
        );
      }
      setConfirmAction(null);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed. Please try again.';
      setConfirmError(msg);
      if (type !== 'delete') {
        setError(msg);
        setConfirmAction(null);
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const openMcqReview = async (test: AdminTestSummary) => {
    setReviewingTest(test);
    setReviewLoading(true);
    setReviewError('');
    setReviewFeedback('');
    setReviewEditingId(null);
    try {
      const draft = await fetchAdminTestDraft(test.id, test.kind);
      const rawMcqs = draft?.mcqs || [];
      const initialCandidates: ParsedMCQCandidate[] = rawMcqs.map((m, idx) => ({
        tempId: m.id || `mcq-review-${idx + 1}`,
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
      setReviewCandidates(revalidateMCQCandidates(initialCandidates, []).items);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to load draft MCQs.');
      setReviewCandidates([]);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleUpdateReviewCandidate = (
    tempId: string,
    updater: (prev: ParsedMCQCandidate) => ParsedMCQCandidate,
  ) => {
    setReviewCandidates((prev) => {
      const updated = prev.map((c) => (c.tempId === tempId ? updater(c) : c));
      return revalidateMCQCandidates(updated, []).items;
    });
  };

  const handleRemoveReviewCandidate = (tempId: string) => {
    setReviewCandidates((prev) => {
      const filtered = prev.filter((c) => c.tempId !== tempId);
      return revalidateMCQCandidates(filtered, []).items;
    });
  };

  const buildReviewMcqItems = (): MCQItem[] =>
    reviewCandidates.map((c, idx) => ({
      id: c.tempId.startsWith('mcq-review-') ? generateSafeId('mcq') : c.tempId,
      order: idx + 1,
      question: c.question.trim(),
      options: {
        A: c.options.A.trim(),
        B: c.options.B.trim(),
        C: c.options.C.trim(),
        D: c.options.D.trim(),
      },
      correctOption: (c.correctOption || 'A') as OptionKey,
      explanation: c.explanation.trim(),
    }));

  const reviewReadiness = useMemo(() => {
    if (!reviewingTest) return null;
    const mcqs = buildReviewMcqItems();
    return validateTestPublishReadiness({
      kind: reviewingTest.kind,
      title: reviewingTest.title,
      durationMinutes:
        reviewingTest.kind === 'mock'
          ? MOCK_TEST_FIXED_DURATION_MINUTES
          : reviewingTest.durationMinutes,
      mcqs,
    });
  }, [reviewingTest, reviewCandidates]);

  const handleSaveReviewedMcqs = async (publishAfterSave: boolean) => {
    if (!reviewingTest) return;
    setReviewSaving(true);
    setReviewError('');
    setReviewFeedback('');
    try {
      const mcqs = buildReviewMcqItems();
      if (publishAfterSave) {
        const readiness = validateTestPublishReadiness({
          kind: reviewingTest.kind,
          title: reviewingTest.title,
          durationMinutes:
            reviewingTest.kind === 'mock'
              ? MOCK_TEST_FIXED_DURATION_MINUTES
              : reviewingTest.durationMinutes,
          mcqs,
        });
        if (!readiness.canPublish) {
          setReviewError(readiness.reason || 'Test does not meet publish requirements.');
          setReviewSaving(false);
          return;
        }
      }

      await updateAdminTestMcqsDraft(reviewingTest, mcqs, { publishNow: publishAfterSave });
      if (publishAfterSave) {
        setReviewFeedback(
          `Saved ${mcqs.length} MCQs and published "${reviewingTest.title}" for students.`,
        );
      } else {
        setReviewFeedback(
          `Saved ${mcqs.length} MCQs to draft for "${reviewingTest.title}".`,
        );
      }
      await onRefresh();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save MCQ edits.');
    } finally {
      setReviewSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
            Manage {label}s ({activeTests.length} Active{archivedTests.length > 0 ? ` · ${archivedTests.length} Archived` : ''})
          </h2>
          <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
            {kind === 'mock'
              ? `Fixed Mock Test pattern: ${MOCK_TEST_REQUIRED_MCQS} MCQs required · ${MOCK_TEST_FIXED_DURATION_MINUTES} Minutes fixed. Partial sets save safely as Draft.`
              : kind === 'expected_paper'
                ? 'Create Expected Papers with custom titles, custom categories, duration, and flexible MCQ count (1–250).'
                : 'Create Past Papers with custom titles, exam year, duration, and flexible MCQ count.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCategoriesPanel((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer ${
              showCategoriesPanel
                ? 'bg-[#6D1A24] text-white border-[#6D1A24]'
                : 'bg-[#FFF9F5] dark:bg-[#202228] border-[#C9A45C] dark:border-[#C9A45C]/50 text-[#6D1A24] dark:text-[#F2C14E] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Manage Categories ({categories.length})</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create {label}</span>
          </button>
        </div>
      </div>

      {showCategoriesPanel && (
        <McqCategoriesManager
          categories={categories}
          tests={tests}
          allTestsLoaded={allTestsLoaded}
          selectedCategoryName={category}
          onSelectCategoryName={(name) => setCategory(name)}
          onRefresh={onRefresh}
        />
      )}

      {/* Active vs Archived Filter */}
      <div className="inline-flex rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-1">
        <button
          type="button"
          onClick={() => setViewScope('active')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewScope === 'active'
              ? 'bg-[#38633D] text-white shadow-xs'
              : 'text-[#252525]/80 dark:text-[#E7E1D7] hover:text-[#252525] dark:hover:text-white'
          }`}
        >
          Active ({activeTests.length})
        </button>
        <button
          type="button"
          onClick={() => setViewScope('archived')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewScope === 'archived'
              ? 'bg-[#702B32] text-white shadow-xs'
              : 'text-[#252525]/80 dark:text-[#E7E1D7] hover:text-[#252525] dark:hover:text-white'
          }`}
        >
          Archived ({archivedTests.length})
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-xl bg-emerald-50 dark:bg-[#087443]/25 border border-emerald-200 dark:border-[#5FD09A]/40 px-4 py-3 text-sm text-emerald-900 dark:text-[#A7F3D0]">
          {feedback}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#C9A45C] dark:border-[#C9A45C]/60 p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
            {editingTest ? `Edit ${label} (Draft)` : `Create New ${label}`}
          </h3>

          {kind === 'mock' && (
            <div className="rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C]/60 dark:border-[#C9A45C]/40 px-4 py-2.5 text-xs text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#702B32] dark:text-[#F08A98] shrink-0" />
              <span>
                <strong>Fixed Mock Test Configuration:</strong> Total MCQs Required ={' '}
                <strong>{MOCK_TEST_REQUIRED_MCQS}</strong> · Fixed Duration ={' '}
                <strong>{MOCK_TEST_FIXED_DURATION_MINUTES} Minutes</strong> (non-editable).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-test-title" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                {label} Title (Manual)
              </label>
              <input
                id="admin-test-title"
                type="text"
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === 'past_paper'
                    ? 'e.g. SAU Entry Test Past Paper 2024'
                    : kind === 'expected_paper'
                      ? 'e.g. SAU Expected Paper 2027 — Pre-Agriculture'
                      : 'e.g. SAU Mock Test 1 — Full Syllabus'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label htmlFor="admin-test-cat" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setShowCategoriesPanel(true)}
                  className="text-[11px] font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline cursor-pointer"
                >
                  + Manage Categories
                </button>
              </div>
              <select
                id="admin-test-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              >
                {categoryOptions.map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
              </select>
            </div>
            {kind === 'past_paper' && (
              <div>
                <label htmlFor="admin-test-year" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Exam Year
                </label>
                <input
                  id="admin-test-year"
                  type="number"
                  min={1995}
                  max={2035}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                />
              </div>
            )}
            <div>
              <label htmlFor="admin-test-duration" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Duration (Minutes){kind === 'mock' ? ' — Fixed' : ''}
              </label>
              <input
                id="admin-test-duration"
                type="number"
                min={1}
                max={300}
                value={kind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : durationMinutes}
                disabled={kind === 'mock'}
                readOnly={kind === 'mock'}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] disabled:bg-[#EFECE6] dark:disabled:bg-[#202228] disabled:text-[#252525]/70 dark:disabled:text-[#B8B2A6]"
              />
            </div>
            <div>
              <label htmlFor="admin-test-order" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Display Order
              </label>
              <input
                id="admin-test-order"
                type="number"
                min={1}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-test-desc" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
              Description
            </label>
            <textarea
              id="admin-test-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {visibleTests.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-dashed border-[#D8D0C2] dark:border-[#343740] p-8 text-center space-y-3">
            <p className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
              {viewScope === 'archived'
                ? `No Archived ${label}s`
                : `No Active ${label}s Created Yet`}
            </p>
            <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6] max-w-md mx-auto">
              {viewScope === 'archived'
                ? `Archived ${label.toLowerCase()}s stay hidden from students while preserving all MCQs and student attempt records.`
                : `Create your first ${label.toLowerCase()} draft, upload MCQs, review them, and publish when ready for students.`}
            </p>
            {viewScope === 'active' && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create First {label}</span>
              </button>
            )}
          </div>
        ) : (
          visibleTests.map((t) => {
            const status = evaluateAdminTestStatus(t);
            const isMock = t.kind === 'mock';
            const meetsPublishCount = isMock
              ? t.mcqCount === MOCK_TEST_REQUIRED_MCQS
              : t.mcqCount >= 1;
            const remainingForMock = Math.max(0, MOCK_TEST_REQUIRED_MCQS - t.mcqCount);
            const mockPct = Math.min(100, Math.round((t.mcqCount / MOCK_TEST_REQUIRED_MCQS) * 100));

            return (
              <div
                key={t.id}
                className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {status === 'archived' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-2 py-0.5 rounded-md">
                        <Archive className="w-3.5 h-3.5" /> Archived
                      </span>
                    ) : t.isPublished ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#38633D] dark:text-[#5FD09A]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Published (Live)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">
                        <EyeOff className="w-3.5 h-3.5" /> Draft (Hidden)
                      </span>
                    )}
                    {t.hasUnpublishedDraft && t.isPublished && status !== 'archived' && (
                      <>
                        <span aria-hidden="true" className="dark:text-[#8E897E]">·</span>
                        <span className="font-semibold text-[#702B32] dark:text-[#F08A98]">
                          Unpublished Draft Changes Pending
                        </span>
                      </>
                    )}
                    {t.year && (
                      <>
                        <span aria-hidden="true" className="dark:text-[#8E897E]">·</span>
                        <span className="font-mono font-semibold text-[#252525] dark:text-[#F4EFE6]">{t.year}</span>
                      </>
                    )}
                    <span aria-hidden="true" className="dark:text-[#8E897E]">·</span>
                    <span className="font-mono text-[11px] text-[#252525]/55 dark:text-[#8E897E]">ID: {t.id}</span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">{t.title}</h3>

                  <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums">
                    {t.category} ·{' '}
                    {isMock
                      ? `${t.mcqCount} / ${MOCK_TEST_REQUIRED_MCQS} MCQs · ${MOCK_TEST_FIXED_DURATION_MINUTES} Min (Fixed)`
                      : `${t.mcqCount} MCQs · ${t.durationMinutes} Min`}
                  </p>

                  {isMock && status !== 'archived' && (
                    <div className="max-w-sm pt-1 space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#EFECE6] dark:bg-[#202228] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            t.mcqCount === MOCK_TEST_REQUIRED_MCQS ? 'bg-[#38633D] dark:bg-[#5FD09A]' : 'bg-[#C9A45C]'
                          }`}
                          style={{ width: `${mockPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">
                        {t.mcqCount === MOCK_TEST_REQUIRED_MCQS
                          ? 'Complete (100/100 MCQs) — ready to publish.'
                          : `${remainingForMock} more valid MCQ${remainingForMock === 1 ? '' : 's'} needed before publishing.`}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {status !== 'archived' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onJumpToMcqUpload(t.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#38633D]/30 dark:border-[#5FD09A]/35 text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Upload MCQs</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openMcqReview(t)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#702B32] dark:text-[#F08A98]" />
                        <span>Review &amp; Edit MCQs</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Info</span>
                      </button>

                      {(!t.isPublished || t.hasUnpublishedDraft) && (
                        <button
                          type="button"
                          disabled={!meetsPublishCount || busyActionId === t.id}
                          title={
                            meetsPublishCount
                              ? 'Publish this test so students can practice it'
                              : isMock
                                ? `Mock Tests require exactly ${MOCK_TEST_REQUIRED_MCQS} valid MCQs before publishing (currently ${t.mcqCount}).`
                                : 'Upload at least 1 valid MCQ before publishing.'
                          }
                          onClick={() => void handlePublish(t)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#38633D] text-white text-xs font-semibold hover:bg-[#294B2D] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{t.isPublished ? 'Publish Changes' : 'Publish'}</span>
                        </button>
                      )}

                      {t.isPublished && (
                      <button
                        type="button"
                        disabled={busyActionId === t.id}
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({ type: 'unpublish', test: t });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Unpublish</span>
                      </button>
                      )}

                      <button
                        type="button"
                        disabled={busyActionId === t.id}
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({ type: 'archive', test: t });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archive</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyActionId === t.id}
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({ type: 'delete', test: t });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-800/60 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Permanently Delete</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void openMcqReview(t)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#702B32] dark:text-[#F08A98]" />
                        <span>Inspect MCQs</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyActionId === t.id}
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({ type: 'restore', test: t });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#38633D] text-white text-xs font-semibold hover:bg-[#294B2D] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore to Draft</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyActionId === t.id}
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({ type: 'delete', test: t });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-800/60 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Permanently Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* In-App Confirmation Modal for Unpublish / Archive / Restore / Permanent Delete */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-test-action-title"
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <span
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmAction.type === 'delete'
                    ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                }`}
              >
                {confirmAction.type === 'delete' ? (
                  <Trash2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </span>
              <div className="space-y-1.5 flex-1 min-w-0">
                <h3
                  id="confirm-test-action-title"
                  className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
                >
                  {confirmAction.type === 'unpublish'
                    ? `Unpublish "${confirmAction.test.title}"?`
                    : confirmAction.type === 'archive'
                      ? `Archive "${confirmAction.test.title}"?`
                      : confirmAction.type === 'delete'
                        ? `Permanently Delete ${getTestKindLabel(confirmAction.test.kind)}?`
                        : `Restore "${confirmAction.test.title}" to Draft?`}
                </h3>
                {confirmAction.type === 'delete' ? (
                  <div className="space-y-2.5 text-xs sm:text-sm text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
                    <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-3 space-y-1 text-xs">
                      <p>
                        <span className="font-semibold text-[#252525] dark:text-[#F4EFE6]">Test Title:</span>{' '}
                        {confirmAction.test.title}
                      </p>
                      <p>
                        <span className="font-semibold text-[#252525] dark:text-[#F4EFE6]">Category:</span>{' '}
                        {confirmAction.test.category || 'Uncategorized'}
                      </p>
                      <p>
                        <span className="font-semibold text-[#252525] dark:text-[#F4EFE6]">Number of MCQs:</span>{' '}
                        {confirmAction.test.mcqCount} MCQ{confirmAction.test.mcqCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <p className="text-red-800 dark:text-red-300 font-medium">
                      Warning: This permanently deletes this test and all of its draft and published MCQs. This action cannot be undone.
                    </p>
                    <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                      Other tests, custom categories, student accounts, and previous student result attempts will remain safe and intact.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                    {confirmAction.type === 'unpublish'
                      ? 'Students will no longer see this test in Mock Tests, Past Papers, or Expected Papers, while all uploaded MCQs and previous student attempts remain safely preserved.'
                      : confirmAction.type === 'archive'
                        ? 'Archiving hides this test from students and active management lists without deleting its MCQs or student attempt history.'
                        : 'Restoring moves this test back into Active Drafts so you can review, edit, or publish it again.'}
                  </p>
                )}
              </div>
            </div>

            {confirmError && (
              <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200">
                {confirmError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={busyActionId !== null}
                onClick={() => {
                  setConfirmAction(null);
                  setConfirmError('');
                }}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyActionId !== null}
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-60 ${
                  confirmAction.type === 'restore'
                    ? 'bg-[#38633D] hover:bg-[#294B2D]'
                    : confirmAction.type === 'delete'
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-[#702B32] hover:bg-[#5A2127]'
                }`}
              >
                {busyActionId
                  ? confirmAction.type === 'delete'
                    ? 'Deleting...'
                    : 'Applying...'
                  : confirmAction.type === 'unpublish'
                    ? 'Confirm Unpublish'
                    : confirmAction.type === 'archive'
                      ? 'Confirm Archive'
                      : confirmAction.type === 'delete'
                        ? 'Permanently Delete'
                        : 'Confirm Restore'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review & Edit MCQs Modal */}
      {reviewingTest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-mcqs-modal-title"
          className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[#2E3036] flex items-center justify-between gap-3 bg-[#FAF9F6] dark:bg-[#202228]">
              <div>
                <h3
                  id="review-mcqs-modal-title"
                  className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
                >
                  Review &amp; Edit MCQs — {reviewingTest.title}
                </h3>
                <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] tabular-nums">
                  {reviewingTest.kind === 'mock'
                    ? `Mock Test (${reviewCandidates.length} / ${MOCK_TEST_REQUIRED_MCQS} MCQs · ${MOCK_TEST_FIXED_DURATION_MINUTES} Min Fixed)`
                    : `${getTestKindLabel(reviewingTest.kind)} (${reviewCandidates.length} MCQs · ${reviewingTest.durationMinutes} Min)`}
                  {reviewReadiness && (
                    <>
                      {' '}
                      · <strong className="text-[#38633D] dark:text-[#5FD09A]">{reviewReadiness.validCount} Valid</strong>
                      {' · '}
                      <strong className="text-[#702B32] dark:text-[#F08A98]">
                        {reviewReadiness.invalidCount} Invalid
                      </strong>
                      {reviewReadiness.missingExplanationCount > 0 && (
                        <>
                          {' · '}
                          <span className="text-amber-800 dark:text-amber-300">
                            {reviewReadiness.missingExplanationCount} missing explanation
                          </span>
                        </>
                      )}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close MCQ Review Modal"
                onClick={() => setReviewingTest(null)}
                className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {reviewError && (
                <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                  {reviewError}
                </div>
              )}
              {reviewFeedback && (
                <div role="status" className="rounded-xl bg-emerald-50 dark:bg-[#087443]/25 border border-emerald-200 dark:border-[#5FD09A]/40 px-4 py-3 text-sm text-emerald-900 dark:text-[#A7F3D0]">
                  {reviewFeedback}
                </div>
              )}
              {reviewReadiness && !reviewReadiness.canPublish && reviewReadiness.reason && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <strong>Publish Requirement:</strong> {reviewReadiness.reason}
                </div>
              )}

              {reviewLoading ? (
                <div className="py-12 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                  Loading draft MCQs from Firestore...
                </div>
              ) : reviewCandidates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D8D0C2] dark:border-[#343740] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                    No MCQs uploaded in this draft yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const id = reviewingTest.id;
                      setReviewingTest(null);
                      onJumpToMcqUpload(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#38633D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Upload MCQs Now</span>
                  </button>
                </div>
              ) : (
                reviewCandidates.map((item, idx) => {
                  const isEditing = reviewEditingId === item.tempId;
                  return (
                    <div
                      key={item.tempId}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        item.isValid
                          ? 'bg-[#FAF9F6] dark:bg-[#202228] border-[#E7E0D4] dark:border-[#2E3036]'
                          : 'bg-red-50/70 dark:bg-red-950/30 border-red-300 dark:border-red-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#F4EFE6]">
                            Q{idx + 1}
                          </span>
                          {item.isValid ? (
                            <span className="text-xs font-semibold text-[#38633D] dark:text-[#5FD09A]">Valid</span>
                          ) : (
                            <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                              {item.issueMessages.join(' ')}
                            </span>
                          )}
                          {!item.explanation.trim() && (
                            <span className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-2 py-0.5 rounded">
                              No Explanation
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReviewEditingId(isEditing ? null : item.tempId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{isEditing ? 'Done' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveReviewCandidate(item.tempId)}
                            aria-label={`Remove question ${idx + 1}`}
                            className="p-1.5 rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3 bg-white dark:bg-[#18191E] rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Question</label>
                            <input
                              type="text"
                              value={item.question}
                              onChange={(e) =>
                                handleUpdateReviewCandidate(item.tempId, (prev) => ({
                                  ...prev,
                                  question: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((optKey) => (
                              <div key={optKey}>
                                <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                                  Option {optKey}
                                </label>
                                <input
                                  type="text"
                                  value={item.options[optKey]}
                                  onChange={(e) =>
                                    handleUpdateReviewCandidate(item.tempId, (prev) => ({
                                      ...prev,
                                      options: { ...prev.options, [optKey]: e.target.value },
                                    }))
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                                />
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                                Correct Answer
                              </label>
                              <select
                                value={item.correctOption}
                                onChange={(e) =>
                                  handleUpdateReviewCandidate(item.tempId, (prev) => ({
                                    ...prev,
                                    correctOption: e.target.value as OptionKey | '',
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                              >
                                <option value="">-- Select Correct Option --</option>
                                <option value="A">A</option>
                                <option value="B">B</option>
                                <option value="C">C</option>
                                <option value="D">D</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                                Explanation
                              </label>
                              <input
                                type="text"
                                value={item.explanation}
                                onChange={(e) =>
                                  handleUpdateReviewCandidate(item.tempId, (prev) => ({
                                    ...prev,
                                    explanation: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5 text-sm">
                          <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">{item.question}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((optKey) => (
                              <div
                                key={optKey}
                                className={`px-2.5 py-1 rounded-lg border ${
                                  item.correctOption === optKey
                                    ? 'bg-emerald-50 dark:bg-[#087443]/25 border-emerald-300 dark:border-[#5FD09A]/50 font-semibold text-emerald-900 dark:text-[#A7F3D0]'
                                    : 'bg-white dark:bg-[#18191E] border-[#E7E0D4] dark:border-[#2E3036] text-[#252525] dark:text-[#E7E1D7]'
                                }`}
                              >
                                <span className="font-mono font-bold mr-1">{optKey}.</span>
                                {item.options[optKey]}
                              </div>
                            ))}
                          </div>
                          {item.explanation && (
                            <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                              <strong className="dark:text-[#E7E1D7]">Explanation:</strong> {item.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setReviewingTest(null)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs sm:text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#2A2D36] cursor-pointer"
              >
                Close
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={reviewSaving || reviewLoading}
                  onClick={() => void handleSaveReviewedMcqs(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#38633D] dark:border-[#5FD09A]/60 bg-white dark:bg-[#18191E] text-[#38633D] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold hover:bg-emerald-50 dark:hover:bg-[#087443]/25 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{reviewSaving ? 'Saving...' : 'Save Draft'}</span>
                </button>
                <button
                  type="button"
                  disabled={reviewSaving || reviewLoading || !reviewReadiness?.canPublish}
                  onClick={() => void handleSaveReviewedMcqs(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#38633D] text-white text-xs sm:text-sm font-semibold hover:bg-[#294B2D] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Save &amp; Publish</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
