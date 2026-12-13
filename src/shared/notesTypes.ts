export type NoteLibraryPriority = 'featured' | 'high_priority' | 'normal';
export type NotePriority =
  | ''
  | NoteLibraryPriority
  | 'very_high'
  | 'high'
  | 'moderate'
  | 'limited_evidence';
export type NoteConfidenceLevel = '' | 'high' | 'medium' | 'low';
export type NoteStatus = 'draft' | 'published' | 'unpublished';

export type DriveAuthMode = 'none' | 'oauth_popup' | 'server_refresh_token';
export type DriveConnectionState = 'connected' | 'disconnected' | 'error';

export const MAX_NOTE_PDF_BYTES = 25 * 1024 * 1024; // 25 MB safe free-tier streaming cap (rules allow up to 50 MB)
export const MAX_NOTE_COVER_URL_LENGTH = 350_000; // Covers URLs and resized <=250KB WebP/JPEG data URIs

export const LIBRARY_SUBJECTS = ['Biology', 'Chemistry', 'Physics', 'English', 'GK'] as const;
export type LibrarySubjectName = (typeof LIBRARY_SUBJECTS)[number];

export const NOTE_LIBRARY_PRIORITY_OPTIONS: Array<{
  value: NoteLibraryPriority;
  label: string;
}> = [
  { value: 'featured', label: 'Featured' },
  { value: 'high_priority', label: 'High Priority' },
  { value: 'normal', label: 'Normal' },
];

export const NOTE_PRIORITY_LABELS: Record<Exclude<NotePriority, ''>, string> = {
  featured: 'Featured',
  high_priority: 'High Priority',
  normal: 'Normal',
  very_high: 'Featured · Very High Priority',
  high: 'High Priority',
  moderate: 'Moderate Priority',
  limited_evidence: 'Limited Historical Evidence',
};

export const NOTE_STATUS_LABELS: Record<NoteStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  unpublished: 'Unpublished',
};

export const NOTE_TAG_OPTIONS = [
  'Very High Priority',
  'High Priority',
  'Moderate Priority',
  'Limited Historical Evidence',
  'Frequently Repeated',
  'Conceptual Understanding',
  'Numerical Practice',
  'Agricultural Relevance',
] as const;

export const PAST_PAPER_DISCLAIMER =
  'Historical priority tags and evidence notes reflect curated past-paper observations as supplementary study guidance only—not official SAU syllabus weightages or guarantees.';

