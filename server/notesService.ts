import type { Response } from 'express';
import {
  DEFAULT_NOTES_TAXONOMY,
  DRIVE_ROOT_FOLDER_NAME,
} from '../src/shared/notesTaxonomy';
import {
  extractGoogleDriveFileId,
  isValidPdfMagicHeader,
  mapSubjectIdToDisplayName,
  MAX_NOTE_PDF_BYTES,
  normalizeDrivePdfUrl,
  normalizeHistoricalYears,
  normalizeNotePriority,
  normalizeNoteStatus,
  normalizeNoteTags,
  sanitizeDriveFileName,
  sanitizeSlugId,
  sortLibraryNotes,
  type DriveAuthMode,
  type DriveChecklistItem,
  type DriveStatusResponse,
  type NoteConfidenceLevel,
  type NoteItem,
  type NotePriority,
  type NoteStatus,
  type NoteSubject,
  type NoteTopic,
  type PublicNoteItem,
} from '../src/shared/notesTypes';
import type { VerifiedAdminContext, VerifiedStudentContext } from './authMiddleware';
import { googleDriveClient, type DriveClient } from './driveService';
import {
  fromFirestoreDoc,
  getDocumentRest,
  listCollectionRest,
  patchDocumentRest,
  upsertDocumentRest,
  type FirestoreRestDocument,
} from './firestoreRestClient';
import { HttpRequestError } from './mcqUploadService';

export interface NotesDataRepo {
  getDoc(path: string, idToken: string): Promise<FirestoreRestDocument | null>;
  listCollection(
    collectionPath: string,
    idToken: string,
  ): Promise<Array<{ id: string; data: Record<string, unknown>; rawFields: Record<string, any> }>>;
  upsertDoc(params: {
    relativePath: string;
    fields: Record<string, unknown>;
    idToken: string;
    serverTimestampFields?: string[];
    preserveCreatedAtFrom?: Record<string, any>;
  }): Promise<{ updateTime?: string }>;
  patchDoc(params: {
    relativePath: string;
    updates: Record<string, unknown>;
    idToken: string;
    serverTimestampFields?: string[];
  }): Promise<{ updateTime?: string }>;
}

const defaultRepo: NotesDataRepo = {
  getDoc: getDocumentRest,
  listCollection: listCollectionRest,
  upsertDoc: upsertDocumentRest,
  patchDoc: patchDocumentRest,
};

function generateSafeNoteId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `note_${Date.now()}_${rand}`.slice(0, 120);
}

function mapSubject(id: string, data: Record<string, unknown>): NoteSubject {
  return {
    subjectId: String(data.subjectId || id),
    name: String(data.name || ''),
    order: Number(data.order || 0),
    isActive: data.isActive !== false,
    driveFolderId: String(data.driveFolderId || ''),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  };
}

function mapTopic(id: string, data: Record<string, unknown>): NoteTopic {
  return {
    topicId: String(data.topicId || id),
    subjectId: String(data.subjectId || ''),
    name: String(data.name || ''),
    order: Number(data.order || 0),
    isActive: data.isActive !== false,
    driveFolderId: String(data.driveFolderId || ''),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  };
}

function mapNoteItem(id: string, data: Record<string, unknown>): NoteItem {
  const rawRep = data.repetitionCount;
  const repCount =
    rawRep === null || rawRep === undefined || rawRep === ''
      ? null
      : Number.isFinite(Number(rawRep))
        ? Math.max(0, Math.round(Number(rawRep)))
        : null;

  const subjectId = String(data.subjectId || '');
  const rawDriveFileId = String(data.driveFileId || '');
  const rawDriveUrl = String(data.driveUrl || '');
  const resolvedDriveFileId =
    rawDriveFileId || (rawDriveUrl ? extractGoogleDriveFileId(rawDriveUrl) || '' : '');

  return {
    noteId: String(data.noteId || id),
    title: String(data.title || ''),
    description: String(data.description || ''),
    subjectId,
    topicId: String(data.topicId || ''),
    subject: String(data.subject || mapSubjectIdToDisplayName(subjectId) || ''),
    chapter: String(data.chapter || ''),
    coverImageUrl: String(data.coverImageUrl || ''),
    driveUrl: rawDriveUrl || (resolvedDriveFileId ? normalizeDrivePdfUrl(resolvedDriveFileId) : ''),
    driveFileId: resolvedDriveFileId,
    driveFileName: String(data.driveFileName || ''),
    mimeType: 'application/pdf',
    fileSize: Number(data.fileSize || 0),
    priority: normalizeNotePriority(data.priority),
    tags: normalizeNoteTags(data.tags),
    evidenceNotes: String(data.evidenceNotes || ''),
    historicalPaperYears: normalizeHistoricalYears(data.historicalPaperYears),
    repetitionCount: repCount,
    confidenceLevel: (['high', 'medium', 'low'].includes(String(data.confidenceLevel || ''))
      ? String(data.confidenceLevel)
      : '') as NoteConfidenceLevel,
    lastReviewedDate: String(data.lastReviewedDate || ''),
    status: normalizeNoteStatus(data.status),
    isArchived: Boolean(data.isArchived),
    displayOrder: Number.isFinite(Number(data.displayOrder))
      ? Math.max(0, Math.round(Number(data.displayOrder)))
      : 0,
    createdBy: String(data.createdBy || ''),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
    publishedAt: data.publishedAt ? String(data.publishedAt) : null,
  };
}

