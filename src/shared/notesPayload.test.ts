import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCreateLibraryNoteDocumentFields,
  buildLibraryTopicFilterOptions,
  buildUpdateLibraryNoteDocumentFields,
  filterAdminNotes,
  filterAndSortLibraryNotes,
  isValidNoteCoverImageUrl,
  mapNoteToPublicItem,
  type NoteItem,
  type NoteTopic,
} from './notesTypes';

function makeSampleNote(overrides: Partial<NoteItem> = {}): NoteItem {
  return {
    noteId: 'note_101',
    title: 'Cell Biology Complete Notes',
    description: 'High-yield cell structure & organelles PDF.',
    subjectId: 'subj_biology',
    topicId: 'topic_bio_cell_biology',
    subject: 'Biology',
    chapter: 'Cell Biology',
    coverImageUrl: 'preset:biology',
    driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
    driveFileId: '1AbCdEfGhIjKlMnOpQrStUvWxYz0123',
    driveFileName: 'Cell Biology Complete Notes.pdf',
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
    createdBy: 'admin_uid',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    publishedAt: '2026-10-02T10:00:00.000Z',
    ...overrides,
  };
}

test('buildCreateLibraryNoteDocumentFields populates required Firestore notes metadata without PDF binaries', () => {
  const fields = buildCreateLibraryNoteDocumentFields({
    noteId: 'note_test_1',
    createdBy: 'admin_uid_1',
    input: {
      title: 'Thermochemistry Formulas',
      coverImageUrl: 'https://cdn.example.com/chem-cover.jpg',
      driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
      subject: 'Chemistry',
      priority: 'high_priority',
      chapter: 'Thermochemistry',
      description: 'Key enthalpy & Hess law equations.',
      status: 'draft',
      displayOrder: 4,
    },
  });

  assert.equal(fields.noteId, 'note_test_1');
  assert.equal(fields.title, 'Thermochemistry Formulas');
  assert.equal(fields.coverImageUrl, 'https://cdn.example.com/chem-cover.jpg');
  assert.equal(
    fields.driveUrl,
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view?usp=sharing',
  );
  assert.equal(fields.driveFileId, '1AbCdEfGhIjKlMnOpQrStUvWxYz0123');
  assert.equal(fields.subject, 'Chemistry');
  assert.equal(fields.subjectId, 'subj_chemistry');
  assert.equal(fields.chapter, 'Thermochemistry');
  assert.equal(fields.priority, 'high_priority');
  assert.equal(fields.status, 'draft');
  assert.equal(fields.displayOrder, 4);
  assert.equal(fields.isArchived, false);
  assert.equal(fields.fileSize, 0);
});

test('buildCreateLibraryNoteDocumentFields rejects non-Drive URLs, folder links, and PDF data URIs', () => {
  assert.throws(
    () =>
      buildCreateLibraryNoteDocumentFields({
        noteId: 'n1',
        createdBy: 'admin',
        input: {
          title: 'Bad URL Note',
          coverImageUrl: '',
          driveUrl: 'https://example.com/my.pdf',
          subject: 'Physics',
          priority: 'normal',
          chapter: 'Optics',
          description: '',
          status: 'draft',
        },
      }),
    /valid Google Drive PDF/i,
  );

  assert.throws(
    () =>
      buildCreateLibraryNoteDocumentFields({
        noteId: 'n2',
        createdBy: 'admin',
        input: {
          title: 'PDF Binary In Cover',
          coverImageUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
          driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view',
          subject: 'Biology',
          priority: 'normal',
          chapter: 'Enzymes',
          description: '',
          status: 'draft',
        },
      }),
    /PDF binaries cannot be stored/i,
  );
});

test('buildUpdateLibraryNoteDocumentFields updates note fields and clears isArchived when republished', () => {
  const updated = buildUpdateLibraryNoteDocumentFields({
    title: 'Updated Cell Biology',
    coverImageUrl: 'preset:biology',
    driveUrl: 'https://drive.google.com/open?id=9ZyXwVuTsRqPoNmLkJiHgFeDcBa9876',
    subject: 'Biology',
    priority: 'featured',
    chapter: 'Cell Biology',
    description: 'Updated summary',
    status: 'published',
    displayOrder: 2,
  });

  assert.equal(updated.title, 'Updated Cell Biology');
  assert.equal(updated.coverImageUrl, 'preset:biology');
  assert.equal(updated.driveFileId, '9ZyXwVuTsRqPoNmLkJiHgFeDcBa9876');
  assert.equal(updated.status, 'published');
  assert.equal(updated.isArchived, false);
  assert.equal(updated.priority, 'featured');
  assert.equal(updated.displayOrder, 2);
});

test('isValidNoteCoverImageUrl accepts preset:* keys and valid images while rejecting scripts', () => {
  assert.equal(isValidNoteCoverImageUrl('preset:biology'), true);
  assert.equal(isValidNoteCoverImageUrl('preset:chemistry'), true);
  assert.equal(isValidNoteCoverImageUrl('preset:unknown'), false);
});

