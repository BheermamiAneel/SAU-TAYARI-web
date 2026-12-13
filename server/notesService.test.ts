import test from 'node:test';
import assert from 'node:assert/strict';
import type { Response } from 'express';
import {
  verifyStudentRequest,
  HttpAuthError,
  type VerifiedAdminContext,
  type VerifiedStudentContext,
} from './authMiddleware';
import type { DriveClient } from './driveService';
import { toFirestoreFields } from './firestoreRestClient';
import {
  getVerifiedPublishedNoteForStudent,
  listStudentPublishedNotes,
  setupDriveFolderHierarchy,
  streamStudentNotePdf,
  uploadNoteWithDrive,
  type NotesDataRepo,
} from './notesService';
import { HttpRequestError } from './mcqUploadService';

const ADMIN_CTX: VerifiedAdminContext = {
  uid: 'admin-uid',
  email: 'aneelbheermani@gmail.com',
  emailVerified: true,
  idToken: 'admin-token',
};

const STUDENT_CTX: VerifiedStudentContext = {
  uid: 'student-uid-1',
  email: 'student@sau.edu.pk',
  emailVerified: true,
  isAdmin: false,
  idToken: 'student-token',
};

function createMemoryRepo(): {
  store: Map<string, Record<string, unknown>>;
  repo: NotesDataRepo;
} {
  const store = new Map<string, Record<string, unknown>>();
  const now = new Date().toISOString();

  const repo: NotesDataRepo = {
    async getDoc(docPath) {
      const data = store.get(docPath);
      if (!data) return null;
      return {
        name: `projects/nodal-quasar-n8f9p/databases/ai-studio-sautayari-5c764d3b-6a0e-4b1b-aa52-d8b2b1114ed7/documents/${docPath}`,
        fields: toFirestoreFields(data),
      };
    },
    async listCollection(collectionPath) {
      const prefix = `${collectionPath}/`;
      const out: Array<{ id: string; data: Record<string, unknown>; rawFields: Record<string, any> }> = [];
      for (const [k, v] of store.entries()) {
        if (k.startsWith(prefix)) {
          const id = k.slice(prefix.length);
          out.push({ id, data: v, rawFields: toFirestoreFields(v) });
        }
      }
      return out;
    },
    async upsertDoc({ relativePath, fields }) {
      const existing = store.get(relativePath);
      store.set(relativePath, {
        ...fields,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        ...(fields.status === 'published' ? { publishedAt: now } : {}),
      });
      return { updateTime: now };
    },
    async patchDoc({ relativePath, updates }) {
      const existing = store.get(relativePath) || {};
      store.set(relativePath, { ...existing, ...updates, updatedAt: now });
      return { updateTime: now };
    },
  };

  return { store, repo };
}

function createFakeDrive(options?: { failUpload?: boolean }): {
  createdFolders: Array<{ name: string; parentId?: string }>;
  streamedCalls: Array<{ driveFileId: string; mode: string }>;
  drive: DriveClient;
} {
  const createdFolders: Array<{ name: string; parentId?: string }> = [];
  const folderMap = new Map<string, string>();
  const streamedCalls: Array<{ driveFileId: string; mode: string }> = [];
  let seq = 1;

  const drive: DriveClient = {
    hasServerRefreshConfig: () => true,
    hasActiveSessionToken: () => true,
    setSessionToken: () => undefined,
    clearSessionToken: async () => undefined,
    resolveAccessToken: async () => ({
      accessToken: 'fake-drive-token',
      mode: 'server_refresh_token',
    }),
    getAboutUser: async () => ({
      emailAddress: 'aneelbheermani@gmail.com',
      displayName: 'Aneel',
    }),
    findOrCreateFolder: async (_token, folderName, parentId) => {
      const key = `${parentId || 'root'}::${folderName}`;
      const existing = folderMap.get(key);
      if (existing) {
        return { id: existing, name: folderName, created: false };
      }
      const id = `drive_folder_${seq++}`;
      folderMap.set(key, id);
      createdFolders.push({ name: folderName, parentId });
      return { id, name: folderName, created: true };
    },
    uploadPdfResumable: async ({ fileName, buffer }) => {
      if (options?.failUpload) {
        throw new HttpRequestError(502, 'Simulated Google Drive outage.');
      }
      return {
        driveFileId: `drive_file_${seq++}`,
        driveFileName: fileName,
        fileSize: buffer.length,
        mimeType: 'application/pdf',
      };
    },
    getFileMetadata: async (_token, driveFileId) => ({
      id: driveFileId,
      name: 'note.pdf',
      mimeType: 'application/pdf',
      size: 1024,
      trashed: false,
    }),
    streamFileToResponse: async ({ driveFileId, mode, res }) => {
      streamedCalls.push({ driveFileId, mode });
      res.status(200);
      res.end(Buffer.from('%PDF-1.4\n%fake\n'));
    },
    streamSharedDrivePdf: async ({ driveFileId, mode, res }) => {
      streamedCalls.push({ driveFileId, mode: `shared:${mode}` });
      res.status(200);
      res.end(Buffer.from('%PDF-1.4\n%shared-fake\n'));
    },
  };

  return { createdFolders, streamedCalls, drive };
}

