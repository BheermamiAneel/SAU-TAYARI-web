import test from 'node:test';
import assert from 'node:assert/strict';
import type { Response } from 'express';
import {
  extractGoogleDriveFileId,
  filterAndSortLibraryNotes,
  isValidGoogleDrivePdfUrl,
  isValidNoteCoverImageUrl,
  matchesLibraryPriorityFilter,
  type NoteItem,
  type PublicNoteItem,
} from '../src/shared/notesTypes';
import type { VerifiedStudentContext } from './authMiddleware';
import type { DriveClient } from './driveService';
import { toFirestoreFields } from './firestoreRestClient';
import { HttpRequestError } from './mcqUploadService';
import {
  getVerifiedPublishedNoteForStudent,
  listStudentPublishedNotes,
  streamStudentNotePdf,
  toPublicNoteItem,
  type NotesDataRepo,
} from './notesService';

const STUDENT_CTX: VerifiedStudentContext = {
  uid: 'student-lib-1',
  email: 'student@sau.edu.pk',
  emailVerified: true,
  isAdmin: false,
  idToken: 'student-token',
};

function makeNote(overrides: Partial<NoteItem> = {}): NoteItem {
  return {
    noteId: 'note_1',
    title: 'Cell Biology High-Yield Summary',
    description: 'Comprehensive cell structure and organelles guide.',
    subjectId: 'subj_biology',
    topicId: 'topic_bio_cell_biology',
    subject: 'Biology',
    chapter: 'Cell Biology',
    coverImageUrl: '',
    driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
    driveFileId: '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
    driveFileName: 'Cell-Biology.pdf',
    mimeType: 'application/pdf',
    fileSize: 0,
    priority: 'featured',
    tags: [],
    evidenceNotes: '',
    historicalPaperYears: [],
    repetitionCount: null,
    confidenceLevel: '',
    lastReviewedDate: '',
    status: 'published',
    isArchived: false,
    displayOrder: 1,
    createdBy: 'admin-uid',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    publishedAt: '2026-10-02T10:00:00.000Z',
    ...overrides,
  };
}

