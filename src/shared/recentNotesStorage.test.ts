import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearLocalRecentNoteViews,
  getRecentNotesStorageKey,
  loadLocalRecentNoteViews,
  MAX_RECENT_NOTE_VIEWS,
  recordLocalRecentNoteView,
} from './recentNotesStorage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key(index: number): string | null {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

test('recentNotesStorage caps recent history at 3 newest items and isolates by student UID', () => {
  const storage = createMemoryStorage();

  recordLocalRecentNoteView('student_a', 'note_1', {
    storage,
    nowIso: '2026-10-01T10:00:00.000Z',
  });
  recordLocalRecentNoteView('student_a', 'note_2', {
    storage,
    nowIso: '2026-10-01T10:05:00.000Z',
  });
  recordLocalRecentNoteView('student_a', 'note_3', {
    storage,
    nowIso: '2026-10-01T10:10:00.000Z',
  });
  recordLocalRecentNoteView('student_a', 'note_4', {
    storage,
    nowIso: '2026-10-01T10:15:00.000Z',
  });

  // Student B opens a different note on the same shared browser storage
  recordLocalRecentNoteView('student_b', 'note_99', {
    storage,
    nowIso: '2026-10-01T11:00:00.000Z',
  });

  const historyA = loadLocalRecentNoteViews('student_a', storage);
  assert.equal(historyA.length, MAX_RECENT_NOTE_VIEWS);
  assert.deepEqual(
    historyA.map((h) => h.noteId),
    ['note_4', 'note_3', 'note_2'],
  );

  // Student B never sees Student A's history
  const historyB = loadLocalRecentNoteViews('student_b', storage);
  assert.deepEqual(
    historyB.map((h) => h.noteId),
    ['note_99'],
  );

  // Reopening an existing note moves it to the top and increments viewCount without creating duplicates
  const updatedA = recordLocalRecentNoteView('student_a', 'note_2', {
    storage,
    nowIso: '2026-10-01T12:00:00.000Z',
  });
  assert.equal(updatedA.length, 3);
  assert.deepEqual(
    updatedA.map((h) => h.noteId),
    ['note_2', 'note_4', 'note_3'],
  );
  assert.equal(updatedA[0].viewCount, 2);
});

test('recentNotesStorage handles corrupted JSON and clears cleanly per UID or across all sessions', () => {
  const storage = createMemoryStorage();
  storage.setItem(getRecentNotesStorageKey('student_a'), '{corrupt json');
  assert.deepEqual(loadLocalRecentNoteViews('student_a', storage), []);

  recordLocalRecentNoteView('student_a', 'note_1', {
    storage,
    nowIso: '2026-10-01T10:00:00.000Z',
  });
  recordLocalRecentNoteView('student_b', 'note_2', {
    storage,
    nowIso: '2026-10-01T10:05:00.000Z',
  });

  clearLocalRecentNoteViews('student_a', storage);
  assert.deepEqual(loadLocalRecentNoteViews('student_a', storage), []);
  assert.deepEqual(
    loadLocalRecentNoteViews('student_b', storage).map((x) => x.noteId),
    ['note_2'],
  );

  clearLocalRecentNoteViews(undefined, storage);
  assert.deepEqual(loadLocalRecentNoteViews('student_b', storage), []);
});