test('verifyStudentRequest rejects unauthenticated, suspended, and missing profiles', async () => {
  await assert.rejects(
    () => verifyStudentRequest(undefined),
    (err: unknown) => err instanceof HttpAuthError && err.status === 401,
  );

  await assert.rejects(
    () =>
      verifyStudentRequest(
        'Bearer bad-token',
        async () => {
          throw new Error('expired');
        },
        async () => ({ status: 'active' }),
      ),
    (err: unknown) => err instanceof HttpAuthError && err.status === 401,
  );

  await assert.rejects(
    () =>
      verifyStudentRequest(
        'Bearer valid-token',
        async () => ({ uid: 'u1', email: 's@sau.edu.pk', email_verified: true }),
        async () => ({ status: 'suspended' }),
      ),
    (err: unknown) => err instanceof HttpAuthError && err.status === 403,
  );

  const ok = await verifyStudentRequest(
    'Bearer valid-token',
    async () => ({ uid: 'u1', email: 's@sau.edu.pk', email_verified: true }),
    async () => ({ status: 'active' }),
  );
  assert.equal(ok.uid, 'u1');
  assert.equal(ok.isAdmin, false);
});

test('setupDriveFolderHierarchy is idempotent and does not duplicate folders on repeat sync', async () => {
  const { store, repo } = createMemoryRepo();
  const { createdFolders, drive } = createFakeDrive();

  const first = await setupDriveFolderHierarchy({ admin: ADMIN_CTX, drive, repo });
  assert.ok(first.createdFoldersCount > 10);
  assert.ok(first.rootFolderId);
  assert.ok(store.get('noteSubjects/subj_biology')?.driveFolderId);

  const countAfterFirst = createdFolders.length;
  const second = await setupDriveFolderHierarchy({ admin: ADMIN_CTX, drive, repo });
  assert.equal(second.createdFoldersCount, 0);
  assert.equal(createdFolders.length, countAfterFirst);
});

