import type { AnnouncementKind, AnnouncementRecord } from './types.ts';

export const MAX_CUSTOM_ANNOUNCEMENT_LENGTH = 12000;
export const MAX_NOTIFICATION_READ_IDS = 200;

export interface StudentNotificationState {
  uid: string;
  readIds: string[];
  readAllBeforeMs: number;
  updatedAt: string;
}

export interface CustomAnnouncementPayloadFields {
  announcementKind: AnnouncementKind;
  title: string;
  session: string;
  category: 'Important Notice';
  shortDescription: string;
  fullDetails: string;
  publicationDate: string;
  applicationStartDate: string;
  applicationDeadline: string;
  entryTestDate: string;
  instructions: string;
  officialSourceLink: string;
  applyOnlineLink: string;
  isImportant: boolean;
  isPublished: boolean;
  isArchived: boolean;
}

export function buildCustomAnnouncementPayload(
  rawMessage: string,
  now: Date = new Date(),
): CustomAnnouncementPayloadFields {
  const trimmed = rawMessage.replace(/\r\n/g, '\n').trim();
  if (!trimmed) {
    throw new Error('Please write or paste an announcement message before publishing.');
  }
  if (trimmed.length > MAX_CUSTOM_ANNOUNCEMENT_LENGTH) {
    throw new Error(
      `Announcement message cannot exceed ${MAX_CUSTOM_ANNOUNCEMENT_LENGTH.toLocaleString()} characters.`,
    );
  }

  const lines = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const firstLine = lines[0] || trimmed;
  const titlePreview =
    firstLine.length > 140 ? `${firstLine.slice(0, 137).trimEnd()}...` : firstLine;
  const normalizedFlat = trimmed.replace(/\s+/g, ' ').trim();
  const shortPreview =
    normalizedFlat.length > 260
      ? `${normalizedFlat.slice(0, 257).trimEnd()}...`
      : normalizedFlat;

  return {
    announcementKind: 'custom',
    title: titlePreview,
    session: '',
    category: 'Important Notice',
    shortDescription: shortPreview,
    fullDetails: trimmed,
    publicationDate: now.toISOString().slice(0, 10),
    applicationStartDate: '',
    applicationDeadline: '',
    entryTestDate: '',
    instructions: '',
    officialSourceLink: '',
    applyOnlineLink: '',
    isImportant: false,
    isPublished: true,
    isArchived: false,
  };
}

export function isCustomAnnouncement(
  ann: Pick<
    AnnouncementRecord,
    | 'announcementKind'
    | 'officialSourceLink'
    | 'applyOnlineLink'
    | 'session'
    | 'applicationDeadline'
    | 'entryTestDate'
  >,
): boolean {
  if (ann.announcementKind === 'custom') return true;
  if (ann.announcementKind === 'official') return false;
  return (
    !ann.officialSourceLink &&
    !ann.applyOnlineLink &&
    !ann.session &&
    !ann.applicationDeadline &&
    !ann.entryTestDate
  );
}

export function getAnnouncementDisplayBody(
  ann: Pick<AnnouncementRecord, 'fullDetails' | 'shortDescription' | 'title'>,
): string {
  const full = (ann.fullDetails || '').trim();
  if (full) return full;
  const shortDesc = (ann.shortDescription || '').trim();
  if (shortDesc) return shortDesc;
  return (ann.title || '').trim();
}

export function getAnnouncementTimestampMs(
  ann: Pick<AnnouncementRecord, 'createdAt' | 'updatedAt' | 'publicationDate'>,
): number {
  const createdMs = ann.createdAt ? Date.parse(ann.createdAt) : NaN;
  if (Number.isFinite(createdMs) && createdMs > 0) return createdMs;
  const updatedMs = ann.updatedAt ? Date.parse(ann.updatedAt) : NaN;
  if (Number.isFinite(updatedMs) && updatedMs > 0) return updatedMs;
  const pubMs = ann.publicationDate ? Date.parse(`${ann.publicationDate}T00:00:00Z`) : NaN;
  return Number.isFinite(pubMs) && pubMs > 0 ? pubMs : 0;
}

export function sortAnnouncementsNewestFirst(
  items: AnnouncementRecord[],
): AnnouncementRecord[] {
  return [...items].sort((a, b) => {
    const timeDiff = getAnnouncementTimestampMs(b) - getAnnouncementTimestampMs(a);
    if (timeDiff !== 0) return timeDiff;
    const pubDiff = (b.publicationDate || '').localeCompare(a.publicationDate || '');
    if (pubDiff !== 0) return pubDiff;
    return b.id.localeCompare(a.id);
  });
}

export function mergeUniqueAnnouncementsById(
  items: AnnouncementRecord[],
): AnnouncementRecord[] {
  const byId = new Map<string, AnnouncementRecord>();
  for (const item of items) {
    if (!item?.id) continue;
    byId.set(item.id, item);
  }
  return sortAnnouncementsNewestFirst(Array.from(byId.values()));
}