export function toPublicNoteItem(note: NoteItem): PublicNoteItem {
  return {
    noteId: note.noteId,
    title: note.title,
    description: note.description,
    subjectId: note.subjectId,
    topicId: note.topicId,
    subject: note.subject || mapSubjectIdToDisplayName(note.subjectId),
    chapter: note.chapter,
    coverImageUrl: note.coverImageUrl,
    driveUrl:
      (note.driveUrl || '').trim() ||
      (note.driveFileId ? normalizeDrivePdfUrl(note.driveFileId) : ''),
    driveFileName: note.driveFileName,
    mimeType: 'application/pdf',
    fileSize: note.fileSize,
    priority: note.priority,
    tags: note.tags,
    evidenceNotes: note.evidenceNotes,
    historicalPaperYears: note.historicalPaperYears,
    repetitionCount: note.repetitionCount,
    confidenceLevel: note.confidenceLevel,
    lastReviewedDate: note.lastReviewedDate,
    status: 'published',
    isArchived: false,
    displayOrder: note.displayOrder,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    publishedAt: note.publishedAt,
  };
}

function buildDriveChecklist(params: {
  connected: boolean;
  serverRefreshConfigured: boolean;
  sessionTokenActive: boolean;
  rootFolderId: string;
  lastError: string;
  subjectsCount: number;
  topicsCount: number;
  syncedFoldersCount: number;
}): DriveChecklistItem[] {
  const {
    connected,
    serverRefreshConfigured,
    sessionTokenActive,
    rootFolderId,
    lastError,
    subjectsCount,
    topicsCount,
    syncedFoldersCount,
  } = params;

  return [
    {
      key: 'oauth_client',
      label: 'Google Drive OAuth Integration Enabled',
      state: 'Completed',
      detail: 'AI Studio Google Drive OAuth scopes are configured for project nodal-quasar-n8f9p.',
    },
    {
      key: 'admin_connection',
      label: 'Admin Google Drive Account Connection',
      state: lastError
        ? 'Configuration Error'
        : connected && (sessionTokenActive || serverRefreshConfigured)
          ? 'Successfully Tested'
          : 'Pending',
      detail: lastError
        ? lastError
        : connected && (sessionTokenActive || serverRefreshConfigured)
          ? 'Live Google Drive API token verified.'
          : 'Click "Sign in with Google" in Google Drive Connection to authorize Drive access.',
    },
    {
      key: 'offline_streaming',
      label: '24/7 Server Refresh Token (Offline Student Streaming)',
      state: serverRefreshConfigured
        ? 'Completed'
        : sessionTokenActive
          ? 'Pending'
          : 'Pending',
      detail: serverRefreshConfigured
        ? 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_DRIVE_REFRESH_TOKEN are configured in server Secrets.'
        : 'Optional for 24/7 streaming across server restarts: add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET & GOOGLE_DRIVE_REFRESH_TOKEN in AI Studio Secrets.',
    },
    {
      key: 'folder_structure',
      label: 'SAU Tayari Root, Subject & Topic Folders',
      state:
        rootFolderId && syncedFoldersCount > 0
          ? 'Completed'
          : 'Pending',
      detail: rootFolderId
        ? `${subjectsCount} subjects, ${topicsCount} topics (${syncedFoldersCount} synced with Google Drive IDs).`
        : 'Run "Sync Folder Structure" after connecting Google Drive.',
    },
  ];
}