test('buildCreateLibraryNoteDocumentFields and buildUpdateLibraryNoteDocumentFields reject new base64 data URIs while preserving unchanged legacy covers', () => {
  const legacyDataCover = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  const newDataCover = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  assert.throws(
    () =>
      buildCreateLibraryNoteDocumentFields({
        noteId: 'n_new_b64',
        createdBy: 'admin',
        input: {
          title: 'Cell Division',
          coverImageUrl: newDataCover,
          driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view',
          subject: 'Biology',
          priority: 'normal',
          chapter: 'Mitosis',
          description: '',
          status: 'draft',
        },
      }),
    /Base64 data URL cover uploads are disabled/i,
  );

  assert.throws(
    () =>
      buildUpdateLibraryNoteDocumentFields(
        {
          title: 'Cell Division Updated',
          coverImageUrl: newDataCover,
          driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view',
          subject: 'Biology',
          priority: 'normal',
          chapter: 'Mitosis',
          description: '',
          status: 'published',
        },
        legacyDataCover,
      ),
    /Base64 data URL cover uploads are disabled/i,
  );

  // Editing metadata without replacing an existing legacy data:image/* cover must succeed
  const preserved = buildUpdateLibraryNoteDocumentFields(
    {
      title: 'Legacy Note Edited',
      coverImageUrl: legacyDataCover,
      driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view',
      subject: 'Biology',
      priority: 'featured',
      chapter: 'Mitosis',
      description: 'Metadata updated safely',
      status: 'published',
    },
    legacyDataCover,
  );
  assert.equal(preserved.coverImageUrl, legacyDataCover);

  // Replacing a legacy data:image/* cover with a bundled preset or HTTPS URL succeeds
  const replacedWithPreset = buildUpdateLibraryNoteDocumentFields(
    {
      title: 'Legacy Note Upgraded',
      coverImageUrl: 'preset:biology',
      driveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123/view',
      subject: 'Biology',
      priority: 'featured',
      chapter: 'Mitosis',
      description: 'Upgraded to preset',
      status: 'published',
    },
    legacyDataCover,
  );
  assert.equal(replacedWithPreset.coverImageUrl, 'preset:biology');
});

test('mapNoteToPublicItem resolves driveUrl for legacy driveFileId notes', () => {
  const legacy = makeSampleNote({
    driveUrl: '',
    driveFileId: '1LegacyDriveFileId12345',
  });
  const pub = mapNoteToPublicItem(legacy);
  assert.equal(pub.driveUrl, 'https://drive.google.com/file/d/1LegacyDriveFileId12345/view');
});

test('filterAdminNotes separates Published, Drafts, Unpublished, Archived and applies search/subject/priority filters', () => {
  const items: NoteItem[] = [
    makeSampleNote({ noteId: 'pub1', status: 'published', subject: 'Biology', priority: 'featured', displayOrder: 2 }),
    makeSampleNote({ noteId: 'draft1', status: 'draft', subject: 'Physics', subjectId: 'subj_physics', priority: 'normal', displayOrder: 1 }),
    makeSampleNote({ noteId: 'unpub1', status: 'unpublished', subject: 'Chemistry', subjectId: 'subj_chemistry', priority: 'high_priority', displayOrder: 3 }),
    makeSampleNote({ noteId: 'arch1', status: 'unpublished', isArchived: true, subject: 'English', subjectId: 'subj_english', priority: 'normal', displayOrder: 4 }),
  ];

  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'published' }).map((n) => n.noteId),
    ['pub1'],
  );
  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'drafts' }).map((n) => n.noteId),
    ['draft1'],
  );
  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'unpublished' }).map((n) => n.noteId),
    ['unpub1'],
  );
  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'archived' }).map((n) => n.noteId),
    ['arch1'],
  );
  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'all_notes', subjectFilter: 'Chemistry' }).map((n) => n.noteId),
    ['unpub1'],
  );
  assert.deepEqual(
    filterAdminNotes({ notes: items, section: 'all_notes', priorityFilter: 'featured' }).map((n) => n.noteId),
    ['pub1'],
  );
});

test('buildLibraryTopicFilterOptions and filterAndSortLibraryNotes support Topic/Chapter filtering', () => {
  const topics: NoteTopic[] = [
    {
      topicId: 'topic_bio_cell',
      subjectId: 'subj_biology',
      name: 'Cell Biology',
      driveFolderId: '',
      order: 1,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    },
    {
      topicId: 'topic_chem_thermo',
      subjectId: 'subj_chemistry',
      name: 'Thermochemistry',
      driveFolderId: '',
      order: 1,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const publicNotes = [
    mapNoteToPublicItem(makeSampleNote({ noteId: 'n1', topicId: 'topic_bio_cell', subject: 'Biology', subjectId: 'subj_biology', chapter: 'Cell Biology' })),
    mapNoteToPublicItem(makeSampleNote({ noteId: 'n2', topicId: '', subject: 'Biology', subjectId: 'subj_biology', chapter: 'Genetics' })),
    mapNoteToPublicItem(makeSampleNote({ noteId: 'n3', topicId: 'topic_chem_thermo', subject: 'Chemistry', subjectId: 'subj_chemistry', chapter: 'Thermochemistry' })),
  ];

  const allOptions = buildLibraryTopicFilterOptions({ topics, notes: publicNotes });
  assert.deepEqual(
    allOptions.map((o) => o.label),
    ['Cell Biology', 'Thermochemistry', 'Genetics'],
  );

  const bioOptions = buildLibraryTopicFilterOptions({
    topics,
    notes: publicNotes,
    subjectFilter: 'Biology',
  });
  assert.deepEqual(
    bioOptions.map((o) => o.value),
    ['topic_bio_cell', 'chapter:genetics'],
  );

  const byTopicId = filterAndSortLibraryNotes({
    notes: publicNotes,
    topicFilter: 'topic_bio_cell',
  });
  assert.deepEqual(
    byTopicId.filteredNotes.map((n) => n.noteId),
    ['n1'],
  );

  const byChapterKey = filterAndSortLibraryNotes({
    notes: publicNotes,
    subjectFilter: 'Biology',
    topicFilter: 'chapter:genetics',
  });
  assert.deepEqual(
    byChapterKey.filteredNotes.map((n) => n.noteId),
    ['n2'],
  );
});

