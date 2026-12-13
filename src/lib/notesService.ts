import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, runFirestoreSdkOp, runRestWithFreshToken } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  deleteDocumentViaRest,
  listCollectionViaRest,
  runPublishedNotesQueryViaRest,
  runStructuredQueryViaRest,
  upsertDocumentViaRest,
} from './firestoreRestFallback';
import {
  getCachedValue,
  getOrFetchCached,
  invalidateCachePrefix,
  setCacheValue,
} from './queryCache';
import {
  loadLocalRecentNoteViews,
  recordLocalRecentNoteView,
} from '../shared/recentNotesStorage';
import {
  buildCreateLibraryNoteDocumentFields,
  buildUpdateLibraryNoteDocumentFields,
  extractGoogleDriveFileId,
  mapNoteToPublicItem,
  mapSubjectIdToDisplayName,
  normalizeDrivePdfUrl,
  normalizeHistoricalYears,
  normalizeNotePriority,
  normalizeNoteStatus,
  normalizeNoteTags,
  sanitizeSlugId,
  sortLibraryNotes,
  type LibraryNoteFormPayloadInput,
  type NoteActivity,
  type NoteBookmark,
  type NoteConfidenceLevel,
  type NoteItem,
  type NotePriority,
  type NoteStatus,
  type NoteSubject,
  type NoteTopic,
  type PublicNoteItem,
} from '../shared/notesTypes';

function tsToIso(value: unknown, fallback = ''): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return fallback;
}

function mapSubjectDoc(id: string, d: Record<string, unknown>): NoteSubject {
  return {
    subjectId: String(d.subjectId || id),
    name: String(d.name || ''),
    order: Number(d.order || 0),
    isActive: d.isActive !== false,
    driveFolderId: String(d.driveFolderId || ''),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapTopicDoc(id: string, d: Record<string, unknown>): NoteTopic {
  return {
    topicId: String(d.topicId || id),
    subjectId: String(d.subjectId || ''),
    name: String(d.name || ''),
    order: Number(d.order || 0),
    isActive: d.isActive !== false,
    driveFolderId: String(d.driveFolderId || ''),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

export function mapFirestoreNoteDoc(id: string, d: Record<string, unknown>): NoteItem {
  const rawRep = d.repetitionCount;
  const repetitionCount =
    rawRep === null || rawRep === undefined || rawRep === ''
      ? null
      : Number.isFinite(Number(rawRep))
        ? Math.max(0, Math.round(Number(rawRep)))
        : null;

  const subjectId = String(d.subjectId || '');
  const rawDriveFileId = String(d.driveFileId || '');
  const rawDriveUrl = String(d.driveUrl || '');
  const resolvedDriveFileId =
    rawDriveFileId || (rawDriveUrl ? extractGoogleDriveFileId(rawDriveUrl) || '' : '');

  return {
    noteId: String(d.noteId || id),
    title: String(d.title || ''),
    description: String(d.description || ''),
    subjectId,
    topicId: String(d.topicId || ''),
    subject: String(d.subject || mapSubjectIdToDisplayName(subjectId) || ''),
    chapter: String(d.chapter || ''),
    coverImageUrl: String(d.coverImageUrl || ''),
    driveUrl: rawDriveUrl || (resolvedDriveFileId ? normalizeDrivePdfUrl(resolvedDriveFileId) : ''),
    driveFileId: resolvedDriveFileId,
    driveFileName: String(d.driveFileName || ''),
    mimeType: 'application/pdf',
    fileSize: Number(d.fileSize || 0),
    priority: normalizeNotePriority(d.priority),
    tags: normalizeNoteTags(d.tags),
    evidenceNotes: String(d.evidenceNotes || ''),
    historicalPaperYears: normalizeHistoricalYears(d.historicalPaperYears),
    repetitionCount,
    confidenceLevel: (['high', 'medium', 'low'].includes(String(d.confidenceLevel || ''))
      ? String(d.confidenceLevel)
      : '') as NoteConfidenceLevel,
    lastReviewedDate: String(d.lastReviewedDate || ''),
    status: normalizeNoteStatus(d.status),
    isArchived: Boolean(d.isArchived),
    displayOrder: Number.isFinite(Number(d.displayOrder))
      ? Math.max(0, Math.round(Number(d.displayOrder)))
      : 0,
    createdBy: String(d.createdBy || ''),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
    publishedAt: d.publishedAt ? tsToIso(d.publishedAt) : null,
  };
}

// ==========================================
// ADMIN NOTES LIBRARY CRUD (FIRESTORE)
// ==========================================

export type CreateAdminLibraryNoteInput = LibraryNoteFormPayloadInput;
export type UpdateAdminLibraryNoteInput = LibraryNoteFormPayloadInput;

function generateLibraryNoteId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 10);
  return `note_${Date.now()}_${rand}`.slice(0, 120);
}

export async function fetchAdminNotesBundle(forceRefresh = false): Promise<{
  subjects: NoteSubject[];
  topics: NoteTopic[];
  notes: NoteItem[];
}> {
  if (forceRefresh) {
    invalidateCachePrefix('notes:admin:');
  }
  return getOrFetchCached('notes:admin:bundle', 30_000, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const [subSnap, topSnap, noteSnap] = await Promise.all([
            getDocs(collection(db, 'noteSubjects')),
            getDocs(collection(db, 'noteTopics')),
            getDocs(collection(db, 'notes')),
          ]);

          const subjects = subSnap.docs
            .map((d) => mapSubjectDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => a.order - b.order);
          const topics = topSnap.docs
            .map((d) => mapTopicDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => a.order - b.order);
          const notes = sortLibraryNotes(
            noteSnap.docs.map((d) => mapFirestoreNoteDoc(d.id, d.data() as Record<string, unknown>)),
          );

          return { subjects, topics, notes };
        },
        auth.currentUser
          ? async () =>
              runRestWithFreshToken(async (idToken) => {
                const [subRows, topRows, noteRows] = await Promise.all([
                  listCollectionViaRest('noteSubjects', idToken),
                  listCollectionViaRest('noteTopics', idToken),
                  listCollectionViaRest('notes', idToken),
                ]);
                return {
                  subjects: subRows
                    .map((r) => mapSubjectDoc(r.id, r.data))
                    .sort((a, b) => a.order - b.order),
                  topics: topRows
                    .map((r) => mapTopicDoc(r.id, r.data))
                    .sort((a, b) => a.order - b.order),
                  notes: sortLibraryNotes(noteRows.map((r) => mapFirestoreNoteDoc(r.id, r.data))),
                };
              })
          : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    }
  });
}

