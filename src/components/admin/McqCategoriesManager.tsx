import React, { useMemo, useState } from 'react';
import { Check, Edit3, FolderPlus, Layers, Plus, Trash2, X } from 'lucide-react';
import {
  createMcqCategory,
  deleteMcqCategory,
  renameMcqCategory,
} from '../../lib/firestoreService';
import {
  countTestsUsingCategory,
  DEFAULT_MCQ_CATEGORY_NAMES,
  normalizeCategoryKey,
} from '../../shared/categories';
import type { AdminTestSummary, McqCategory } from '../../shared/types';

interface McqCategoriesManagerProps {
  categories: McqCategory[];
  tests: AdminTestSummary[];
  allTestsLoaded?: boolean;
  selectedCategoryName?: string;
  onSelectCategoryName?: (name: string) => void;
  onRefresh: () => Promise<void>;
}

export function McqCategoriesManager({
  categories,
  tests,
  allTestsLoaded = false,
  selectedCategoryName,
  onSelectCategoryName,
  onRefresh,
}: McqCategoriesManagerProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const usageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of categories) {
      map.set(cat.id, countTestsUsingCategory(cat.name, tests));
    }
    return map;
  }, [categories, tests]);

  const handleCreate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setFeedback('');
    setBusy(true);
    try {
      const created = await createMcqCategory(newName);
      setNewName('');
      await onRefresh();
      if (onSelectCategoryName) {
        onSelectCategoryName(created.name);
      }
      setFeedback(`Category "${created.name}" created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedDefaults = async () => {
    setError('');
    setFeedback('');
    setBusy(true);
    try {
      const existingKeys = new Set(categories.map((c) => normalizeCategoryKey(c.name)));
      let added = 0;
      for (const name of DEFAULT_MCQ_CATEGORY_NAMES) {
        if (!existingKeys.has(normalizeCategoryKey(name))) {
          await createMcqCategory(name);
          added += 1;
        }
      }
      await onRefresh();
      setFeedback(
        added > 0
          ? `Added ${added} standard SAU preparation categories.`
          : 'All standard SAU categories are already added.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add starter categories.');
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (cat: McqCategory) => {
    setError('');
    setFeedback('');
    setBusy(true);
    try {
      const updated = await renameMcqCategory(cat.id, editingName);
      setEditingId(null);
      setEditingName('');
      await onRefresh();
      if (
        onSelectCategoryName &&
        selectedCategoryName &&
        normalizeCategoryKey(selectedCategoryName) === normalizeCategoryKey(cat.name)
      ) {
        onSelectCategoryName(updated.name);
      }
      setFeedback(`Renamed "${cat.name}" to "${updated.name}" across all linked tests.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rename category.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (cat: McqCategory) => {
    setError('');
    setFeedback('');
    setBusy(true);
    try {
      await deleteMcqCategory(cat.id, { loadedTests: tests, allTestsLoaded });
      await onRefresh();
      setFeedback(`Deleted category "${cat.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C9A45C]/70 dark:border-[#C9A45C]/45 bg-[#FFF9F5] dark:bg-[#1B1C22] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E0D4] dark:border-[#2E3036] pb-3">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-[#6D1A24] text-white flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
              Manage Custom MCQ Categories
            </h3>
            <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
              Create, rename, or delete custom subject/paper categories stored in Firebase.
            </p>
          </div>
        </div>
        {categories.length === 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSeedDefaults()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38633D]/40 dark:border-[#5FD09A]/45 bg-white dark:bg-[#18191E] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-emerald-50 dark:hover:bg-[#087443]/25 cursor-pointer disabled:opacity-50"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Add Starter SAU Categories</span>
          </button>
        )}
      </div>

      {/* Create New Category Form */}
      <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1">
          <label htmlFor="new-mcq-category-name" className="sr-only">
            New Category Name
          </label>
          <input
            id="new-mcq-category-name"
            type="text"
            value={newName}
            disabled={busy}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Create New Category (e.g. Agronomy, Plant Breeding, English Grammar)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6D1A24] text-white text-xs sm:text-sm font-semibold hover:bg-[#57131B] cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Category</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-xl bg-emerald-50 dark:bg-[#087443]/25 border border-emerald-200 dark:border-[#5FD09A]/40 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-[#A7F3D0]">
          {feedback}
        </div>
      )}

      {/* Existing Custom Categories List */}
      {categories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D8D0C2] dark:border-[#343740] bg-white/70 dark:bg-[#18191E] p-4 text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
          No custom categories saved yet. Enter a name above to create your first custom category,
          or click &ldquo;Add Starter SAU Categories&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {categories.map((cat) => {
            const count = usageCounts.get(cat.id) ?? 0;
            const isEditing = editingId === cat.id;
            const isSelected =
              Boolean(selectedCategoryName) &&
              normalizeCategoryKey(selectedCategoryName || '') === normalizeCategoryKey(cat.name);

            return (
              <div
                key={cat.id}
                className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'bg-emerald-50/70 dark:bg-[#087443]/20 border-[#38633D] dark:border-[#5FD09A]'
                    : 'bg-white dark:bg-[#18191E] border-[#E7E0D4] dark:border-[#2E3036]'
                }`}
              >
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-1.5 min-w-0">
                    <input
                      type="text"
                      value={editingName}
                      disabled={busy}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs text-[#252525] dark:text-[#F4EFE6]"
                    />
                    <button
                      type="button"
                      disabled={busy || !editingName.trim()}
                      onClick={() => void handleRename(cat)}
                      aria-label={`Save rename for ${cat.name}`}
                      className="p-1.5 rounded-lg bg-[#38633D] text-white hover:bg-[#294B2D] cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(null);
                        setEditingName('');
                      }}
                      aria-label="Cancel rename"
                      className="p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] truncate">
                        {cat.name}
                      </p>
                      <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">
                        {count} {count === 1 ? 'test/paper' : 'tests/papers'} using this category
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onSelectCategoryName && (
                        <button
                          type="button"
                          onClick={() => onSelectCategoryName(cat.name)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            isSelected
                              ? 'bg-[#38633D] text-white'
                              : 'border border-[#E7E0D4] dark:border-[#343740] text-[#38633D] dark:text-[#5FD09A] hover:bg-[#F7F1E7] dark:hover:bg-[#202228]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Use'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingId(cat.id);
                          setEditingName(cat.name);
                          setError('');
                          setFeedback('');
                        }}
                        aria-label={`Rename ${cat.name}`}
                        title="Rename category"
                        className="p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(cat)}
                        aria-label={`Delete ${cat.name}`}
                        title={
                          count > 0
                            ? `Cannot delete while ${count} test(s) use this category`
                            : 'Delete unused category'
                        }
                        className={`p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] cursor-pointer ${
                          count > 0
                            ? 'text-[#252525]/35 dark:text-[#6B6760] hover:bg-amber-50 dark:hover:bg-amber-950/30'
                            : 'text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