export function formatAnnouncementDateTime(
  ann: Pick<AnnouncementRecord, 'createdAt' | 'updatedAt' | 'publicationDate'>,
): string {
  const createdMs = ann.createdAt ? Date.parse(ann.createdAt) : NaN;
  const targetMs =
    Number.isFinite(createdMs) && createdMs > 0
      ? createdMs
      : ann.updatedAt && Number.isFinite(Date.parse(ann.updatedAt))
        ? Date.parse(ann.updatedAt)
        : NaN;

  if (Number.isFinite(targetMs) && targetMs > 0) {
    try {
      const dateObj = new Date(targetMs);
      const datePart = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(dateObj);
      const timePart = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }).format(dateObj);
      return `${datePart} · ${timePart}`;
    } catch {
      return ann.publicationDate || '';
    }
  }

  return ann.publicationDate || '';
}

export function createEmptyStudentNotificationState(uid: string): StudentNotificationState {
  return {
    uid,
    readIds: [],
    readAllBeforeMs: 0,
    updatedAt: new Date(0).toISOString(),
  };
}

export function sanitizeNotificationReadIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const unique = new Set<string>();
  for (const val of ids) {
    if (typeof val === 'string' && val.trim() && /^[a-zA-Z0-9_-]{1,128}$/.test(val.trim())) {
      unique.add(val.trim());
      if (unique.size >= MAX_NOTIFICATION_READ_IDS) break;
    }
  }
  return Array.from(unique);
}

export function isAnnouncementReadForStudent(
  ann: Pick<AnnouncementRecord, 'id' | 'createdAt' | 'updatedAt' | 'publicationDate'>,
  state: StudentNotificationState | null | undefined,
): boolean {
  if (!state) return false;
  if (state.readIds.includes(ann.id)) return true;
  if (state.readAllBeforeMs > 0) {
    const annMs = getAnnouncementTimestampMs(ann);
    if (annMs > 0 && annMs <= state.readAllBeforeMs) {
      return true;
    }
  }
  return false;
}

export function getUnreadAnnouncementsCount(
  announcements: AnnouncementRecord[],
  state: StudentNotificationState | null | undefined,
): number {
  let count = 0;
  for (const ann of announcements) {
    if (!isAnnouncementReadForStudent(ann, state)) {
      count += 1;
    }
  }
  return count;
}

export function applyMarkAnnouncementRead(
  current: StudentNotificationState | null | undefined,
  uid: string,
  announcementId: string,
  nowIso: string = new Date().toISOString(),
): StudentNotificationState {
  const base = current && current.uid === uid ? current : createEmptyStudentNotificationState(uid);
  const nextIds = base.readIds.includes(announcementId)
    ? base.readIds
    : [announcementId, ...base.readIds].slice(0, MAX_NOTIFICATION_READ_IDS);
  return {
    uid,
    readIds: nextIds,
    readAllBeforeMs: base.readAllBeforeMs,
    updatedAt: nowIso,
  };
}

export function applyMarkAllAnnouncementsRead(
  current: StudentNotificationState | null | undefined,
  uid: string,
  announcements: AnnouncementRecord[],
  nowMs: number = Date.now(),
): StudentNotificationState {
  const base = current && current.uid === uid ? current : createEmptyStudentNotificationState(uid);
  let maxAnnMs = 0;
  for (const ann of announcements) {
    const ts = getAnnouncementTimestampMs(ann);
    if (ts > maxAnnMs) maxAnnMs = ts;
  }
  const watermark = Math.max(base.readAllBeforeMs, maxAnnMs, nowMs);
  return {
    uid,
    readIds: [],
    readAllBeforeMs: watermark,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function notificationReadStorageKey(uid: string): string {
  return `sau_tayari_notif_reads_${uid}`;
}

export function loadLocalStudentNotificationState(
  uid?: string | null,
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): StudentNotificationState | null {
  if (!uid || !storage) return null;
  try {
    const raw = storage.getItem(notificationReadStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentNotificationState>;
    if (!parsed || parsed.uid !== uid) return null;
    return {
      uid,
      readIds: sanitizeNotificationReadIds(parsed.readIds),
      readAllBeforeMs:
        typeof parsed.readAllBeforeMs === 'number' && Number.isFinite(parsed.readAllBeforeMs)
          ? Math.max(0, Math.floor(parsed.readAllBeforeMs))
          : 0,
      updatedAt:
        typeof parsed.updatedAt === 'string' && parsed.updatedAt
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveLocalStudentNotificationState(
  state: StudentNotificationState,
  storage: Pick<Storage, 'setItem'> | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): void {
  if (!state.uid || !storage) return;
  try {
    storage.setItem(notificationReadStorageKey(state.uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}