test('extractGoogleDriveFileId and isValidGoogleDrivePdfUrl handle standard Drive link formats and reject folders/other hosts', () => {
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz0123'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz0123'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
  );
  assert.equal(
    extractGoogleDriveFileId('https://docs.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/edit'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
  );

  assert.equal(isValidGoogleDrivePdfUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view'), true);
  assert.equal(isValidGoogleDrivePdfUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz0123'), false);
  assert.equal(isValidGoogleDrivePdfUrl('https://example.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view'), false);
  assert.equal(isValidGoogleDrivePdfUrl('http://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view'), false);
});

test('isValidNoteCoverImageUrl permits empty, https URLs, local asset paths, and valid image data URIs while blocking scripts', () => {
  assert.equal(isValidNoteCoverImageUrl(''), true);
  assert.equal(isValidNoteCoverImageUrl('/images/cover.jpg'), true);
  assert.equal(isValidNoteCoverImageUrl('https://cdn.example.com/cover.webp'), true);
  assert.equal(isValidNoteCoverImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isValidNoteCoverImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isValidNoteCoverImageUrl('javascript:alert(1)'), false);
});

test('filterAndSortLibraryNotes handles search, subject, priority normalization, bookmarks, and displayOrder sorting', () => {
  const notes: PublicNoteItem[] = [
    toPublicNoteItem(
      makeNote({
        noteId: 'n1',
        title: 'Organic Chemistry Mechanisms',
        subject: 'Chemistry',
        subjectId: 'subj_chemistry',
        chapter: 'Hydrocarbons',
        priority: 'normal',
        displayOrder: 2,
        publishedAt: '2026-10-01T10:00:00.000Z',
      }),
    ),
    toPublicNoteItem(
      makeNote({
        noteId: 'n2',
        title: 'Cell Biology High-Yield Guide',
        subject: 'Biology',
        subjectId: 'subj_biology',
        chapter: 'Cell Biology',
        priority: 'featured',
        displayOrder: 1,
        publishedAt: '2026-10-03T10:00:00.000Z',
      }),
    ),
    toPublicNoteItem(
      makeNote({
        noteId: 'n3',
        title: 'Electrostatics Formula Bank',
        subject: 'Physics',
        subjectId: 'subj_physics',
        chapter: 'Electrostatics',
        priority: 'high_priority',
        displayOrder: 3,
        publishedAt: '2026-10-05T10:00:00.000Z',
      }),
    ),
  ];

  const all = filterAndSortLibraryNotes({ notes });
  assert.deepEqual(
    all.filteredNotes.map((n) => n.noteId),
    ['n2', 'n1', 'n3'],
  );
  assert.deepEqual(
    all.featuredNotes.map((n) => n.noteId),
    ['n2'],
  );
  assert.deepEqual(
    all.latestNotes.map((n) => n.noteId),
    ['n3', 'n2', 'n1'],
  );

  const searchRes = filterAndSortLibraryNotes({
    notes,
    searchQuery: 'hydrocarbons',
  });
  assert.deepEqual(
    searchRes.filteredNotes.map((n) => n.noteId),
    ['n1'],
  );

  const physicsHigh = filterAndSortLibraryNotes({
    notes,
    subjectFilter: 'Physics',
    priorityFilter: 'high_priority',
  });
  assert.deepEqual(
    physicsHigh.filteredNotes.map((n) => n.noteId),
    ['n3'],
  );

  assert.equal(matchesLibraryPriorityFilter('very_high', 'featured'), true);
  assert.equal(matchesLibraryPriorityFilter('high', 'high_priority'), true);
  assert.equal(matchesLibraryPriorityFilter('', 'normal'), true);
});

test('toPublicNoteItem preserves driveUrl for direct student access while stripping internal driveFileId', () => {
  const pub = toPublicNoteItem(makeNote());
  assert.equal(
    pub.driveUrl,
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
  );
  assert.equal('driveFileId' in pub, false);
  assert.equal(pub.subject, 'Biology');
  assert.equal(pub.chapter, 'Cell Biology');
});

test('URL-linked published notes work without seeded noteTopics, reject unpublished notes, and fall back to shared Drive streaming', async () => {
  const store = new Map<string, Record<string, unknown>>();
  store.set('notes/note_pub', {
    ...makeNote({ noteId: 'note_pub', status: 'published', isArchived: false }),
  });
  store.set('notes/note_unpub', {
    ...makeNote({ noteId: 'note_unpub', status: 'unpublished', isArchived: false }),
  });

  const repo: NotesDataRepo = {
    async getDoc(docPath) {
      const data = store.get(docPath);
      if (!data) return null;
      return {
        name: `projects/nodal-quasar-n8f9p/databases/db/documents/${docPath}`,
        fields: toFirestoreFields(data),
      };
    },
    async listCollection(colPath) {
      const prefix = `${colPath}/`;
      return Array.from(store.entries())
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => ({
          id: k.slice(prefix.length),
          data: v,
          rawFields: toFirestoreFields(v),
        }));
    },
    async upsertDoc() {
      return {};
    },
    async patchDoc() {
      return {};
    },
  };

  const listed = await listStudentPublishedNotes({ student: STUDENT_CTX, repo });
  assert.equal(listed.items.length, 1);
  assert.equal(listed.items[0].noteId, 'note_pub');
  assert.equal(
    listed.items[0].driveUrl,
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
  );
  assert.equal('driveFileId' in listed.items[0], false);

  await assert.rejects(
    () =>
      getVerifiedPublishedNoteForStudent({
        student: STUDENT_CTX,
        noteId: 'note_unpub',
        repo,
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 403,
  );

  const sharedCalls: string[] = [];
  const noOAuthDrive: DriveClient = {
    hasServerRefreshConfig: () => false,
    hasActiveSessionToken: () => false,
    setSessionToken: () => undefined,
    clearSessionToken: async () => undefined,
    resolveAccessToken: async () => {
      throw new HttpRequestError(409, 'Google Drive is not connected yet.');
    },
    getAboutUser: async () => ({ emailAddress: '', displayName: '' }),
    findOrCreateFolder: async () => ({ id: 'f1', name: 'root', created: false }),
    uploadPdfResumable: async () => ({
      driveFileId: 'id',
      driveFileName: 'f.pdf',
      fileSize: 10,
      mimeType: 'application/pdf',
    }),
    getFileMetadata: async () => ({
      id: 'id',
      name: 'f.pdf',
      mimeType: 'application/pdf',
      size: 10,
      trashed: false,
    }),
    streamFileToResponse: async () => {
      throw new Error('Should not be called without OAuth');
    },
    streamSharedDrivePdf: async ({ driveFileId, mode, res }) => {
      sharedCalls.push(`${driveFileId}:${mode}`);
      res.status(200);
      res.end(Buffer.from('%PDF-1.4\nshared\n'));
    },
  };

  let statusCode = 0;
  let body: Buffer = Buffer.alloc(0);
  const fakeRes = {
    headersSent: false,
    status(c: number) {
      statusCode = c;
      return fakeRes;
    },
    setHeader() {
      return fakeRes;
    },
    on() {
      return fakeRes;
    },
    off() {
      return fakeRes;
    },
    end(buf?: Buffer) {
      if (buf) body = buf;
    },
  } as unknown as Response;

  await streamStudentNotePdf({
    student: STUDENT_CTX,
    noteId: 'note_pub',
    mode: 'preview',
    res: fakeRes,
    drive: noOAuthDrive,
    repo,
  });

  assert.equal(statusCode, 200);
  assert.equal(body.toString().startsWith('%PDF-1.4'), true);
  assert.deepEqual(sharedCalls, ['1AbCdEfGhIjKlMnOpQrStUvWxYz0123:preview']);
});
