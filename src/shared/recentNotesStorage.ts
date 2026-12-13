import type { NoteActivity } from './notesTypes';

export const MAX_RECENT_NOTE_VIEWS = 3;
export const RECENT_NOTES_STORAGE_PREFIX = 'sau_tayari_recent_notes_';

interface StoredRecentNoteEntry {
  noteId: string;
  lastViewedAt: string;
  viewCount: number;
  createdAt: string;
}

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'getItem' | 'setItem'>;
type RemovableStorage = Partial<Pick<Storage, 'removeItem' | 'length' | 'key'>>;

function resolveDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage || null;
    }
  } catch {
    return null;
  }
  return null;
}

export function getRecentNotesStorageKey(uid: string): string {
  return `${RECENT_NOTES_STORAGE_PREFIX}${uid.trim()}`;
}

function normalizeRecentEntries(
  cleanUid: string,
  rawList: unknown,
): NoteActivity[] {
  if (!Array.isArray(rawList)) return [];
  const byNoteId = new Map<string, NoteActivity>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<StoredRecentNoteEntry>;
    const noteId = typeof rec.noteId === 'string' ? rec.noteId.trim() : '';
    const lastViewedAt = typeof rec.lastViewedAt === 'string' ? rec.lastViewedAt.trim() : '';
    if (!noteId || !lastViewedAt) continue;

    const parsedMs = Date.parse(lastViewedAt);
    if (!Number.isFinite(parsedMs)) continue;

    const rawCount = Number(rec.viewCount);
    const viewCount = Number.isFinite(rawCount) && rawCount >= 1 ? Math.round(rawCount) : 1;
    const createdAt =
      typeof rec.createdAt === 'string' && Number.isFinite(Date.parse(rec.createdAt))
        ? rec.createdAt.trim()
        : lastViewedAt;

    const existing = byNoteId.get(noteId);
    if (!existing || (Date.parse(existing.lastViewedAt) || 0) < parsedMs) {
      byNoteId.set(noteId, {
        id: `${cleanUid}_${noteId}`.slice(0, 128),
        userId: cleanUid,
        noteId,
        viewCount,
        lastViewedAt,
        createdAt,
      });
    }
  }

  return Array.from(byNoteId.values())
    .sort((a, b) => (Date.parse(b.lastViewedAt) || 0) - (Date.parse(a.lastViewedAt) || 0))
    .slice(0, MAX_RECENT_NOTE_VIEWS);
}

export function loadLocalRecentNoteViews(
  uid: string,
  storage: ReadableStorage | null = resolveDefaultStorage(),
): NoteActivity[] {
  const cleanUid = uid.trim();
  if (!cleanUid || !storage) return [];
  try {
    const raw = storage.getItem(getRecentNotesStorageKey(cleanUid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return normalizeRecentEntries(cleanUid, parsed);
  } catch {
    return [];
  }
}

export function recordLocalRecentNoteView(
  uid: string,
  noteId: string,
  options: {
    storage?: WritableStorage | null;
    nowIso?: string;
  } = {},
): NoteActivity[] {
  const cleanUid = uid.trim();
  const cleanNoteId = noteId.trim();
  const storage = options.storage !== undefined ? options.storage : resolveDefaultStorage();
  if (!cleanUid || !cleanNoteId) {
    return loadLocalRecentNoteViews(cleanUid, storage);
  }

  const nowIso = options.nowIso || new Date().toISOString();
  const current = loadLocalRecentNoteViews(cleanUid, storage);
  const existing = current.find((entry) => entry.noteId === cleanNoteId);
  const nextEntry: NoteActivity = {
    id: `${cleanUid}_${cleanNoteId}`.slice(0, 128),
    userId: cleanUid,
    noteId: cleanNoteId,
    viewCount: (existing?.viewCount || 0) + 1,
    lastViewedAt: nowIso,
    createdAt: existing?.createdAt || nowIso,
  };

  const next = [
    nextEntry,
    ...current.filter((entry) => entry.noteId !== cleanNoteId),
  ].slice(0, MAX_RECENT_NOTE_VIEWS);

  if (storage) {
    try {
      const compact: StoredRecentNoteEntry[] = next.map((item) => ({
        noteId: item.noteId,
        lastViewedAt: item.lastViewedAt,
        viewCount: item.viewCount,
        createdAt: item.createdAt,
      }));
      storage.setItem(getRecentNotesStorageKey(cleanUid), JSON.stringify(compact));
    } catch {
      // Non-fatal when localStorage quota is full or restricted
    }
  }

  return next;
}

export function clearLocalRecentNoteViews(
  uid?: string,
  storage: RemovableStorage | null = resolveDefaultStorage(),
): void {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    if (uid && uid.trim()) {
      storage.removeItem(getRecentNotesStorageKey(uid.trim()));
      return;
    }
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && key.startsWith(RECENT_NOTES_STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    }
  } catch {
    // Non-fatal
  }
}