export async function getDriveIntegrationStatus(
  admin: VerifiedAdminContext,
  drive: DriveClient = googleDriveClient,
  repo: NotesDataRepo = defaultRepo,
): Promise<DriveStatusResponse> {
  const [driveDoc, subjectsDocs, topicsDocs] = await Promise.all([
    repo.getDoc('driveIntegration/global', admin.idToken),
    repo.listCollection('noteSubjects', admin.idToken).catch(() => []),
    repo.listCollection('noteTopics', admin.idToken).catch(() => []),
  ]);

  const data: Record<string, unknown> = {};
  if (driveDoc?.fields) {
    for (const [k, v] of Object.entries(driveDoc.fields)) {
      if ('stringValue' in v) data[k] = v.stringValue;
      else if ('timestampValue' in v) data[k] = v.timestampValue;
    }
  }

  const serverRefreshConfigured = drive.hasServerRefreshConfig();
  const sessionTokenActive = drive.hasActiveSessionToken();
  const rootFolderId = String(
    data.rootFolderId || process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() || '',
  );
  const rootFolderName = String(data.rootFolderName || DRIVE_ROOT_FOLDER_NAME);
  let connectedEmail = String(data.connectedEmail || '');
  let status = (String(data.status || 'disconnected') as 'connected' | 'disconnected' | 'error');
  let lastError = String(data.lastError || '');
  let authMode: DriveAuthMode = serverRefreshConfigured
    ? 'server_refresh_token'
    : sessionTokenActive
      ? 'oauth_popup'
      : (['oauth_popup', 'server_refresh_token'].includes(String(data.authMode || ''))
          ? (String(data.authMode) as DriveAuthMode)
          : 'none');

  if (serverRefreshConfigured) {
    try {
      const { accessToken } = await drive.resolveAccessToken();
      const about = await drive.getAboutUser(accessToken);
      connectedEmail = about.emailAddress || connectedEmail;
      status = 'connected';
      lastError = '';
      authMode = 'server_refresh_token';
    } catch (err) {
      status = 'error';
      lastError = err instanceof Error ? err.message : 'Unable to verify server refresh token.';
    }
  } else if (status === 'connected' && !sessionTokenActive) {
    authMode = 'none';
  }

  const syncedFoldersCount =
    subjectsDocs.filter((s) => Boolean(s.data.driveFolderId)).length +
    topicsDocs.filter((t) => Boolean(t.data.driveFolderId)).length;

  const connected = status === 'connected' && (sessionTokenActive || serverRefreshConfigured);

  return {
    connected,
    status: connected ? 'connected' : status === 'error' ? 'error' : 'disconnected',
    connectedEmail,
    rootFolderName,
    rootFolderId,
    authMode,
    serverRefreshConfigured,
    sessionTokenActive,
    oauthClientConfigured: true,
    lastCheckedAt: data.lastCheckedAt ? String(data.lastCheckedAt) : null,
    lastError,
    checklist: buildDriveChecklist({
      connected,
      serverRefreshConfigured,
      sessionTokenActive,
      rootFolderId,
      lastError,
      subjectsCount: subjectsDocs.length,
      topicsCount: topicsDocs.length,
      syncedFoldersCount,
    }),
  };
}

