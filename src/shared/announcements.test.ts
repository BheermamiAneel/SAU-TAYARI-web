import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMarkAllAnnouncementsRead,
  applyMarkAnnouncementRead,
  buildCustomAnnouncementPayload,
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  getUnreadAnnouncementsCount,
  isAnnouncementReadForStudent,
  isCustomAnnouncement,
  loadLocalStudentNotificationState,
  MAX_NOTIFICATION_READ_IDS,
  mergeUniqueAnnouncementsById,
  saveLocalStudentNotificationState,
  sortAnnouncementsNewestFirst,
} from './announcements.ts';
import type { AnnouncementRecord } from './types.ts';

function makeAnnouncement(overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord {
  return {
    id: 'ann-1',
    announcementKind: 'custom',
    title: 'Sample Notice',
    session: '',
    category: 'Important Notice',
    shortDescription: 'Sample Notice',
    fullDetails: 'Line 1\nLine 2',
    publicationDate: '2026-11-26',
    applicationStartDate: '',
    applicationDeadline: '',
    entryTestDate: '',
    instructions: '',
    officialSourceLink: '',
    applyOnlineLink: '',
    isImportant: false,
    isPublished: true,
    isArchived: false,
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    ...overrides,
  };
}

test('buildCustomAnnouncementPayload preserves line breaks and rejects blank messages', () => {
  assert.throws(
    () => buildCustomAnnouncementPayload('   \n  \t '),
    /write or paste an announcement/i,
  );

  const raw = 'First line of update!\n\nSecond paragraph with link https://example.com';
  const payload = buildCustomAnnouncementPayload(raw, new Date('2026-11-27T08:30:00.000Z'));

  assert.equal(payload.announcementKind, 'custom');
  assert.equal(payload.fullDetails, raw);
  assert.equal(payload.title, 'First line of update!');
  assert.equal(payload.publicationDate, '2026-11-27');
  assert.equal(payload.isPublished, true);
  assert.equal(payload.isArchived, false);
  assert.equal(payload.officialSourceLink, '');
});

test('buildCustomAnnouncementPayload handles single-character arbitrary text cleanly', () => {
  const payload = buildCustomAnnouncementPayload('!');
  assert.equal(payload.title, '!');
  assert.equal(payload.shortDescription, '!');
  assert.equal(payload.fullDetails, '!');
});

test('sortAnnouncementsNewestFirst and mergeUniqueAnnouncementsById deduplicate and sort descending', () => {
  const older = makeAnnouncement({ id: 'ann-old', createdAt: '2026-11-20T09:00:00.000Z' });
  const newer = makeAnnouncement({ id: 'ann-new', createdAt: '2026-11-27T09:00:00.000Z' });
  const middle = makeAnnouncement({ id: 'ann-mid', createdAt: '2026-11-24T09:00:00.000Z' });

  const sorted = sortAnnouncementsNewestFirst([older, middle, newer]);
  assert.deepEqual(
    sorted.map((a) => a.id),
    ['ann-new', 'ann-mid', 'ann-old'],
  );

  const merged = mergeUniqueAnnouncementsById([older, newer, older, middle]);
  assert.deepEqual(
    merged.map((a) => a.id),
    ['ann-new', 'ann-mid', 'ann-old'],
  );
});

test('isCustomAnnouncement and getAnnouncementDisplayBody distinguish custom vs official notices', () => {
  const custom = makeAnnouncement({
    announcementKind: 'custom',
    fullDetails: 'Full custom text\nwith breaks',
  });
  const official = makeAnnouncement({
    announcementKind: undefined,
    officialSourceLink: 'https://admission.sau.edu.pk/',
    session: 'Academic Session 2027',
    fullDetails: 'Official full details',
  });

  assert.equal(isCustomAnnouncement(custom), true);
  assert.equal(isCustomAnnouncement(official), false);
  assert.equal(getAnnouncementDisplayBody(custom), 'Full custom text\nwith breaks');
  assert.match(formatAnnouncementDateTime(custom), /\d{4}/);
});

test('student read/unread state is strictly isolated per student UID and updates unread badge count accurately', () => {
  const ann1 = makeAnnouncement({ id: 'ann-1', createdAt: '2026-11-25T10:00:00.000Z' });
  const ann2 = makeAnnouncement({ id: 'ann-2', createdAt: '2026-11-26T10:00:00.000Z' });
  const ann3 = makeAnnouncement({ id: 'ann-3', createdAt: '2026-11-27T10:00:00.000Z' });
  const all = [ann3, ann2, ann1];

  // Unread initially for Student A and Student B
  assert.equal(getUnreadAnnouncementsCount(all, null), 3);

  // Student A marks ann1 read
  const stateA1 = applyMarkAnnouncementRead(null, 'studentA', 'ann-1');
  assert.equal(isAnnouncementReadForStudent(ann1, stateA1), true);
  assert.equal(isAnnouncementReadForStudent(ann2, stateA1), false);
  assert.equal(getUnreadAnnouncementsCount(all, stateA1), 2);

  // Student B remains completely unaffected
  assert.equal(isAnnouncementReadForStudent(ann1, null), false);
  assert.equal(getUnreadAnnouncementsCount(all, null), 3);

  // Student A clicks Mark All as Read
  const stateAAll = applyMarkAllAnnouncementsRead(
    stateA1,
    'studentA',
    all,
    Date.parse('2026-11-27T12:00:00.000Z'),
  );
  assert.equal(getUnreadAnnouncementsCount(all, stateAAll), 0);

  // Later, admin publishes a brand new announcement ann4 after Student A marked all read
  const ann4 = makeAnnouncement({ id: 'ann-4', createdAt: '2026-11-27T15:00:00.000Z' });
  assert.equal(isAnnouncementReadForStudent(ann4, stateAAll), false);
  assert.equal(getUnreadAnnouncementsCount([ann4, ...all], stateAAll), 1);

  // Storage key isolation test
  const backing = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => backing.get(k) ?? null,
    setItem: (k: string, v: string) => void backing.set(k, v),
  };
  saveLocalStudentNotificationState(stateAAll, mockStorage);
  assert.equal(loadLocalStudentNotificationState('studentA', mockStorage)?.uid, 'studentA');
  assert.equal(loadLocalStudentNotificationState('studentB', mockStorage), null);
});

test('applyMarkAnnouncementRead deduplicates IDs and respects MAX_NOTIFICATION_READ_IDS cap', () => {
  let state = applyMarkAnnouncementRead(null, 'studentA', 'ann-0');
  state = applyMarkAnnouncementRead(state, 'studentA', 'ann-0');
  assert.equal(state.readIds.length, 1);

  for (let i = 1; i <= MAX_NOTIFICATION_READ_IDS + 20; i++) {
    state = applyMarkAnnouncementRead(state, 'studentA', `ann-${i}`);
  }
  assert.equal(state.readIds.length, MAX_NOTIFICATION_READ_IDS);
});
