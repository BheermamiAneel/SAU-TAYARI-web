import { normalizeAttemptMetrics } from '../shared/scoring';
import type { PublicTestAttemptSummary, PublicTestSummary } from '../shared/types';

export interface ResultsOverviewMetrics {
  attemptedCount: number;
  averagePercentage: number;
  bestPercentage: number;
  totalObtainedMarks: number;
  totalPossibleMarks: number;
  totalCorrect: number;
  totalIncorrect: number;
  totalSkipped: number;
  totalQuestionsAnswered: number;
  correctRate: number;
  incorrectRate: number;
  skippedRate: number;
  overallPercentage: number;
}

export interface NotificationPreferences {
  announcementAlerts: boolean;
  importantDeadlines: boolean;
  timerWarnings: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  announcementAlerts: true,
  importantDeadlines: true,
  timerWarnings: true,
};

export function getInitials(fullName?: string | null): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'ST';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function computeResultsOverview(
  attempts: PublicTestAttemptSummary[],
): ResultsOverviewMetrics {
  if (!attempts.length) {
    return {
      attemptedCount: 0,
      averagePercentage: 0,
      bestPercentage: 0,
      totalObtainedMarks: 0,
      totalPossibleMarks: 0,
      totalCorrect: 0,
      totalIncorrect: 0,
      totalSkipped: 0,
      totalQuestionsAnswered: 0,
      correctRate: 0,
      incorrectRate: 0,
      skippedRate: 0,
      overallPercentage: 0,
    };
  }

  let pctSum = 0;
  let bestPct = -Infinity;
  let totalObtainedMarks = 0;
  let totalPossibleMarks = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalSkipped = 0;

  for (const item of attempts) {
    const normalized = normalizeAttemptMetrics({
      totalQuestions: item.totalQuestions,
      correctCount: item.correctCount,
      incorrectCount: item.incorrectCount,
      skippedCount: item.skippedCount,
    });
    pctSum += normalized.percentage;
    if (normalized.percentage > bestPct) bestPct = normalized.percentage;
    totalObtainedMarks += normalized.obtainedMarks;
    totalPossibleMarks += normalized.totalQuestions;
    totalCorrect += normalized.correctCount;
    totalIncorrect += normalized.incorrectCount;
    totalSkipped += normalized.skippedCount;
  }

  const totalQuestionsAnswered = totalCorrect + totalIncorrect + totalSkipped;
  const roundOne = (n: number) => Math.round(n * 10) / 10;

  const correctRate =
    totalQuestionsAnswered > 0 ? roundOne((totalCorrect / totalQuestionsAnswered) * 100) : 0;
  const incorrectRate =
    totalQuestionsAnswered > 0 ? roundOne((totalIncorrect / totalQuestionsAnswered) * 100) : 0;
  const skippedRate =
    totalQuestionsAnswered > 0 ? roundOne((totalSkipped / totalQuestionsAnswered) * 100) : 0;
  const overallPercentage =
    totalPossibleMarks > 0 ? roundOne((totalObtainedMarks / totalPossibleMarks) * 100) : 0;

  return {
    attemptedCount: attempts.length,
    averagePercentage: roundOne(pctSum / attempts.length),
    bestPercentage: roundOne(bestPct === -Infinity ? 0 : bestPct),
    totalObtainedMarks,
    totalPossibleMarks,
    totalCorrect,
    totalIncorrect,
    totalSkipped,
    totalQuestionsAnswered,
    correctRate,
    incorrectRate,
    skippedRate,
    overallPercentage,
  };
}

export interface CatalogFilterOptions {
  search?: string;
  category?: string;
  year?: string;
}

export function filterTestsCatalog(
  items: PublicTestSummary[],
  options: CatalogFilterOptions,
): PublicTestSummary[] {
  const search = (options.search || '').trim().toLowerCase();
  const category = (options.category || 'all').trim().toLowerCase();
  const year = (options.year || 'all').trim();

  return items.filter((item) => {
    if (category !== 'all' && item.category.trim().toLowerCase() !== category) {
      return false;
    }
    if (year !== 'all' && String(item.year ?? '') !== year) {
      return false;
    }
    if (search) {
      const haystack = [item.title, item.category, item.description, item.year ? String(item.year) : '']
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }
    return true;
  });
}

function prefsStorageKey(uid?: string): string {
  return `sau_tayari_notif_prefs_${uid || 'guest'}`;
}

export function loadNotificationPrefs(uid?: string): NotificationPreferences {
  if (typeof localStorage === 'undefined') return DEFAULT_NOTIFICATION_PREFS;
  try {
    const raw = localStorage.getItem(prefsStorageKey(uid));
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      announcementAlerts:
        typeof parsed.announcementAlerts === 'boolean'
          ? parsed.announcementAlerts
          : DEFAULT_NOTIFICATION_PREFS.announcementAlerts,
      importantDeadlines:
        typeof parsed.importantDeadlines === 'boolean'
          ? parsed.importantDeadlines
          : DEFAULT_NOTIFICATION_PREFS.importantDeadlines,
      timerWarnings:
        typeof parsed.timerWarnings === 'boolean'
          ? parsed.timerWarnings
          : DEFAULT_NOTIFICATION_PREFS.timerWarnings,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPreferences, uid?: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(prefsStorageKey(uid), JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function countLocalTestDrafts(uid?: string): number {
  if (!uid) return 0;
  try {
    if (typeof localStorage === 'undefined') return 0;
    const prefix = `sau_tayari_draft_${uid}_`;
    let count = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

export function clearAllLocalTestDrafts(uid?: string): number {
  if (!uid) return 0;
  try {
    if (typeof localStorage === 'undefined') return 0;
    const prefix = `sau_tayari_draft_${uid}_`;
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) toRemove.push(key);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    return toRemove.length;
  } catch {
    return 0;
  }
}