export async function connectGoogleDriveAccount(params: {
  admin: VerifiedAdminContext;
  driveAccessToken?: string;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<DriveStatusResponse> {
  const { admin, driveAccessToken, drive = googleDriveClient, repo = defaultRepo } = params;

  const { accessToken, mode } = await drive.resolveAccessToken(driveAccessToken);
  const about = await drive.getAboutUser(accessToken);
  const existing = await repo.getDoc('driveIntegration/global', admin.idToken);
  const existingRootId = existing?.fields?.rootFolderId && 'stringValue' in existing.fields.rootFolderId
    ? existing.fields.rootFolderId.stringValue
    : process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() || '';

  await repo.upsertDoc({
    relativePath: 'driveIntegration/global',
    idToken: admin.idToken,
    serverTimestampFields: ['lastCheckedAt', 'updatedAt'],
    fields: {
      id: 'global',
      status: 'connected',
      connectedEmail: (about.emailAddress || admin.email).slice(0, 200),
      rootFolderName: DRIVE_ROOT_FOLDER_NAME,
      rootFolderId: existingRootId.slice(0, 200),
      authMode: mode,
      lastError: '',
    },
  });

  return getDriveIntegrationStatus(admin, drive, repo);
}

export async function disconnectGoogleDriveAccount(params: {
  admin: VerifiedAdminContext;
  driveAccessToken?: string;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<DriveStatusResponse> {
  const { admin, driveAccessToken, drive = googleDriveClient, repo = defaultRepo } = params;
  await drive.clearSessionToken(driveAccessToken);

  const existing = await repo.getDoc('driveIntegration/global', admin.idToken);
  const existingRootId = existing?.fields?.rootFolderId && 'stringValue' in existing.fields.rootFolderId
    ? existing.fields.rootFolderId.stringValue
    : '';

  await repo.upsertDoc({
    relativePath: 'driveIntegration/global',
    idToken: admin.idToken,
    serverTimestampFields: ['lastCheckedAt', 'updatedAt'],
    fields: {
      id: 'global',
      status: 'disconnected',
      connectedEmail: '',
      rootFolderName: DRIVE_ROOT_FOLDER_NAME,
      rootFolderId: existingRootId,
      authMode: drive.hasServerRefreshConfig() ? 'server_refresh_token' : 'none',
      lastError: '',
    },
  });

  return getDriveIntegrationStatus(admin, drive, repo);
}

export async function seedTaxonomyWithoutDrive(
  admin: VerifiedAdminContext,
  repo: NotesDataRepo = defaultRepo,
): Promise<{ subjectsCount: number; topicsCount: number }> {
  const [existingSubjects, existingTopics] = await Promise.all([
    repo.listCollection('noteSubjects', admin.idToken),
    repo.listCollection('noteTopics', admin.idToken),
  ]);
  const existingSubjectMap = new Map(existingSubjects.map((s) => [s.id, s]));
  const existingTopicMap = new Map(existingTopics.map((t) => [t.id, t]));

  let createdSubjects = 0;
  let createdTopics = 0;

  for (const subj of DEFAULT_NOTES_TAXONOMY) {
    if (!existingSubjectMap.has(subj.subjectId)) {
      await repo.upsertDoc({
        relativePath: `noteSubjects/${subj.subjectId}`,
        idToken: admin.idToken,
        serverTimestampFields: ['createdAt', 'updatedAt'],
        fields: {
          subjectId: subj.subjectId,
          name: subj.name,
          order: subj.order,
          isActive: true,
          driveFolderId: '',
        },
      });
      createdSubjects += 1;
    }

    for (const topic of subj.topics) {
      if (!existingTopicMap.has(topic.topicId)) {
        await repo.upsertDoc({
          relativePath: `noteTopics/${topic.topicId}`,
          idToken: admin.idToken,
          serverTimestampFields: ['createdAt', 'updatedAt'],
          fields: {
            topicId: topic.topicId,
            subjectId: subj.subjectId,
            name: topic.name,
            order: topic.order,
            isActive: true,
            driveFolderId: '',
          },
        });
        createdTopics += 1;
      }
    }
  }

  return {
    subjectsCount: existingSubjects.length + createdSubjects,
    topicsCount: existingTopics.length + createdTopics,
  };
}

export async function setupDriveFolderHierarchy(params: {
  admin: VerifiedAdminContext;
  driveAccessToken?: string;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<{
  rootFolderId: string;
  rootFolderName: string;
  createdFoldersCount: number;
  reusedFoldersCount: number;
  subjectsSynced: number;
  topicsSynced: number;
}> {
  const { admin, driveAccessToken, drive = googleDriveClient, repo = defaultRepo } = params;
  const { accessToken, mode } = await drive.resolveAccessToken(driveAccessToken);
  const about = await drive.getAboutUser(accessToken);

  // Seed default taxonomy in Firestore first if missing
  await seedTaxonomyWithoutDrive(admin, repo);

  // 1. Find or create root folder (checking env override or Firestore first)
  const driveDoc = await repo.getDoc('driveIntegration/global', admin.idToken);
  let rootFolderId =
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() ||
    (driveDoc?.fields?.rootFolderId && 'stringValue' in driveDoc.fields.rootFolderId
      ? driveDoc.fields.rootFolderId.stringValue
      : '');

  let createdFoldersCount = 0;
  let reusedFoldersCount = 0;

  if (rootFolderId) {
    try {
      const meta = await drive.getFileMetadata(accessToken, rootFolderId);
      if (meta.trashed) rootFolderId = '';
      else reusedFoldersCount += 1;
    } catch {
      rootFolderId = '';
    }
  }

  if (!rootFolderId) {
    const rootRes = await drive.findOrCreateFolder(accessToken, DRIVE_ROOT_FOLDER_NAME);
    rootFolderId = rootRes.id;
    if (rootRes.created) createdFoldersCount += 1;
    else reusedFoldersCount += 1;
  }

  // Save root folder metadata cleanly
  await repo.upsertDoc({
    relativePath: 'driveIntegration/global',
    idToken: admin.idToken,
    serverTimestampFields: ['lastCheckedAt', 'updatedAt'],
    fields: {
      id: 'global',
      status: 'connected',
      connectedEmail: (about.emailAddress || admin.email).slice(0, 200),
      rootFolderName: DRIVE_ROOT_FOLDER_NAME,
      rootFolderId,
      authMode: mode,
      lastError: '',
    },
  });

  // 2. Sync all subjects (default + custom)
  const [subjectRows, topicRows] = await Promise.all([
    repo.listCollection('noteSubjects', admin.idToken),
    repo.listCollection('noteTopics', admin.idToken),
  ]);

  const seedSubjectFolderNames = new Map<string, string>();
  const seedTopicFolderNames = new Map<string, string>();
  for (const s of DEFAULT_NOTES_TAXONOMY) {
    seedSubjectFolderNames.set(s.subjectId, s.driveFolderName);
    for (const t of s.topics) {
      seedTopicFolderNames.set(t.topicId, t.driveFolderName);
    }
  }

  const subjects = subjectRows
    .map((r) => ({ row: r, model: mapSubject(r.id, r.data) }))
    .sort((a, b) => a.model.order - b.model.order);
  const topics = topicRows
    .map((r) => ({ row: r, model: mapTopic(r.id, r.data) }))
    .sort((a, b) => a.model.order - b.model.order);

  const subjectFolderIdMap = new Map<string, string>();
  let subjectsSynced = 0;
  let topicsSynced = 0;

  for (const { row, model } of subjects) {
    let folderId = model.driveFolderId;
    if (folderId) {
      try {
        const meta = await drive.getFileMetadata(accessToken, folderId);
        if (meta.trashed) folderId = '';
        else reusedFoldersCount += 1;
      } catch {
        folderId = '';
      }
    }

    if (!folderId) {
      const folderName =
        seedSubjectFolderNames.get(model.subjectId) ||
        `${String(model.order).padStart(2, '0')} ${model.name}`;
      const res = await drive.findOrCreateFolder(accessToken, folderName, rootFolderId);
      folderId = res.id;
      if (res.created) createdFoldersCount += 1;
      else reusedFoldersCount += 1;

      await repo.upsertDoc({
        relativePath: `noteSubjects/${model.subjectId}`,
        idToken: admin.idToken,
        serverTimestampFields: ['updatedAt'],
        preserveCreatedAtFrom: row.rawFields,
        fields: {
          subjectId: model.subjectId,
          name: model.name,
          order: model.order,
          isActive: model.isActive,
          driveFolderId: folderId,
        },
      });
    }

    subjectFolderIdMap.set(model.subjectId, folderId);
    subjectsSynced += 1;
  }

  for (const { row, model } of topics) {
    const parentSubjectFolderId = subjectFolderIdMap.get(model.subjectId) || rootFolderId;
    let folderId = model.driveFolderId;
    if (folderId) {
      try {
        const meta = await drive.getFileMetadata(accessToken, folderId);
        if (meta.trashed) folderId = '';
        else reusedFoldersCount += 1;
      } catch {
        folderId = '';
      }
    }

    if (!folderId) {
      const folderName =
        seedTopicFolderNames.get(model.topicId) ||
        `${String(model.order).padStart(2, '0')} ${model.name}`;
      const res = await drive.findOrCreateFolder(accessToken, folderName, parentSubjectFolderId);
      folderId = res.id;
      if (res.created) createdFoldersCount += 1;
      else reusedFoldersCount += 1;

      await repo.upsertDoc({
        relativePath: `noteTopics/${model.topicId}`,
        idToken: admin.idToken,
        serverTimestampFields: ['updatedAt'],
        preserveCreatedAtFrom: row.rawFields,
        fields: {
          topicId: model.topicId,
          subjectId: model.subjectId,
          name: model.name,
          order: model.order,
          isActive: model.isActive,
          driveFolderId: folderId,
        },
      });
    }
    topicsSynced += 1;
  }

  return {
    rootFolderId,
    rootFolderName: DRIVE_ROOT_FOLDER_NAME,
    createdFoldersCount,
    reusedFoldersCount,
    subjectsSynced,
    topicsSynced,
  };
}

export interface UploadNoteInput {
  title: string;
  description?: string;
  subjectId: string;
  topicId: string;
  priority?: string;
  tags?: unknown;
  evidenceNotes?: string;
  historicalPaperYears?: unknown;
  repetitionCount?: unknown;
  confidenceLevel?: string;
  lastReviewedDate?: string;
  publishNow?: boolean;
  allowDuplicate?: boolean;
}

export async function uploadNoteWithDrive(params: {
  admin: VerifiedAdminContext;
  driveAccessToken?: string;
  input: UploadNoteInput;
  fileBuffer: Buffer;
  originalFileName: string;
  mimeType: string;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<{ note: NoteItem }> {
  const {
    admin,
    driveAccessToken,
    input,
    fileBuffer,
    originalFileName,
    mimeType,
    drive = googleDriveClient,
    repo = defaultRepo,
  } = params;

  const title = String(input.title || '').trim();
  if (title.length < 2 || title.length > 200) {
    throw new HttpRequestError(400, 'Note title must be between 2 and 200 characters.');
  }
  const description = String(input.description || '').trim().slice(0, 1500);
  const subjectId = String(input.subjectId || '').trim();
  const topicId = String(input.topicId || '').trim();
  if (!subjectId || !topicId) {
    throw new HttpRequestError(400, 'Please select both a valid Subject and Topic.');
  }

  if (mimeType && mimeType !== 'application/pdf' && !/\.pdf$/i.test(originalFileName)) {
    throw new HttpRequestError(400, 'Only PDF files (.pdf / application/pdf) are accepted.');
  }
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new HttpRequestError(400, 'PDF file buffer is empty.');
  }
  if (fileBuffer.length > MAX_NOTE_PDF_BYTES) {
    throw new HttpRequestError(
      413,
      `PDF exceeds the ${Math.round(MAX_NOTE_PDF_BYTES / (1024 * 1024))} MB limit.`,
    );
  }
  if (!isValidPdfMagicHeader(fileBuffer)) {
    throw new HttpRequestError(400, 'File failed PDF header validation (%PDF- signature missing).');
  }

  const [subjectDoc, topicDoc, existingNotes] = await Promise.all([
    repo.getDoc(`noteSubjects/${subjectId}`, admin.idToken),
    repo.getDoc(`noteTopics/${topicId}`, admin.idToken),
    repo.listCollection('notes', admin.idToken),
  ]);

  if (!subjectDoc) {
    throw new HttpRequestError(404, `Subject "${subjectId}" does not exist.`);
  }
  if (!topicDoc) {
    throw new HttpRequestError(404, `Topic "${topicId}" does not exist.`);
  }

  const subject = mapSubject(subjectId, fromFirestoreDoc(subjectDoc));
  const topic = mapTopic(topicId, fromFirestoreDoc(topicDoc));

  if (topic.subjectId !== subjectId) {
    throw new HttpRequestError(400, 'Selected Topic does not belong to the selected Subject.');
  }

  const targetFileName = sanitizeDriveFileName(originalFileName || `${title}.pdf`);

  // Duplicate detection in Firestore
  if (!input.allowDuplicate) {
    const duplicate = existingNotes.find((row) => {
      const n = mapNoteItem(row.id, row.data);
      return (
        !n.isArchived &&
        n.topicId === topicId &&
        (n.title.toLowerCase() === title.toLowerCase() ||
          n.driveFileName.toLowerCase() === targetFileName.toLowerCase())
      );
    });
    if (duplicate) {
      throw new HttpRequestError(
        409,
        `A note titled "${String(duplicate.data.title || targetFileName)}" already exists in this topic. Rename the file/title or confirm duplicate upload.`,
      );
    }
  }

  const { accessToken } = await drive.resolveAccessToken(driveAccessToken);

  // Ensure destination Google Drive folder exists
  let topicFolderId = topic.driveFolderId;
  if (!topicFolderId) {
    const syncResult = await setupDriveFolderHierarchy({
      admin,
      driveAccessToken: accessToken,
      drive,
      repo,
    });
    const refreshedTopic = await repo.getDoc(`noteTopics/${topicId}`, admin.idToken);
    topicFolderId =
      refreshedTopic?.fields?.driveFolderId && 'stringValue' in refreshedTopic.fields.driveFolderId
        ? refreshedTopic.fields.driveFolderId.stringValue
        : syncResult.rootFolderId;
  }

  // Upload PDF to Google Drive FIRST — never create a Firestore note if Drive fails!
  const uploaded = await drive.uploadPdfResumable({
    accessToken,
    folderId: topicFolderId,
    fileName: targetFileName,
    buffer: fileBuffer,
  });

  const priority: NotePriority = normalizeNotePriority(input.priority);
  const confidenceLevel: NoteConfidenceLevel = ['high', 'medium', 'low'].includes(
    String(input.confidenceLevel || ''),
  )
    ? (String(input.confidenceLevel) as NoteConfidenceLevel)
    : '';
  const tags = normalizeNoteTags(input.tags);
  const historicalPaperYears = normalizeHistoricalYears(input.historicalPaperYears);
  const rawRep = input.repetitionCount;
  const repetitionCount =
    rawRep === undefined || rawRep === null || rawRep === ''
      ? null
      : Number.isInteger(Number(rawRep)) && Number(rawRep) >= 0 && Number(rawRep) <= 500
        ? Number(rawRep)
        : null;
  const evidenceNotes = String(input.evidenceNotes || '').trim().slice(0, 1000);
  const lastReviewedDate = String(input.lastReviewedDate || '').trim().slice(0, 40);
  const status: NoteStatus = input.publishNow ? 'published' : 'draft';
  const noteId = generateSafeNoteId();

  const noteFields: Record<string, unknown> = {
    noteId,
    title,
    description,
    subjectId: subject.subjectId,
    topicId: topic.topicId,
    subject: subject.name || mapSubjectIdToDisplayName(subject.subjectId),
    chapter: topic.name,
    coverImageUrl: '',
    driveUrl: normalizeDrivePdfUrl(uploaded.driveFileId),
    driveFileId: uploaded.driveFileId,
    driveFileName: uploaded.driveFileName,
    mimeType: 'application/pdf',
    fileSize: uploaded.fileSize,
    priority,
    tags,
    evidenceNotes,
    historicalPaperYears,
    ...(repetitionCount !== null ? { repetitionCount } : {}),
    confidenceLevel,
    lastReviewedDate,
    status,
    isArchived: false,
    displayOrder: 0,
    createdBy: admin.uid,
  };

  await repo.upsertDoc({
    relativePath: `notes/${noteId}`,
    idToken: admin.idToken,
    serverTimestampFields: status === 'published' ? ['createdAt', 'updatedAt', 'publishedAt'] : ['createdAt', 'updatedAt'],
    fields: noteFields,
  });

  const nowIso = new Date().toISOString();
  return {
    note: mapNoteItem(noteId, {
      ...noteFields,
      createdAt: nowIso,
      updatedAt: nowIso,
      publishedAt: status === 'published' ? nowIso : null,
    }),
  };
}

export async function listStudentPublishedNotes(params: {
  student: VerifiedStudentContext;
  subjectId?: string;
  topicId?: string;
  priority?: string;
  search?: string;
  limit?: number;
  offset?: number;
  repo?: NotesDataRepo;
}): Promise<{
  items: PublicNoteItem[];
  total: number;
  subjects: NoteSubject[];
  topics: NoteTopic[];
}> {
  const {
    student,
    subjectId = '',
    topicId = '',
    priority = '',
    search = '',
    limit = 30,
    offset = 0,
    repo = defaultRepo,
  } = params;

  const [subjectRows, topicRows, noteRows] = await Promise.all([
    repo.listCollection('noteSubjects', student.idToken),
    repo.listCollection('noteTopics', student.idToken),
    repo.listCollection('notes', student.idToken),
  ]);

  const allSubjects = subjectRows.map((r) => mapSubject(r.id, r.data));
  const inactiveSubjectIds = new Set(
    allSubjects.filter((s) => !s.isActive).map((s) => s.subjectId),
  );
  const subjects = allSubjects
    .filter((s) => s.isActive)
    .sort((a, b) => a.order - b.order);

  const allTopics = topicRows.map((r) => mapTopic(r.id, r.data));
  const inactiveTopicIds = new Set(
    allTopics
      .filter((t) => !t.isActive || inactiveSubjectIds.has(t.subjectId))
      .map((t) => t.topicId),
  );
  const topics = allTopics
    .filter((t) => t.isActive && !inactiveSubjectIds.has(t.subjectId))
    .sort((a, b) => a.order - b.order);

  const subjectNames = new Map(subjects.map((s) => [s.subjectId, s.name.toLowerCase()]));
  const topicNames = new Map(topics.map((t) => [t.topicId, t.name.toLowerCase()]));

  const q = search.trim().toLowerCase();

  const filtered = sortLibraryNotes(
    noteRows
      .map((r) => mapNoteItem(r.id, r.data))
      .filter((note) => {
        if (note.status !== 'published' || note.isArchived) return false;
        if (inactiveSubjectIds.has(note.subjectId) || inactiveTopicIds.has(note.topicId)) {
          return false;
        }
        if (subjectId && note.subjectId !== subjectId) return false;
        if (topicId && note.topicId !== topicId) return false;
        if (priority && note.priority !== priority) return false;
        if (q) {
          const hay = `${note.title} ${note.description} ${note.subject} ${note.chapter} ${note.tags.join(' ')} ${subjectNames.get(note.subjectId) || ''} ${topicNames.get(note.topicId) || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
  );

  const safeLimit = Math.max(1, Math.min(100, limit));
  const safeOffset = Math.max(0, offset);
  const paged = filtered.slice(safeOffset, safeOffset + safeLimit).map(toPublicNoteItem);

  return {
    items: paged,
    total: filtered.length,
    subjects,
    topics,
  };
}

export async function getVerifiedPublishedNoteForStudent(params: {
  student: VerifiedStudentContext;
  noteId: string;
  repo?: NotesDataRepo;
}): Promise<{ note: NoteItem; publicNote: PublicNoteItem }> {
  const { student, noteId, repo = defaultRepo } = params;
  if (!noteId || !/^[a-zA-Z0-9_-]{1,128}$/.test(noteId)) {
    throw new HttpRequestError(400, 'Invalid note identifier.');
  }

  const noteDoc = await repo.getDoc(`notes/${noteId}`, student.idToken);
  if (!noteDoc) {
    throw new HttpRequestError(404, 'Study note not found.');
  }

  const note = mapNoteItem(noteId, fromFirestoreDoc(noteDoc));

  if (note.status !== 'published' || note.isArchived) {
    throw new HttpRequestError(403, 'This study note is not currently published.');
  }

  const [subjectDoc, topicDoc] = await Promise.all([
    note.subjectId ? repo.getDoc(`noteSubjects/${note.subjectId}`, student.idToken) : Promise.resolve(null),
    note.topicId ? repo.getDoc(`noteTopics/${note.topicId}`, student.idToken) : Promise.resolve(null),
  ]);
  // Only block if the taxonomy record explicitly exists and was marked inactive by Admin.
  const subjectExplicitlyHidden = Boolean(
    subjectDoc && fromFirestoreDoc(subjectDoc).isActive === false,
  );
  const topicExplicitlyHidden = Boolean(
    topicDoc && fromFirestoreDoc(topicDoc).isActive === false,
  );

  if (subjectExplicitlyHidden || topicExplicitlyHidden) {
    throw new HttpRequestError(403, 'This study note category is currently unavailable.');
  }

  return {
    note,
    publicNote: toPublicNoteItem(note),
  };
}

async function streamDriveNoteWithSharedFallback(params: {
  drive: DriveClient;
  driveFileId: string;
  explicitDriveToken?: string;
  rangeHeader?: string;
  mode: 'preview' | 'download';
  downloadFileName: string;
  res: Response;
}): Promise<void> {
  const {
    drive,
    driveFileId,
    explicitDriveToken,
    rangeHeader,
    mode,
    downloadFileName,
    res,
  } = params;

  try {
    const { accessToken } = await drive.resolveAccessToken(explicitDriveToken);
    await drive.streamFileToResponse({
      accessToken,
      driveFileId,
      rangeHeader,
      mode,
      downloadFileName,
      res,
    });
    return;
  } catch (err) {
    if (res.headersSent) throw err;
    const isAuthOrUnavailable =
      err instanceof HttpRequestError &&
      (err.status === 409 || err.status === 401 || err.status === 403 || err.status === 503);
    if (!isAuthOrUnavailable) {
      throw err;
    }
    await drive.streamSharedDrivePdf({
      driveFileId,
      rangeHeader,
      mode,
      downloadFileName,
      res,
    });
  }
}

export async function streamStudentNotePdf(params: {
  student: VerifiedStudentContext;
  noteId: string;
  mode: 'preview' | 'download';
  rangeHeader?: string;
  res: Response;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<void> {
  const {
    student,
    noteId,
    mode,
    rangeHeader,
    res,
    drive = googleDriveClient,
    repo = defaultRepo,
  } = params;

  const { note } = await getVerifiedPublishedNoteForStudent({
    student,
    noteId,
    repo,
  });

  const driveFileId = note.driveFileId || extractGoogleDriveFileId(note.driveUrl) || '';
  if (!driveFileId) {
    throw new HttpRequestError(404, 'No Google Drive PDF link or file ID is linked to this note.');
  }

  await streamDriveNoteWithSharedFallback({
    drive,
    driveFileId,
    rangeHeader,
    mode,
    downloadFileName: note.driveFileName || `${note.title}.pdf`,
    res,
  });
}

export async function streamAdminNotePdfPreview(params: {
  admin: VerifiedAdminContext;
  noteId: string;
  driveAccessToken?: string;
  rangeHeader?: string;
  res: Response;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<void> {
  const {
    admin,
    noteId,
    driveAccessToken,
    rangeHeader,
    res,
    drive = googleDriveClient,
    repo = defaultRepo,
  } = params;

  if (!noteId || !/^[a-zA-Z0-9_-]{1,128}$/.test(noteId)) {
    throw new HttpRequestError(400, 'Invalid note identifier.');
  }
  const noteDoc = await repo.getDoc(`notes/${noteId}`, admin.idToken);
  if (!noteDoc) {
    throw new HttpRequestError(404, 'Note not found.');
  }
  const note = mapNoteItem(noteId, fromFirestoreDoc(noteDoc));
  const driveFileId = note.driveFileId || extractGoogleDriveFileId(note.driveUrl) || '';
  if (!driveFileId) {
    throw new HttpRequestError(404, 'No Google Drive PDF link or file ID is linked to this note.');
  }

  await streamDriveNoteWithSharedFallback({
    drive,
    driveFileId,
    explicitDriveToken: driveAccessToken,
    rangeHeader,
    mode: 'preview',
    downloadFileName: note.driveFileName || `${note.title}.pdf`,
    res,
  });
}

export async function syncAdminNoteDriveMetadata(params: {
  admin: VerifiedAdminContext;
  noteId: string;
  driveAccessToken?: string;
  drive?: DriveClient;
  repo?: NotesDataRepo;
}): Promise<{ fileSize: number; driveFileName: string; trashed: boolean }> {
  const { admin, noteId, driveAccessToken, drive = googleDriveClient, repo = defaultRepo } = params;
  const noteDoc = await repo.getDoc(`notes/${noteId}`, admin.idToken);
  if (!noteDoc) {
    throw new HttpRequestError(404, 'Note not found.');
  }
  const note = mapNoteItem(noteId, fromFirestoreDoc(noteDoc));
  const { accessToken } = await drive.resolveAccessToken(driveAccessToken);
  const meta = await drive.getFileMetadata(accessToken, note.driveFileId);
  if (meta.trashed) {
    throw new HttpRequestError(409, 'Warning: This file is currently in Google Drive Trash.');
  }
  await repo.patchDoc({
    relativePath: `notes/${noteId}`,
    idToken: admin.idToken,
    serverTimestampFields: ['updatedAt'],
    updates: {
      driveFileName: sanitizeDriveFileName(meta.name),
      fileSize: Math.max(1, meta.size || note.fileSize),
    },
  });
  return {
    fileSize: Math.max(1, meta.size || note.fileSize),
    driveFileName: sanitizeDriveFileName(meta.name),
    trashed: meta.trashed,
  };
}

export { sanitizeSlugId };