export interface NoteSubject {
  subjectId: string;
  name: string;
  order: number;
  isActive: boolean;
  driveFolderId: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteTopic {
  topicId: string;
  subjectId: string;
  name: string;
  order: number;
  isActive: boolean;
  driveFolderId: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  noteId: string;
  title: string;
  description: string;
  subjectId: string;
  topicId: string;
  subject: string;
  chapter: string;
  coverImageUrl: string;
  driveUrl: string;
  driveFileId: string;
  driveFileName: string;
  mimeType: 'application/pdf';
  fileSize: number;
  priority: NotePriority;
  tags: string[];
  evidenceNotes: string;
  historicalPaperYears: number[];
  repetitionCount: number | null;
  confidenceLevel: NoteConfidenceLevel;
  lastReviewedDate: string;
  status: NoteStatus;
  isArchived: boolean;
  displayOrder: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface PublicNoteItem {
  noteId: string;
  title: string;
  description: string;
  subjectId: string;
  topicId: string;
  subject: string;
  chapter: string;
  coverImageUrl: string;
  driveUrl: string;
  driveFileName: string;
  mimeType: 'application/pdf';
  fileSize: number;
  priority: NotePriority;
  tags: string[];
  evidenceNotes: string;
  historicalPaperYears: number[];
  repetitionCount: number | null;
  confidenceLevel: NoteConfidenceLevel;
  lastReviewedDate: string;
  status: 'published';
  isArchived: false;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface NoteBookmark {
  id: string;
  userId: string;
  noteId: string;
  createdAt: string;
}

export interface NoteActivity {
  id: string;
  userId: string;
  noteId: string;
  viewCount: number;
  lastViewedAt: string;
  createdAt: string;
}

export interface DriveIntegrationMetadata {
  id: 'global';
  status: DriveConnectionState;
  connectedEmail: string;
  rootFolderName: string;
  rootFolderId: string;
  authMode: DriveAuthMode;
  lastCheckedAt: string | null;
  lastError: string;
  updatedAt: string;
}

export type ChecklistState = 'Completed' | 'Pending' | 'Configuration Error' | 'Successfully Tested';

export interface DriveChecklistItem {
  key: string;
  label: string;
  state: ChecklistState;
  detail: string;
}

export interface DriveStatusResponse {
  connected: boolean;
  status: DriveConnectionState;
  connectedEmail: string;
  rootFolderName: string;
  rootFolderId: string;
  authMode: DriveAuthMode;
  serverRefreshConfigured: boolean;
  sessionTokenActive: boolean;
  oauthClientConfigured: boolean;
  lastCheckedAt: string | null;
  lastError: string;
  checklist: DriveChecklistItem[];
}

export function sanitizeSlugId(prefix: string, raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const combined = `${safePrefix}_${slug || 'item'}`;
  return combined.slice(0, 120);
}

export function sanitizeDriveFileName(rawName: string): string {
  const base = rawName
    .trim()
    .replace(/[/\\:*?"<>|\r\n\t]+/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 200);
  if (!base) return 'study-note.pdf';
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'PDF';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // "%PDF-" = 0x25 0x50 0x44 0x46 0x2D
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function normalizeNoteTags(rawTags: unknown): string[] {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of rawTags) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 60);
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(trimmed);
    if (out.length >= 10) break;
  }
  return out;
}

export function normalizeHistoricalYears(rawYears: unknown): number[] {
  if (!Array.isArray(rawYears)) return [];
  const seen = new Set<number>();
  for (const val of rawYears) {
    const num = Number(val);
    if (!Number.isInteger(num) || num < 1990 || num > 2100) continue;
    seen.add(num);
    if (seen.size >= 20) break;
  }
  return Array.from(seen).sort((a, b) => b - a);
}

const VALID_DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;

/**
 * Extracts a Google Drive file ID from common Google Drive sharing URLs:
 * - https://drive.google.com/file/d/<FILE_ID>/view?usp=sharing
 * - https://drive.google.com/open?id=<FILE_ID>
 * - https://drive.google.com/uc?export=download&id=<FILE_ID>
 * - https://docs.google.com/file/d/<FILE_ID>/edit
 * Rejects folder URLs and non-Drive URLs.
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return null;

  if (VALID_DRIVE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') {
    return null;
  }

  // Reject Drive folders (must point to an individual file)
  if (/\/folders\//i.test(parsed.pathname)) {
    return null;
  }

  // /file/d/<ID>/... or /u/0/file/d/<ID>/...
  const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (pathMatch?.[1]) {
    return pathMatch[1];
  }

  // ?id=<ID> (used by /open?id=... and /uc?export=download&id=...)
  const queryId = parsed.searchParams.get('id')?.trim() || '';
  if (VALID_DRIVE_ID_RE.test(queryId)) {
    return queryId;
  }

  return null;
}

export function isValidGoogleDrivePdfUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return false;
  return extractGoogleDriveFileId(trimmed) !== null;
}

export function normalizeDrivePdfUrl(driveFileId: string, existingUrl?: string): string {
  const trimmed = (existingUrl || '').trim();
  if (trimmed && isValidGoogleDrivePdfUrl(trimmed)) {
    return trimmed.slice(0, 1000);
  }
  const cleanId = driveFileId.trim();
  if (!cleanId) return '';
  return `https://drive.google.com/file/d/${encodeURIComponent(cleanId)}/view`;
}

const VALID_PRESET_COVER_RE = /^preset:(library|biology|chemistry|physics|english|gk)$/i;

export function isValidNoteCoverImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_NOTE_COVER_URL_LENGTH) return false;
  if (VALID_PRESET_COVER_RE.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  if (/^data:/i.test(trimmed)) return false;
  if (trimmed.startsWith('/')) return trimmed.length <= 500;
  return /^https:\/\//i.test(trimmed) && trimmed.length <= 1000;
}

export function isValidNewNoteCoverImageUrl(
  rawUrl: string,
  existingCoverUrl = '',
): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  if (/^data:/i.test(trimmed)) {
    const cleanExisting = existingCoverUrl.trim();
    if (cleanExisting && trimmed === cleanExisting) {
      return isValidNoteCoverImageUrl(trimmed);
    }
    return false;
  }
  return isValidNoteCoverImageUrl(trimmed);
}

export function mapSubjectNameToSubjectId(subjectName: string): string {
  const lower = subjectName.trim().toLowerCase();
  if (lower === 'biology' || lower === 'subj_biology') return 'subj_biology';
  if (lower === 'chemistry' || lower === 'subj_chemistry') return 'subj_chemistry';
  if (lower === 'physics' || lower === 'subj_physics') return 'subj_physics';
  if (lower === 'english' || lower === 'subj_english') return 'subj_english';
  if (lower === 'gk' || lower === 'general knowledge' || lower === 'subj_general_knowledge') {
    return 'subj_general_knowledge';
  }
  if (lower === 'mathematics' || lower === 'math' || lower === 'subj_mathematics') {
    return 'subj_mathematics';
  }
  return sanitizeSlugId('subj', subjectName);
}

export function mapSubjectIdToDisplayName(subjectIdOrName: string): string {
  const lower = subjectIdOrName.trim().toLowerCase();
  if (lower === 'subj_biology' || lower === 'biology') return 'Biology';
  if (lower === 'subj_chemistry' || lower === 'chemistry') return 'Chemistry';
  if (lower === 'subj_physics' || lower === 'physics') return 'Physics';
  if (lower === 'subj_english' || lower === 'english') return 'English';
  if (lower === 'subj_general_knowledge' || lower === 'gk' || lower === 'general knowledge') {
    return 'GK';
  }
  if (lower === 'subj_mathematics' || lower === 'mathematics') return 'Mathematics';
  return subjectIdOrName.trim();
}

export function normalizeNotePriority(raw: unknown): NotePriority {
  const val = String(raw || '').trim();
  if (
    val === 'featured' ||
    val === 'high_priority' ||
    val === 'normal' ||
    val === 'very_high' ||
    val === 'high' ||
    val === 'moderate' ||
    val === 'limited_evidence'
  ) {
    return val;
  }
  return '';
}

export function normalizeNoteStatus(raw: unknown): NoteStatus {
  const val = String(raw || '').trim();
  if (val === 'published') return 'published';
  if (val === 'unpublished') return 'unpublished';
  return 'draft';
}

export function isFeaturedNotePriority(priority: NotePriority): boolean {
  return priority === 'featured' || priority === 'very_high';
}

export function isHighPriorityNote(priority: NotePriority): boolean {
  return priority === 'high_priority' || priority === 'high';
}

export function matchesLibraryPriorityFilter(
  notePriority: NotePriority,
  filter: string,
): boolean {
  if (!filter) return true;
  if (filter === 'featured') return isFeaturedNotePriority(notePriority);
  if (filter === 'high_priority') return isHighPriorityNote(notePriority);
  if (filter === 'normal') {
    return (
      notePriority === 'normal' ||
      notePriority === '' ||
      notePriority === 'moderate' ||
      notePriority === 'limited_evidence'
    );
  }
  return notePriority === filter;
}

export function getDisplayPriorityLabel(priority: NotePriority): string {
  if (!priority) return 'Normal';
  return NOTE_PRIORITY_LABELS[priority] || 'Normal';
}

export function sortLibraryNotes<
  T extends Pick<NoteItem, 'displayOrder' | 'publishedAt' | 'createdAt' | 'priority'>,
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderA = Number.isFinite(a.displayOrder) && a.displayOrder > 0 ? a.displayOrder : 999999;
    const orderB = Number.isFinite(b.displayOrder) && b.displayOrder > 0 ? b.displayOrder : 999999;
    if (orderA !== orderB) return orderA - orderB;
    const timeA = Date.parse(a.publishedAt || a.createdAt || '') || 0;
    const timeB = Date.parse(b.publishedAt || b.createdAt || '') || 0;
    return timeB - timeA;
  });
}

export interface TopicFilterOption {
  value: string;
  label: string;
  subjectId: string;
}

export function normalizeTopicFilterKey(topicId?: string, chapter?: string): string {
  const cleanId = (topicId || '').trim();
  if (cleanId) return cleanId;
  const cleanChapter = (chapter || '').trim().toLowerCase();
  return cleanChapter ? `chapter:${cleanChapter}` : '';
}

export function buildLibraryTopicFilterOptions(params: {
  topics: ReadonlyArray<Pick<NoteTopic, 'topicId' | 'subjectId' | 'name' | 'order' | 'isActive'>>;
  notes: ReadonlyArray<Pick<PublicNoteItem, 'topicId' | 'chapter' | 'subjectId' | 'subject'>>;
  subjectFilter?: string;
}): TopicFilterOption[] {
  const { topics, notes, subjectFilter = '' } = params;
  const normalizedSubFilter = subjectFilter ? mapSubjectNameToSubjectId(subjectFilter) : '';

  const matchesSubject = (itemSubjectId: string, itemSubjectName = ''): boolean => {
    if (!normalizedSubFilter) return true;
    const mapped = mapSubjectNameToSubjectId(itemSubjectId || itemSubjectName);
    return mapped === normalizedSubFilter || itemSubjectId === subjectFilter;
  };

  const optionsMap = new Map<string, TopicFilterOption>();

  const sortedTopics = [...topics]
    .filter((t) => t.isActive !== false && matchesSubject(t.subjectId))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  for (const t of sortedTopics) {
    const value = normalizeTopicFilterKey(t.topicId, t.name);
    if (!value || !t.name.trim()) continue;
    if (!optionsMap.has(value)) {
      optionsMap.set(value, {
        value,
        label: t.name.trim(),
        subjectId: t.subjectId,
      });
    }
  }

  const chapterOptions: TopicFilterOption[] = [];
  for (const n of notes) {
    if (!matchesSubject(n.subjectId, n.subject)) continue;
    const value = normalizeTopicFilterKey(n.topicId, n.chapter);
    const label = (n.chapter || '').trim();
    if (!value || !label || optionsMap.has(value)) continue;
    optionsMap.set(value, {
      value,
      label,
      subjectId: n.subjectId || mapSubjectNameToSubjectId(n.subject),
    });
    chapterOptions.push(optionsMap.get(value)!);
  }

  return Array.from(optionsMap.values());
}

export function filterAndSortLibraryNotes(params: {
  notes: PublicNoteItem[];
  searchQuery?: string;
  subjectFilter?: string;
  topicFilter?: string;
  priorityFilter?: string;
  bookmarkedOnly?: boolean;
  bookmarkedIds?: Set<string>;
  subjectNameLookup?: Map<string, string>;
  topicNameLookup?: Map<string, string>;
}): {
  filteredNotes: PublicNoteItem[];
  featuredNotes: PublicNoteItem[];
  latestNotes: PublicNoteItem[];
} {
  const {
    notes,
    searchQuery = '',
    subjectFilter = '',
    topicFilter = '',
    priorityFilter = '',
    bookmarkedOnly = false,
    bookmarkedIds,
    subjectNameLookup,
    topicNameLookup,
  } = params;

  const q = searchQuery.trim().toLowerCase();
  const normalizedSubFilter = subjectFilter ? mapSubjectNameToSubjectId(subjectFilter) : '';
  const cleanTopicFilter = topicFilter.trim();
  const cleanTopicFilterLower = cleanTopicFilter.toLowerCase();

  const matching = notes.filter((n) => {
    if (normalizedSubFilter) {
      const noteSubId = mapSubjectNameToSubjectId(n.subjectId || n.subject);
      if (noteSubId !== normalizedSubFilter && n.subjectId !== subjectFilter) {
        return false;
      }
    }
    if (cleanTopicFilter) {
      const noteTopicKey = normalizeTopicFilterKey(n.topicId, n.chapter);
      const tName = (n.chapter || topicNameLookup?.get(n.topicId) || '').trim().toLowerCase();
      if (
        n.topicId !== cleanTopicFilter &&
        noteTopicKey !== cleanTopicFilter &&
        tName !== cleanTopicFilterLower
      ) {
        return false;
      }
    }
    if (!matchesLibraryPriorityFilter(n.priority, priorityFilter)) return false;
    if (bookmarkedOnly && bookmarkedIds && !bookmarkedIds.has(n.noteId)) return false;
    if (q) {
      const sName = n.subject || subjectNameLookup?.get(n.subjectId) || mapSubjectIdToDisplayName(n.subjectId);
      const tName = n.chapter || topicNameLookup?.get(n.topicId) || '';
      const hay = `${n.title} ${n.description} ${sName} ${tName} ${n.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = sortLibraryNotes(matching);
  const featuredNotes = sorted.filter((n) => isFeaturedNotePriority(n.priority));
  const latestNotes = [...sorted].sort((a, b) => {
    const timeA = Date.parse(a.publishedAt || a.createdAt || '') || 0;
    const timeB = Date.parse(b.publishedAt || b.createdAt || '') || 0;
    if (timeB !== timeA) return timeB - timeA;
    return (a.displayOrder || 999999) - (b.displayOrder || 999999);
  });

  return {
    filteredNotes: sorted,
    featuredNotes,
    latestNotes,
  };
}

export interface LibraryNoteFormPayloadInput {
  title: string;
  coverImageUrl: string;
  driveUrl: string;
  subject: string;
  subjectId?: string;
  priority: NotePriority;
  chapter: string;
  topicId?: string;
  description: string;
  status: NoteStatus;
  displayOrder?: number;
  tags?: string[];
  evidenceNotes?: string;
  historicalPaperYears?: number[];
  repetitionCount?: number | null;
  confidenceLevel?: NoteConfidenceLevel;
  lastReviewedDate?: string;
}

export function mapNoteToPublicItem(n: NoteItem): PublicNoteItem {
  const resolvedDriveUrl =
    (n.driveUrl || '').trim() ||
    (n.driveFileId ? normalizeDrivePdfUrl(n.driveFileId) : '');
  return {
    noteId: n.noteId,
    title: n.title,
    description: n.description,
    subjectId: n.subjectId,
    topicId: n.topicId,
    subject: n.subject || mapSubjectIdToDisplayName(n.subjectId),
    chapter: n.chapter,
    coverImageUrl: n.coverImageUrl,
    driveUrl: resolvedDriveUrl,
    driveFileName: n.driveFileName,
    mimeType: 'application/pdf',
    fileSize: n.fileSize,
    priority: n.priority,
    tags: n.tags,
    evidenceNotes: n.evidenceNotes,
    historicalPaperYears: n.historicalPaperYears,
    repetitionCount: n.repetitionCount,
    confidenceLevel: n.confidenceLevel,
    lastReviewedDate: n.lastReviewedDate,
    status: 'published',
    isArchived: false,
    displayOrder: n.displayOrder,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
    publishedAt: n.publishedAt,
  };
}

export function validateLibraryNoteFormInput(
  input: LibraryNoteFormPayloadInput,
  options: { existingCoverUrl?: string } = {},
): {
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  chapter: string;
  topicId: string;
  coverImageUrl: string;
  driveUrl: string;
  driveFileId: string;
  driveFileName: string;
  priority: NotePriority;
  status: NoteStatus;
  displayOrder: number;
} {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 200) {
    throw new Error('Note title must be between 2 and 200 characters.');
  }

  const driveUrl = input.driveUrl.trim();
  if (!isValidGoogleDrivePdfUrl(driveUrl)) {
    throw new Error(
      'Please enter a valid Google Drive PDF sharing link (e.g. https://drive.google.com/file/d/.../view?usp=sharing).',
    );
  }
  const driveFileId = extractGoogleDriveFileId(driveUrl);
  if (!driveFileId) {
    throw new Error('Could not extract a valid Google Drive File ID from that URL.');
  }

  const coverImageUrl = input.coverImageUrl.trim();
  if (/^data:application\/pdf/i.test(coverImageUrl)) {
    throw new Error('PDF binaries cannot be stored in Firestore. Paste a Google Drive sharing link instead.');
  }
  const cleanExistingCover = (options.existingCoverUrl || '').trim();
  if (/^data:/i.test(coverImageUrl) && coverImageUrl !== cleanExistingCover) {
    throw new Error(
      'Base64 data URL cover uploads are disabled on the Spark plan without Firebase Storage. Choose a bundled preset or paste an https:// or / image URL.',
    );
  }
  if (!isValidNewNoteCoverImageUrl(coverImageUrl, cleanExistingCover)) {
    throw new Error('Cover image must be a valid https:// URL, / path, or bundled preset.');
  }

  const subject = (input.subject.trim() || 'Biology').slice(0, 80);
  const subjectId = (input.subjectId || mapSubjectNameToSubjectId(subject)).slice(0, 120);
  const chapter = input.chapter.trim().slice(0, 200);
  const topicId = (
    input.topicId ||
    sanitizeSlugId(`topic_${subjectId.replace(/^subj_/, '')}`, chapter || 'general')
  ).slice(0, 120);

  const status = normalizeNoteStatus(input.status);
  const priority = normalizeNotePriority(input.priority) || 'normal';
  const rawOrder = Number(input.displayOrder ?? 0);
  const displayOrder = Number.isFinite(rawOrder)
    ? Math.max(0, Math.min(100000, Math.round(rawOrder)))
    : 0;

  return {
    title,
    description: input.description.trim().slice(0, 1500),
    subject,
    subjectId,
    chapter,
    topicId,
    coverImageUrl,
    driveUrl: driveUrl.slice(0, 1000),
    driveFileId,
    driveFileName: sanitizeDriveFileName(title),
    priority,
    status,
    displayOrder,
  };
}

export function buildCreateLibraryNoteDocumentFields(params: {
  noteId: string;
  createdBy: string;
  input: LibraryNoteFormPayloadInput;
}): Record<string, unknown> {
  const clean = validateLibraryNoteFormInput(params.input);
  return {
    noteId: params.noteId,
    title: clean.title,
    description: clean.description,
    subjectId: clean.subjectId,
    topicId: clean.topicId,
    subject: clean.subject,
    chapter: clean.chapter,
    coverImageUrl: clean.coverImageUrl,
    driveUrl: clean.driveUrl,
    driveFileId: clean.driveFileId,
    driveFileName: clean.driveFileName,
    mimeType: 'application/pdf',
    fileSize: 0,
    priority: clean.priority,
    tags: normalizeNoteTags(params.input.tags),
    evidenceNotes: (params.input.evidenceNotes || '').trim().slice(0, 1000),
    historicalPaperYears: normalizeHistoricalYears(params.input.historicalPaperYears),
    confidenceLevel: params.input.confidenceLevel || '',
    lastReviewedDate: (params.input.lastReviewedDate || '').trim().slice(0, 40),
    status: clean.status,
    isArchived: false,
    displayOrder: clean.displayOrder,
    createdBy: params.createdBy,
  };
}

export function buildUpdateLibraryNoteDocumentFields(
  input: LibraryNoteFormPayloadInput,
  existingCoverUrl = '',
): Record<string, unknown> {
  const clean = validateLibraryNoteFormInput(input, { existingCoverUrl });
  const payload: Record<string, unknown> = {
    title: clean.title,
    description: clean.description,
    subjectId: clean.subjectId,
    topicId: clean.topicId,
    subject: clean.subject,
    chapter: clean.chapter,
    coverImageUrl: clean.coverImageUrl,
    driveUrl: clean.driveUrl,
    driveFileId: clean.driveFileId,
    driveFileName: clean.driveFileName,
    priority: clean.priority,
    status: clean.status,
    displayOrder: clean.displayOrder,
  };

  if (clean.status === 'published') {
    payload.isArchived = false;
  }
  if (input.tags !== undefined) payload.tags = normalizeNoteTags(input.tags);
  if (input.evidenceNotes !== undefined) {
    payload.evidenceNotes = input.evidenceNotes.trim().slice(0, 1000);
  }
  if (input.historicalPaperYears !== undefined) {
    payload.historicalPaperYears = normalizeHistoricalYears(input.historicalPaperYears);
  }
  if (input.repetitionCount !== undefined) payload.repetitionCount = input.repetitionCount;
  if (input.confidenceLevel !== undefined) payload.confidenceLevel = input.confidenceLevel;
  if (input.lastReviewedDate !== undefined) {
    payload.lastReviewedDate = input.lastReviewedDate.trim().slice(0, 40);
  }
  return payload;
}

export function filterAdminNotes(params: {
  notes: NoteItem[];
  section: 'all_notes' | 'published' | 'drafts' | 'unpublished' | 'archived' | 'taxonomy';
  searchQuery?: string;
  subjectFilter?: string;
  statusFilter?: '' | NoteStatus;
  priorityFilter?: string;
  subjectNameLookup?: Map<string, string>;
  topicNameLookup?: Map<string, string>;
}): NoteItem[] {
  const {
    notes,
    section,
    searchQuery = '',
    subjectFilter = '',
    statusFilter = '',
    priorityFilter = '',
    subjectNameLookup,
    topicNameLookup,
  } = params;

  const q = searchQuery.trim().toLowerCase();
  const filterSubId = subjectFilter ? mapSubjectNameToSubjectId(subjectFilter) : '';

  return sortLibraryNotes(notes).filter((note) => {
    if (section === 'drafts' && (note.status !== 'draft' || note.isArchived)) return false;
    if (section === 'published' && (note.status !== 'published' || note.isArchived)) return false;
    if (section === 'unpublished' && (note.status !== 'unpublished' || note.isArchived)) return false;
    if (section === 'archived' && !note.isArchived) return false;
    if (
      section === 'all_notes' &&
      statusFilter &&
      (note.isArchived || note.status !== statusFilter)
    ) {
      return false;
    }
    if (filterSubId) {
      const noteSubId = mapSubjectNameToSubjectId(note.subjectId || note.subject);
      if (noteSubId !== filterSubId && note.subjectId !== filterSubId) return false;
    }
    if (!matchesLibraryPriorityFilter(note.priority, priorityFilter)) return false;
    if (q) {
      const sName =
        note.subject ||
        subjectNameLookup?.get(note.subjectId) ||
        mapSubjectIdToDisplayName(note.subjectId);
      const tName = note.chapter || topicNameLookup?.get(note.topicId) || '';
      const hay = `${note.title} ${note.description} ${note.driveFileName} ${note.driveUrl} ${sName} ${tName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}