test('uploadNoteWithDrive rejects non-PDFs, prevents orphan Firestore docs on Drive failure, and detects duplicates', async () => {
  const { store, repo } = createMemoryRepo();
  const { drive } = createFakeDrive();
  await setupDriveFolderHierarchy({ admin: ADMIN_CTX, drive, repo });

  await assert.rejects(
    () =>
      uploadNoteWithDrive({
        admin: ADMIN_CTX,
        drive,
        repo,
        fileBuffer: Buffer.from('not a pdf file'),
        originalFileName: 'fake.pdf',
        mimeType: 'application/pdf',
        input: {
          title: 'Invalid Note',
          subjectId: 'subj_biology',
          topicId: 'topic_bio_cell_biology',
        },
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 400,
  );

  const failingDrive = createFakeDrive({ failUpload: true }).drive;
  await assert.rejects(
    () =>
      uploadNoteWithDrive({
        admin: ADMIN_CTX,
        drive: failingDrive,
        repo,
        fileBuffer: Buffer.from('%PDF-1.4\nbody'),
        originalFileName: 'cell-notes.pdf',
        mimeType: 'application/pdf',
        input: {
          title: 'Cell Biology Summary',
          subjectId: 'subj_biology',
          topicId: 'topic_bio_cell_biology',
          publishNow: true,
        },
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 502,
  );
  const notesAfterFailure = Array.from(store.keys()).filter((k) => k.startsWith('notes/'));
  assert.equal(notesAfterFailure.length, 0);

  const created = await uploadNoteWithDrive({
    admin: ADMIN_CTX,
    drive,
    repo,
    fileBuffer: Buffer.from('%PDF-1.4\nvalid-content'),
    originalFileName: 'cell-notes.pdf',
    mimeType: 'application/pdf',
    input: {
      title: 'Cell Biology Summary',
      subjectId: 'subj_biology',
      topicId: 'topic_bio_cell_biology',
      priority: 'very_high',
      tags: ['Very High Priority', 'Frequently Repeated'],
      publishNow: true,
    },
  });
  assert.equal(created.note.status, 'published');
  assert.ok(created.note.driveFileId.startsWith('drive_file_'));

  await assert.rejects(
    () =>
      uploadNoteWithDrive({
        admin: ADMIN_CTX,
        drive,
        repo,
        fileBuffer: Buffer.from('%PDF-1.4\ndup-content'),
        originalFileName: 'cell-notes.pdf',
        mimeType: 'application/pdf',
        input: {
          title: 'Cell Biology Summary',
          subjectId: 'subj_biology',
          topicId: 'topic_bio_cell_biology',
        },
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 409,
  );
});

test('student APIs hide drafts and archived notes, strip driveFileId, and stream only published notes', async () => {
  const { store, repo } = createMemoryRepo();
  const { streamedCalls, drive } = createFakeDrive();
  await setupDriveFolderHierarchy({ admin: ADMIN_CTX, drive, repo });

  const publishedRes = await uploadNoteWithDrive({
    admin: ADMIN_CTX,
    drive,
    repo,
    fileBuffer: Buffer.from('%PDF-1.4\npublished'),
    originalFileName: 'enzymes.pdf',
    mimeType: 'application/pdf',
    input: {
      title: 'Enzymes Guide',
      subjectId: 'subj_biology',
      topicId: 'topic_bio_enzymes',
      publishNow: true,
    },
  });

  const draftRes = await uploadNoteWithDrive({
    admin: ADMIN_CTX,
    drive,
    repo,
    fileBuffer: Buffer.from('%PDF-1.4\ndraft'),
    originalFileName: 'draft-enzymes.pdf',
    mimeType: 'application/pdf',
    input: {
      title: 'Draft Enzymes Guide',
      subjectId: 'subj_biology',
      topicId: 'topic_bio_enzymes',
      publishNow: false,
    },
  });

  const list = await listStudentPublishedNotes({ student: STUDENT_CTX, repo });
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].noteId, publishedRes.note.noteId);
  assert.equal('driveFileId' in list.items[0], false);

  await assert.rejects(
    () =>
      getVerifiedPublishedNoteForStudent({
        student: STUDENT_CTX,
        noteId: draftRes.note.noteId,
        repo,
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 403,
  );

  // Archive published note -> student must lose access immediately
  interface MockResponse {
    statusCode: number;
    headers: Record<string, string>;
    body: Buffer;
    status(code: number): MockResponse;
    setHeader(k: string, v: string): void;
    on(): MockResponse;
    off(): MockResponse;
    end(chunk?: Buffer): void;
  }
  const mockRes: MockResponse = {
    statusCode: 200,
    headers: {},
    body: Buffer.alloc(0),
    status(code: number) {
      mockRes.statusCode = code;
      return mockRes;
    },
    setHeader(k: string, v: string) {
      mockRes.headers[k] = v;
    },
    on() {
      return mockRes;
    },
    off() {
      return mockRes;
    },
    end(chunk?: Buffer) {
      if (chunk) mockRes.body = chunk;
    },
  };
  const fakeRes = mockRes as unknown as Response;

  await streamStudentNotePdf({
    student: STUDENT_CTX,
    noteId: publishedRes.note.noteId,
    mode: 'preview',
    res: fakeRes,
    drive,
    repo,
  });
  assert.equal(streamedCalls.length, 1);
  assert.equal(streamedCalls[0].driveFileId, publishedRes.note.driveFileId);

  await repo.patchDoc({
    relativePath: `notes/${publishedRes.note.noteId}`,
    idToken: ADMIN_CTX.idToken,
    updates: { isArchived: true, status: 'draft' },
  });

  await assert.rejects(
    () =>
      streamStudentNotePdf({
        student: STUDENT_CTX,
        noteId: publishedRes.note.noteId,
        mode: 'preview',
        res: fakeRes,
        drive,
        repo,
      }),
    (err: unknown) => err instanceof HttpRequestError && err.status === 403,
  );
  assert.ok(store.get(`notes/${publishedRes.note.noteId}`)?.driveFileId);
});