export async function createAdminLibraryNote(
  input: CreateAdminLibraryNoteInput,
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as the authorized administrator first.');
  }

  const noteId = generateLibraryNoteId();
  const baseFields = buildCreateLibraryNoteDocumentFields({
    noteId,
    createdBy: currentUser.uid,
    input,
  });

  const payload: Record<string, unknown> = {
    ...baseFields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    publishedAt: baseFields.status === 'published' ? serverTimestamp() : null,
  };

  const path = `notes/${noteId}`;
  try {
    await setDoc(doc(db, 'notes', noteId), payload);
    invalidateCachePrefix('notes:');
    return noteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminLibraryNote(
  noteId: string,
  updates: UpdateAdminLibraryNoteInput,
  options: { existingCoverUrl?: string } = {},
): Promise<void> {
  const baseFields = buildUpdateLibraryNoteDocumentFields(updates, options.existingCoverUrl);
  const path = `notes/${noteId}`;

  const payload: Record<string, unknown> = {
    ...baseFields,
    updatedAt: serverTimestamp(),
  };

  if (baseFields.status === 'published') {
    payload.publishedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'notes', noteId), payload);
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdminNoteQuickFields(
  noteId: string,
  patch: { priority?: NotePriority; displayOrder?: number; status?: NoteStatus },
): Promise<void> {
  const path = `notes/${noteId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.priority !== undefined) {
    payload.priority = normalizeNotePriority(patch.priority) || 'normal';
  }
  if (patch.displayOrder !== undefined) {
    payload.displayOrder = Math.max(0, Math.min(100000, Math.round(patch.displayOrder)));
  }
  if (patch.status !== undefined) {
    const nextStatus = normalizeNoteStatus(patch.status);
    payload.status = nextStatus;
    if (nextStatus === 'published') {
      payload.isArchived = false;
      payload.publishedAt = serverTimestamp();
    }
  }
  try {
    await updateDoc(doc(db, 'notes', noteId), payload);
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderAdminNotes(
  pairs: Array<{ noteId: string; displayOrder: number }>,
): Promise<void> {
  if (pairs.length === 0) return;
  const path = 'notes';
  try {
    const batch = writeBatch(db);
    for (const pair of pairs) {
      batch.update(doc(db, 'notes', pair.noteId), {
        displayOrder: Math.max(0, Math.min(100000, Math.round(pair.displayOrder))),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminNote(noteId: string): Promise<void> {
  const path = `notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'notes', noteId));
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function transitionAdminNoteStatus(
  noteId: string,
  action: 'publish' | 'unpublish' | 'draft' | 'archive' | 'restore',
): Promise<void> {
  const path = `notes/${noteId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (action === 'publish') {
      payload.status = 'published';
      payload.isArchived = false;
      payload.publishedAt = serverTimestamp();
    } else if (action === 'unpublish') {
      payload.status = 'unpublished';
    } else if (action === 'draft') {
      payload.status = 'draft';
    } else if (action === 'archive') {
      payload.status = 'unpublished';
      payload.isArchived = true;
    } else if (action === 'restore') {
      payload.isArchived = false;
      payload.status = 'draft';
    }
    await updateDoc(doc(db, 'notes', noteId), payload);
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAdminNoteSubject(input: {
  name: string;
  order: number;
  isActive: boolean;
}): Promise<string> {
  const subjectId = sanitizeSlugId('subj', input.name);
  const path = `noteSubjects/${subjectId}`;
  try {
    const existing = await getDoc(doc(db, 'noteSubjects', subjectId));
    if (existing.exists()) {
      throw new Error(`Subject "${input.name}" already exists.`);
    }
    await setDoc(doc(db, 'noteSubjects', subjectId), {
      subjectId,
      name: input.name.trim(),
      order: Math.max(0, Math.min(1000, Math.round(input.order))),
      isActive: input.isActive,
      driveFolderId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('notes:');
    return subjectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminNoteSubject(
  subjectId: string,
  updates: { name: string; order: number; isActive: boolean },
): Promise<void> {
  const path = `noteSubjects/${subjectId}`;
  try {
    await updateDoc(doc(db, 'noteSubjects', subjectId), {
      name: updates.name.trim(),
      order: Math.max(0, Math.min(1000, Math.round(updates.order))),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAdminNoteTopic(input: {
  subjectId: string;
  name: string;
  order: number;
  isActive: boolean;
}): Promise<string> {
  const topicId = sanitizeSlugId(`topic_${input.subjectId.replace(/^subj_/, '')}`, input.name);
  const path = `noteTopics/${topicId}`;
  try {
    const existing = await getDoc(doc(db, 'noteTopics', topicId));
    if (existing.exists()) {
      throw new Error(`Topic "${input.name}" already exists in this subject.`);
    }
    await setDoc(doc(db, 'noteTopics', topicId), {
      topicId,
      subjectId: input.subjectId,
      name: input.name.trim(),
      order: Math.max(0, Math.min(1000, Math.round(input.order))),
      isActive: input.isActive,
      driveFolderId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('notes:');
    return topicId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminNoteTopic(
  topicId: string,
  updates: { subjectId: string; name: string; order: number; isActive: boolean },
): Promise<void> {
  const path = `noteTopics/${topicId}`;
  try {
    await updateDoc(doc(db, 'noteTopics', topicId), {
      subjectId: updates.subjectId,
      name: updates.name.trim(),
      order: Math.max(0, Math.min(1000, Math.round(updates.order))),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
    invalidateCachePrefix('notes:');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==========================================
// STUDENT NOTES LIBRARY & BOOKMARKS
// ==========================================

interface ActiveNotesTaxonomyCache {
  subjects: NoteSubject[];
  topics: NoteTopic[];
}

interface StudentNotesUserStateCache {
  bookmarkedNoteIds: string[];
}

const NOTE_TAXONOMY_CACHE_TTL_MS = 15 * 60_000;
const NOTE_CATALOG_CACHE_TTL_MS = 5 * 60_000;
const NOTE_USER_STATE_CACHE_TTL_MS = 60_000;

function mapActiveTaxonomy(params: {
  rawSubjects: Array<{ id: string; data: Record<string, unknown> }>;
  rawTopics: Array<{ id: string; data: Record<string, unknown> }>;
}): ActiveNotesTaxonomyCache {
  const subjects = params.rawSubjects
    .map((d) => mapSubjectDoc(d.id, d.data))
    .sort((a, b) => a.order - b.order);
  const activeSubjectIds = new Set(subjects.map((s) => s.subjectId));

  const topics = params.rawTopics
    .map((d) => mapTopicDoc(d.id, d.data))
    .filter((t) => activeSubjectIds.size === 0 || activeSubjectIds.has(t.subjectId))
    .sort((a, b) => a.order - b.order);

  return { subjects, topics };
}

function mapPublishedNotesList(
  rawNotes: Array<{ id: string; data: Record<string, unknown> }>,
): PublicNoteItem[] {
  return sortLibraryNotes(
    rawNotes
      .map((d) => mapFirestoreNoteDoc(d.id, d.data))
      .filter((n) => n.status === 'published' && !n.isArchived),
  ).map(mapNoteToPublicItem);
}

function mapStudentNoteBookmarks(
  rawBookmarks: Array<{ id: string; data: Record<string, unknown> }>,
): StudentNotesUserStateCache {
  const bookmarkedNoteIds = rawBookmarks
    .map((d) => String((d.data as Partial<NoteBookmark>).noteId || ''))
    .filter(Boolean);
  return { bookmarkedNoteIds };
}

async function fetchActiveNotesTaxonomy(): Promise<ActiveNotesTaxonomyCache> {
  return getOrFetchCached('notes:taxonomy:active', NOTE_TAXONOMY_CACHE_TTL_MS, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const [subSnap, topSnap] = await Promise.all([
            getDocs(query(collection(db, 'noteSubjects'), where('isActive', '==', true))),
            getDocs(query(collection(db, 'noteTopics'), where('isActive', '==', true))),
          ]);
          return mapActiveTaxonomy({
            rawSubjects: subSnap.docs.map((d) => ({
              id: d.id,
              data: d.data() as Record<string, unknown>,
            })),
            rawTopics: topSnap.docs.map((d) => ({
              id: d.id,
              data: d.data() as Record<string, unknown>,
            })),
          });
        },
        auth.currentUser
          ? async () => {
              const idToken = await auth.currentUser!.getIdToken();
              const [rawSubjects, rawTopics] = await Promise.all([
                runStructuredQueryViaRest({
                  collectionId: 'noteSubjects',
                  filters: [{ fieldPath: 'isActive', value: true }],
                  limitCount: 200,
                  idToken,
                }),
                runStructuredQueryViaRest({
                  collectionId: 'noteTopics',
                  filters: [{ fieldPath: 'isActive', value: true }],
                  limitCount: 300,
                  idToken,
                }),
              ]);
              return mapActiveTaxonomy({ rawSubjects, rawTopics });
            }
          : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'noteSubjects');
    }
  });
}

async function fetchPublishedNotesList(): Promise<{
  notes: PublicNoteItem[];
  isIncomplete: boolean;
}> {
  return getOrFetchCached('notes:published:list', NOTE_CATALOG_CACHE_TTL_MS, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const noteSnap = await getDocs(
            query(
              collection(db, 'notes'),
              where('status', '==', 'published'),
              where('isArchived', '==', false),
            ),
          );
          return {
            notes: mapPublishedNotesList(
              noteSnap.docs.map((d) => ({
                id: d.id,
                data: d.data() as Record<string, unknown>,
              })),
            ),
            isIncomplete: false,
          };
        },
        auth.currentUser
          ? async () => {
              const idToken = await auth.currentUser!.getIdToken();
              const { rows: rawNotes, hasMore } = await runPublishedNotesQueryViaRest(idToken);
              return {
                notes: mapPublishedNotesList(rawNotes),
                isIncomplete: hasMore,
              };
            }
          : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    }
  });
}

async function fetchStudentNotesUserState(uid: string): Promise<StudentNotesUserStateCache> {
  return getOrFetchCached(`notes:user:${uid}`, NOTE_USER_STATE_CACHE_TTL_MS, async () => {
    try {
      return await runFirestoreSdkOp(
        async () => {
          const bmSnap = await getDocs(
            query(collection(db, 'noteBookmarks'), where('userId', '==', uid)),
          );
          return mapStudentNoteBookmarks(
            bmSnap.docs.map((d) => ({
              id: d.id,
              data: d.data() as Record<string, unknown>,
            })),
          );
        },
        auth.currentUser
          ? async () => {
              const idToken = await auth.currentUser!.getIdToken();
              const rawBookmarks = await runStructuredQueryViaRest({
                collectionId: 'noteBookmarks',
                filters: [{ fieldPath: 'userId', value: uid }],
                limitCount: 300,
                idToken,
              });
              return mapStudentNoteBookmarks(rawBookmarks);
            }
          : undefined,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'noteBookmarks');
    }
  });
}

export async function fetchStudentStudyMaterials(uid: string): Promise<{
  subjects: NoteSubject[];
  topics: NoteTopic[];
  notes: PublicNoteItem[];
  isCatalogIncomplete: boolean;
  bookmarkedNoteIds: string[];
  recentActivity: NoteActivity[];
}> {
  const [taxonomy, notesPayload, userState] = await Promise.all([
    fetchActiveNotesTaxonomy(),
    fetchPublishedNotesList(),
    fetchStudentNotesUserState(uid),
  ]);
  return {
    subjects: taxonomy.subjects,
    topics: taxonomy.topics,
    notes: notesPayload.notes,
    isCatalogIncomplete: notesPayload.isIncomplete,
    bookmarkedNoteIds: userState.bookmarkedNoteIds,
    recentActivity: loadLocalRecentNoteViews(uid),
  };
}

export async function toggleStudentNoteBookmark(
  uid: string,
  noteId: string,
  currentlyBookmarked: boolean,
): Promise<boolean> {
  const bookmarkId = `${uid}_${noteId}`.slice(0, 128);
  const path = `noteBookmarks/${bookmarkId}`;
  try {
    const result = await runFirestoreSdkOp(
      async () => {
        const ref = doc(db, 'noteBookmarks', bookmarkId);
        if (currentlyBookmarked) {
          await deleteDoc(ref);
          return false;
        }
        await setDoc(ref, {
          id: bookmarkId,
          userId: uid,
          noteId,
          createdAt: serverTimestamp(),
        });
        return true;
      },
      auth.currentUser
        ? async () => {
            const idToken = await auth.currentUser!.getIdToken();
            if (currentlyBookmarked) {
              await deleteDocumentViaRest(path, idToken);
              return false;
            }
            await upsertDocumentViaRest({
              relativePath: path,
              fields: {
                id: bookmarkId,
                userId: uid,
                noteId,
              },
              serverTimestampFields: ['createdAt'],
              idToken,
            });
            return true;
          }
        : undefined,
    );
    const userCacheKey = `notes:user:${uid}`;
    const cachedUserState = getCachedValue<StudentNotesUserStateCache>(userCacheKey);
    if (cachedUserState) {
      const nextBookmarked = result
        ? Array.from(new Set([...cachedUserState.bookmarkedNoteIds, noteId]))
        : cachedUserState.bookmarkedNoteIds.filter((id) => id !== noteId);
      setCacheValue(userCacheKey, NOTE_USER_STATE_CACHE_TTL_MS, {
        ...cachedUserState,
        bookmarkedNoteIds: nextBookmarked,
      });
    } else {
      invalidateCachePrefix(userCacheKey);
    }
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordStudentNoteView(
  uid: string,
  noteId: string,
): Promise<NoteActivity[]> {
  return recordLocalRecentNoteView(uid, noteId);
}
