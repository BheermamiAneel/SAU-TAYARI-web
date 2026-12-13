import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FolderPlus,
  Image as ImageIcon,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { saveNotesLibraryShowcaseSettings } from '../../lib/firestoreService';
import {
  DEFAULT_NOTES_LIBRARY_SUBTITLE,
  DEFAULT_NOTES_LIBRARY_TITLE,
  NOTE_COVER_PRESETS,
  resolveLibraryHeroCoverSrc,
  resolveNoteCoverSrc,
} from '../../lib/noteCovers';
import {
  createAdminLibraryNote,
  createAdminNoteSubject,
  createAdminNoteTopic,
  deleteAdminNote,
  fetchAdminNotesBundle,
  reorderAdminNotes,
  transitionAdminNoteStatus,
  updateAdminLibraryNote,
  updateAdminNoteQuickFields,
  updateAdminNoteSubject,
  updateAdminNoteTopic,
} from '../../lib/notesService';
import {
  extractGoogleDriveFileId,
  filterAdminNotes,
  getDisplayPriorityLabel,
  isValidGoogleDrivePdfUrl,
  LIBRARY_SUBJECTS,
  mapSubjectIdToDisplayName,
  mapSubjectNameToSubjectId,
  NOTE_LIBRARY_PRIORITY_OPTIONS,
  NOTE_STATUS_LABELS,
  NOTE_TAG_OPTIONS,
  normalizeDrivePdfUrl,
  normalizeNotePriority,
  PAST_PAPER_DISCLAIMER,
  sortLibraryNotes,
  type NoteConfidenceLevel,
  type NoteItem,
  type NoteLibraryPriority,
  type NotePriority,
  type NoteStatus,
  type NoteSubject,
  type NoteTopic,
} from '../../shared/notesTypes';

type NotesAdminSection =
  | 'all_notes'
  | 'published'
  | 'drafts'
  | 'unpublished'
  | 'archived'
  | 'taxonomy';

export function AdminNotesManager() {
  const { siteSettings, refreshSiteData } = useApp();
  const [section, setSection] = useState<NotesAdminSection>('all_notes');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [subjects, setSubjects] = useState<NoteSubject[]>([]);
  const [topics, setTopics] = useState<NoteTopic[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);

  // Notes list filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubjectName, setFilterSubjectName] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | NoteStatus>('');
  const [busyNoteId, setBusyNoteId] = useState('');

  // Archive / Delete confirmation modals
  const [confirmArchiveNote, setConfirmArchiveNote] = useState<NoteItem | null>(null);
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<NoteItem | null>(null);

  // Create / Edit Library Note modal state
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCoverUrl, setFormCoverUrl] = useState('');
  const [formDriveUrl, setFormDriveUrl] = useState('');
  const [formSubject, setFormSubject] = useState<string>('Biology');
  const [formPriority, setFormPriority] = useState<NotePriority>('normal');
  const [formChapter, setFormChapter] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState<NoteStatus>('published');
  const [formDisplayOrder, setFormDisplayOrder] = useState(1);
  const [formTags, setFormTags] = useState<string[]>([]);
  const [formEvidence, setFormEvidence] = useState('');
  const [formYearsText, setFormYearsText] = useState('');
  const [formRepCountText, setFormRepCountText] = useState('');
  const [formConfidence, setFormConfidence] = useState<NoteConfidenceLevel>('');
  const [formReviewedDate, setFormReviewedDate] = useState('');
  const [showAdvancedMeta, setShowAdvancedMeta] = useState(false);
  const [noteModalSaving, setNoteModalSaving] = useState(false);
  const [noteModalError, setNoteModalError] = useState('');

  // Main Notes Library Showcase Cover modal state
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [libTitle, setLibTitle] = useState('');
  const [libSubtitle, setLibSubtitle] = useState('');
  const [libCoverUrl, setLibCoverUrl] = useState('');
  const [libCoverSaving, setLibCoverSaving] = useState(false);
  const [libCoverError, setLibCoverError] = useState('');

  // Subject & Chapter management form state
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectOrder, setNewSubjectOrder] = useState(7);
  const [newTopicSubjectId, setNewTopicSubjectId] = useState('');
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicOrder, setNewTopicOrder] = useState(1);
  const [editingSubject, setEditingSubject] = useState<NoteSubject | null>(null);
  const [editingTopic, setEditingTopic] = useState<NoteTopic | null>(null);
  const [taxonomyBusy, setTaxonomyBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const bundle = await fetchAdminNotesBundle();
      setSubjects(bundle.subjects);
      setTopics(bundle.topics);
      setNotes(bundle.notes);
      setNewTopicSubjectId((prev) => prev || bundle.subjects[0]?.subjectId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load study notes metadata.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.subjectId, s])),
    [subjects],
  );
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.topicId, t])), [topics]);
  const subjectNameLookup = useMemo(
    () => new Map(subjects.map((s) => [s.subjectId, s.name])),
    [subjects],
  );
  const topicNameLookup = useMemo(
    () => new Map(topics.map((t) => [t.topicId, t.name])),
    [topics],
  );

  const subjectChoiceOptions = useMemo(() => {
    const names = new Set<string>(LIBRARY_SUBJECTS);
    for (const s of subjects) {
      if (s.isActive && s.name) {
        names.add(mapSubjectIdToDisplayName(s.subjectId) || s.name);
      }
    }
    return Array.from(names);
  }, [subjects]);

  const chapterSuggestionsForForm = useMemo(() => {
    const subId = mapSubjectNameToSubjectId(formSubject);
    return topics.filter((t) => t.subjectId === subId).map((t) => t.name);
  }, [formSubject, topics]);

  const counts = useMemo(() => {
    const draft = notes.filter((n) => n.status === 'draft' && !n.isArchived).length;
    const unpublished = notes.filter((n) => n.status === 'unpublished' && !n.isArchived).length;
    const published = notes.filter((n) => n.status === 'published' && !n.isArchived).length;
    const archived = notes.filter((n) => n.isArchived).length;
    const featured = notes.filter(
      (n) => !n.isArchived && (n.priority === 'featured' || n.priority === 'very_high'),
    ).length;
    return {
      total: notes.length,
      draft,
      unpublished,
      published,
      archived,
      featured,
      subjects: subjects.length,
      topics: topics.length,
    };
  }, [notes, subjects.length, topics.length]);

  const sortedNotes = useMemo(() => sortLibraryNotes(notes), [notes]);
  const activeOrderedNotes = useMemo(
    () => sortedNotes.filter((n) => !n.isArchived),
    [sortedNotes],
  );

  const filteredNotes = useMemo(
    () =>
      filterAdminNotes({
        notes,
        section,
        searchQuery,
        subjectFilter: filterSubjectName,
        statusFilter: filterStatus,
        priorityFilter: filterPriority,
        subjectNameLookup,
        topicNameLookup,
      }),
    [
      filterPriority,
      filterStatus,
      filterSubjectName,
      notes,
      searchQuery,
      section,
      subjectNameLookup,
      topicNameLookup,
    ],
  );

  const parseYearsInput = (text: string): number[] =>
    text
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1990 && n <= 2100);

  const openCreateNoteModal = () => {
    const nextOrder = notes.reduce((max, n) => Math.max(max, n.displayOrder || 0), 0) + 1;
    setEditingNote(null);
    setFormTitle('');
    setFormCoverUrl('');
    setFormDriveUrl('');
    setFormSubject('Biology');
    setFormPriority('normal');
    setFormChapter('');
    setFormDesc('');
    setFormStatus('published');
    setFormDisplayOrder(nextOrder);
    setFormTags([]);
    setFormEvidence('');
    setFormYearsText('');
    setFormRepCountText('');
    setFormConfidence('');
    setFormReviewedDate('');
    setShowAdvancedMeta(false);
    setNoteModalError('');
    setNoteModalOpen(true);
  };

  const openEditModal = (note: NoteItem) => {
    const subjectDisplay =
      note.subject ||
      mapSubjectIdToDisplayName(note.subjectId) ||
      subjectMap.get(note.subjectId)?.name ||
      'Biology';
    const chapterDisplay = note.chapter || topicMap.get(note.topicId)?.name || '';
    const normPriority = normalizeNotePriority(note.priority);

    setEditingNote(note);
    setFormTitle(note.title);
    setFormCoverUrl(note.coverImageUrl || '');
    setFormDriveUrl(
      note.driveUrl || (note.driveFileId ? normalizeDrivePdfUrl(note.driveFileId) : ''),
    );
    setFormSubject(subjectDisplay);
    setFormPriority(
      normPriority === 'very_high'
        ? 'featured'
        : normPriority === 'high'
          ? 'high_priority'
          : normPriority || 'normal',
    );
    setFormChapter(chapterDisplay);
    setFormDesc(note.description || '');
    setFormStatus(note.status);
    setFormDisplayOrder(note.displayOrder || 0);
    setFormTags(note.tags || []);
    setFormEvidence(note.evidenceNotes || '');
    setFormYearsText((note.historicalPaperYears || []).join(', '));
    setFormRepCountText(note.repetitionCount !== null ? String(note.repetitionCount) : '');
    setFormConfidence(note.confidenceLevel || '');
    setFormReviewedDate(note.lastReviewedDate || '');
    setShowAdvancedMeta(
      Boolean(
        note.tags.length > 0 ||
          note.evidenceNotes ||
          note.historicalPaperYears.length > 0 ||
          note.repetitionCount !== null,
      ),
    );
    setNoteModalError('');
    setNoteModalOpen(true);
  };

  const handleSaveNoteModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteModalError('');

    if (formTitle.trim().length < 2) {
      setNoteModalError('Note title must be at least 2 characters.');
      return;
    }
    if (!isValidGoogleDrivePdfUrl(formDriveUrl)) {
      setNoteModalError(
        'Please paste a valid Google Drive PDF sharing link (e.g. https://drive.google.com/file/d/.../view?usp=sharing).',
      );
      return;
    }

    const chosenSubId = mapSubjectNameToSubjectId(formSubject);
    const matchingTopic = topics.find(
      (t) =>
        t.subjectId === chosenSubId &&
        t.name.trim().toLowerCase() === formChapter.trim().toLowerCase(),
    );

    setNoteModalSaving(true);
    setError('');
    setFeedback('');
    try {
      if (editingNote) {
        const repCount =
          formRepCountText.trim() === ''
            ? null
            : Number.isInteger(Number(formRepCountText.trim())) && Number(formRepCountText.trim()) >= 0
              ? Number(formRepCountText.trim())
              : null;

        await updateAdminLibraryNote(
          editingNote.noteId,
          {
            title: formTitle.trim(),
            coverImageUrl: formCoverUrl.trim(),
            driveUrl: formDriveUrl.trim(),
            subject: formSubject.trim(),
            subjectId: chosenSubId,
            priority: formPriority,
            chapter: formChapter.trim(),
            topicId: matchingTopic?.topicId,
            description: formDesc.trim(),
            status: formStatus,
            displayOrder: formDisplayOrder,
            tags: formTags,
            evidenceNotes: formEvidence,
            historicalPaperYears: parseYearsInput(formYearsText),
            repetitionCount: repCount,
            confidenceLevel: formConfidence,
            lastReviewedDate: formReviewedDate,
          },
          { existingCoverUrl: editingNote.coverImageUrl },
        );
        setFeedback(`Updated "${formTitle.trim()}" in Notes Library.`);
      } else {
        await createAdminLibraryNote({
          title: formTitle.trim(),
          coverImageUrl: formCoverUrl.trim(),
          driveUrl: formDriveUrl.trim(),
          subject: formSubject.trim(),
          subjectId: chosenSubId,
          priority: formPriority,
          chapter: formChapter.trim(),
          topicId: matchingTopic?.topicId,
          description: formDesc.trim(),
          status: formStatus,
          displayOrder: formDisplayOrder,
        });
        setFeedback(`Created "${formTitle.trim()}" (${NOTE_STATUS_LABELS[formStatus]}).`);
      }
      setNoteModalOpen(false);
      setEditingNote(null);
      await loadAll();
    } catch (err) {
      setNoteModalError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setNoteModalSaving(false);
    }
  };

  const openLibraryCoverModal = () => {
    setLibTitle(siteSettings.notesLibraryTitle || DEFAULT_NOTES_LIBRARY_TITLE);
    setLibSubtitle(siteSettings.notesLibrarySubtitle || DEFAULT_NOTES_LIBRARY_SUBTITLE);
    setLibCoverUrl(siteSettings.notesLibraryCoverUrl || '');
    setLibCoverError('');
    setCoverModalOpen(true);
  };

  const handleSaveLibraryCover = async (e: React.FormEvent) => {
    e.preventDefault();
    setLibCoverSaving(true);
    setLibCoverError('');
    setFeedback('');
    try {
      await saveNotesLibraryShowcaseSettings({
        notesLibraryTitle: libTitle.trim() || DEFAULT_NOTES_LIBRARY_TITLE,
        notesLibrarySubtitle: libSubtitle.trim() || DEFAULT_NOTES_LIBRARY_SUBTITLE,
        notesLibraryCoverUrl: libCoverUrl.trim(),
      });
      await refreshSiteData();
      setCoverModalOpen(false);
      setFeedback('Main SAU Tayari Notes Library showcase cover and details updated.');
    } catch (err) {
      setLibCoverError(err instanceof Error ? err.message : 'Unable to save library cover.');
    } finally {
      setLibCoverSaving(false);
    }
  };

  const handleQuickPriorityChange = async (note: NoteItem, nextPriority: NoteLibraryPriority) => {
    setBusyNoteId(note.noteId);
    setError('');
    try {
      await updateAdminNoteQuickFields(note.noteId, { priority: nextPriority });
      await loadAll();
      setFeedback(`Updated priority of "${note.title}" to ${getDisplayPriorityLabel(nextPriority)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change note priority.');
    } finally {
      setBusyNoteId('');
    }
  };

  const handleMoveNoteOrder = async (noteId: string, direction: 'up' | 'down') => {
    const idx = activeOrderedNotes.findIndex((n) => n.noteId === noteId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= activeOrderedNotes.length) return;

    const reordered = [...activeOrderedNotes];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const pairs = reordered.map((n, index) => ({
      noteId: n.noteId,
      displayOrder: index + 1,
    }));

    setBusyNoteId(noteId);
    setError('');
    try {
      await reorderAdminNotes(pairs);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reorder notes.');
    } finally {
      setBusyNoteId('');
    }
  };

  const handleDeleteNoteConfirmed = async () => {
    if (!confirmDeleteNote) return;
    const target = confirmDeleteNote;
    setBusyNoteId(target.noteId);
    setError('');
    setFeedback('');
    try {
      await deleteAdminNote(target.noteId);
      setConfirmDeleteNote(null);
      await loadAll();
      setFeedback(`Deleted "${target.title}" from Notes Library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete note.');
    } finally {
      setBusyNoteId('');
    }
  };

  const handleNoteAction = async (
    note: NoteItem,
    action: 'publish' | 'unpublish' | 'draft' | 'archive' | 'restore',
  ) => {
    setBusyNoteId(note.noteId);
    setError('');
    setFeedback('');
    try {
      await transitionAdminNoteStatus(note.noteId, action);
      setConfirmArchiveNote(null);
      const label =
        action === 'publish'
          ? 'published to SAU Tayari Notes Library'
          : action === 'unpublish'
            ? 'unpublished (hidden from students)'
            : action === 'draft'
              ? 'moved to Drafts'
              : action === 'archive'
                ? 'archived (Drive link kept safe)'
                : 'restored from archive';
      setFeedback(`"${note.title}" ${label}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyNoteId('');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newSubjectName.trim().length < 2) {
      setError('Subject name must be at least 2 characters.');
      return;
    }
    setTaxonomyBusy(true);
    setError('');
    try {
      await createAdminNoteSubject({
        name: newSubjectName.trim(),
        order: newSubjectOrder,
        isActive: true,
      });
      setNewSubjectName('');
      await loadAll();
      setFeedback('Subject added to Notes Library.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add subject.');
    } finally {
      setTaxonomyBusy(false);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicSubjectId || newTopicName.trim().length < 2) {
      setError('Select a parent subject and enter a chapter name (at least 2 characters).');
      return;
    }
    setTaxonomyBusy(true);
    setError('');
    try {
      await createAdminNoteTopic({
        subjectId: newTopicSubjectId,
        name: newTopicName.trim(),
        order: newTopicOrder,
        isActive: true,
      });
      setNewTopicName('');
      await loadAll();
      setFeedback('Chapter added to subject taxonomy.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add chapter.');
    } finally {
      setTaxonomyBusy(false);
    }
  };

  const navButtons: Array<{ key: NotesAdminSection; label: string; badge?: number }> = [
    { key: 'all_notes', label: 'Notes Library', badge: counts.total },
    { key: 'published', label: 'Published', badge: counts.published },
    { key: 'drafts', label: 'Drafts', badge: counts.draft },
    { key: 'unpublished', label: 'Unpublished', badge: counts.unpublished },
    { key: 'archived', label: 'Archived', badge: counts.archived },
    { key: 'taxonomy', label: 'Subjects & Chapters' },
  ];

  const parsedModalDriveId = extractGoogleDriveFileId(formDriveUrl);

  const getNoteDriveUrl = (note: NoteItem): string =>
    (note.driveUrl || '').trim() ||
    (note.driveFileId ? normalizeDrivePdfUrl(note.driveFileId) : '');

  const getPrioritySelectVal = (note: NoteItem): NoteLibraryPriority => {
    if (note.priority === 'featured' || note.priority === 'very_high') return 'featured';
    if (note.priority === 'high_priority' || note.priority === 'high') return 'high_priority';
    return 'normal';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#702B32] dark:text-[#F08A98]" />
            <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Notes Library Manager
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
            Manage Firestore study note metadata, Google Drive PDF sharing links, cover images, priorities, display order, and publishing status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCreateNoteModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#087443] text-white text-xs sm:text-sm font-bold hover:bg-[#065E36] shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Note</span>
          </button>

          <button
            type="button"
            onClick={openLibraryCoverModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C9A45C] dark:border-[#C9A45C]/50 bg-[#FFF8EF] dark:bg-[#202228] text-xs font-semibold text-[#702B32] dark:text-[#F5B51F] hover:bg-[#FAF1E4] dark:hover:bg-[#282B33] cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Library Cover</span>
          </button>

          <button
            type="button"
            onClick={() => void loadAll()}
            aria-label="Refresh notes list"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {navButtons.map((btn) => {
          const active = section === btn.key;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => setSection(btn.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#294B2D] text-white border-[#294B2D] shadow-xs'
                  : 'bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] border-[#E7E0D4] dark:border-[#2E3036] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]'
              }`}
            >
              <span>{btn.label}</span>
              {typeof btn.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#FAF6EE] dark:bg-[#202228] text-[#252525]/80 dark:text-[#B8B2A6]'
                  }`}
                >
                  {btn.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#087443]/30 dark:border-[#5FD09A]/40 px-4 py-3 text-sm text-[#087443] dark:text-[#A7F3D0] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-10 text-center text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
          Loading Notes Library Manager...
        </div>
      ) : (
        <>
          {/* NOTES LIBRARY / PUBLISHED / DRAFTS / UNPUBLISHED / ARCHIVED */}
          {section !== 'taxonomy' && (
            <div className="space-y-4">
              {/* Showcase Library Card Preview Strip */}
              {section === 'all_notes' && (
                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={resolveLibraryHeroCoverSrc(siteSettings.notesLibraryCoverUrl)}
                      alt={siteSettings.notesLibraryTitle || DEFAULT_NOTES_LIBRARY_TITLE}
                      className="w-20 h-14 rounded-xl object-cover border border-[#E7E0D4] dark:border-[#2E3036] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#702B32] dark:text-[#F08A98]">
                        Student Entry Showcase Card (/notes)
                      </p>
                      <p className="font-display font-bold text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] truncate">
                        {siteSettings.notesLibraryTitle || DEFAULT_NOTES_LIBRARY_TITLE}
                      </p>
                      <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                        {counts.published} published {counts.published === 1 ? 'note' : 'notes'} ·{' '}
                        {counts.featured} featured
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={openLibraryCoverModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F3ECDF] dark:hover:bg-[#282B33] shrink-0 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-[#702B32] dark:text-[#F08A98]" />
                    <span>Edit Main Library Cover</span>
                  </button>
                </div>
              )}

              <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4 shadow-xs">
                {/* Search & Filters */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#252525]/50 dark:text-[#8E897E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search notes by title, chapter, subject, or Drive link..."
                      className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] pl-9 pr-3 py-2 text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={filterSubjectName}
                      onChange={(e) => setFilterSubjectName(e.target.value)}
                      aria-label="Filter by subject"
                      className="rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                    >
                      <option value="">All Subjects</option>
                      {subjectChoiceOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <select
                      value={filterPriority}
                      onChange={(e) => setFilterPriority(e.target.value)}
                      aria-label="Filter by priority"
                      className="rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                    >
                      <option value="">All Priorities</option>
                      {NOTE_LIBRARY_PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {section === 'all_notes' && (
                      <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value as '' | NoteStatus)}
                        aria-label="Filter by status"
                        className="rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                      >
                        <option value="">All Statuses</option>
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                        <option value="unpublished">Unpublished</option>
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={openCreateNoteModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#087443] text-white text-xs sm:text-sm font-semibold hover:bg-[#065E36] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Note</span>
                    </button>
                  </div>
                </div>

                {filteredNotes.length === 0 ? (
                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-8 text-center space-y-3">
                    <BookOpen className="w-8 h-8 text-[#702B32]/60 dark:text-[#F08A98]/70 mx-auto" />
                    <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      No notes found in this view.
                    </p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                      Click Create New Note to add a Google Drive PDF link, cover image, subject, priority, and status.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Admin Management Table */}
                    <div className="hidden md:block overflow-x-auto rounded-xl border border-[#EAE2D3] dark:border-[#2E3036]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAF6EE] dark:bg-[#202228] border-b border-[#EAE2D3] dark:border-[#2E3036] text-[11px] font-bold uppercase tracking-wider text-[#252525]/70 dark:text-[#B8B2A6]">
                            <th className="py-3 px-3 w-24">Order</th>
                            <th className="py-3 px-3">Note &amp; Chapter</th>
                            <th className="py-3 px-3 w-32">Subject</th>
                            <th className="py-3 px-3 w-40">Priority</th>
                            <th className="py-3 px-3 w-28">Status</th>
                            <th className="py-3 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#2E3036] text-sm">
                          {filteredNotes.map((note) => {
                            const sName =
                              note.subject ||
                              subjectMap.get(note.subjectId)?.name ||
                              mapSubjectIdToDisplayName(note.subjectId) ||
                              'Subject';
                            const tName = note.chapter || topicMap.get(note.topicId)?.name || '';
                            const busy = busyNoteId === note.noteId;
                            const orderIdx = activeOrderedNotes.findIndex(
                              (n) => n.noteId === note.noteId,
                            );
                            const driveShareUrl = getNoteDriveUrl(note);

                            return (
                              <tr key={note.noteId} className="hover:bg-[#FFF8EF]/55 dark:hover:bg-[#202228]/70 align-middle">
                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-xs font-bold text-[#252525]/75 dark:text-[#B8B2A6] tabular-nums w-7">
                                      #{note.displayOrder || 0}
                                    </span>
                                    {!note.isArchived && (
                                      <div className="flex flex-col gap-0.5">
                                        <button
                                          type="button"
                                          disabled={busy || orderIdx <= 0}
                                          onClick={() => void handleMoveNoteOrder(note.noteId, 'up')}
                                          aria-label={`Move ${note.title} up`}
                                          className="p-0.5 rounded border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33] disabled:opacity-35 cursor-pointer"
                                        >
                                          <ArrowUp className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={
                                            busy ||
                                            orderIdx === -1 ||
                                            orderIdx >= activeOrderedNotes.length - 1
                                          }
                                          onClick={() => void handleMoveNoteOrder(note.noteId, 'down')}
                                          aria-label={`Move ${note.title} down`}
                                          className="p-0.5 rounded border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33] disabled:opacity-35 cursor-pointer"
                                        >
                                          <ArrowDown className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>

                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-3 min-w-[220px]">
                                    <img
                                      src={resolveNoteCoverSrc(note.coverImageUrl, sName)}
                                      alt={note.title}
                                      onError={(e) => {
                                        e.currentTarget.src = resolveNoteCoverSrc('', sName);
                                      }}
                                      className="w-16 h-12 rounded-lg object-cover border border-[#E7E0D4] dark:border-[#2E3036] shrink-0 bg-[#FAF6EE] dark:bg-[#202228]"
                                    />
                                    <div className="min-w-0">
                                      <p className="font-bold text-sm text-[#252525] dark:text-[#F4EFE6] line-clamp-1">
                                        {note.title}
                                      </p>
                                      <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] line-clamp-1">
                                        {tName ? `Chapter: ${tName}` : 'General Chapter'}
                                        {note.description ? ` · ${note.description}` : ''}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3 px-3">
                                  <span className="inline-flex px-2.5 py-1 rounded-lg bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#5FD09A] text-xs font-bold">
                                    {sName}
                                  </span>
                                </td>

                                <td className="py-3 px-3">
                                  <select
                                    value={getPrioritySelectVal(note)}
                                    disabled={busy}
                                    aria-label={`Change priority for ${note.title}`}
                                    onChange={(e) =>
                                      void handleQuickPriorityChange(
                                        note,
                                        e.target.value as NoteLibraryPriority,
                                      )
                                    }
                                    className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-2 py-1.5 text-xs font-semibold bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                                  >
                                    {NOTE_LIBRARY_PRIORITY_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </td>

                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                      note.isArchived
                                        ? 'bg-stone-100 dark:bg-[#202228] text-stone-700 dark:text-[#B8B2A6]'
                                        : note.status === 'published'
                                          ? 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#5FD09A]'
                                          : note.status === 'unpublished'
                                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700/60'
                                            : 'bg-[#FDF1D6] dark:bg-amber-950/40 text-[#8C5B00] dark:text-[#F5B51F]'
                                    }`}
                                  >
                                    {note.isArchived ? 'Archived' : NOTE_STATUS_LABELS[note.status]}
                                  </span>
                                </td>

                                <td className="py-3 px-3">
                                  <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                    {driveShareUrl && (
                                      <a
                                        href={driveShareUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        <span>Open PDF</span>
                                      </a>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => openEditModal(note)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Edit</span>
                                    </button>

                                    {!note.isArchived && note.status !== 'published' && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleNoteAction(note, 'publish')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#087443] text-white text-xs font-semibold hover:bg-[#065E36] disabled:opacity-60 cursor-pointer"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        <span>Publish</span>
                                      </button>
                                    )}

                                    {!note.isArchived && note.status === 'published' && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleNoteAction(note, 'unpublish')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5B51F] text-[#252525] text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                                      >
                                        <Clock className="w-3.5 h-3.5" />
                                        <span>Unpublish</span>
                                      </button>
                                    )}

                                    {!note.isArchived ? (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => setConfirmArchiveNote(note)}
                                        title="Archive note"
                                        aria-label={`Archive ${note.title}`}
                                        className="p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-[#702B32] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] disabled:opacity-60 cursor-pointer"
                                      >
                                        <Archive className="w-3.5 h-3.5" />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleNoteAction(note, 'restore')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#294B2D] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                                      >
                                        <ArchiveRestore className="w-3.5 h-3.5" />
                                        <span>Restore</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setConfirmDeleteNote(note)}
                                      aria-label={`Delete ${note.title}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards View */}
                    <div className="md:hidden divide-y divide-[#F0EAE0] dark:divide-[#2E3036]">
                      {filteredNotes.map((note) => {
                        const sName =
                          note.subject ||
                          subjectMap.get(note.subjectId)?.name ||
                          mapSubjectIdToDisplayName(note.subjectId) ||
                          'Subject';
                        const tName = note.chapter || topicMap.get(note.topicId)?.name || '';
                        const busy = busyNoteId === note.noteId;
                        const orderIdx = activeOrderedNotes.findIndex(
                          (n) => n.noteId === note.noteId,
                        );
                        const driveShareUrl = getNoteDriveUrl(note);

                        return (
                          <div key={`m-${note.noteId}`} className="py-4 space-y-3">
                            <div className="flex items-start gap-3">
                              <img
                                src={resolveNoteCoverSrc(note.coverImageUrl, sName)}
                                alt={note.title}
                                onError={(e) => {
                                  e.currentTarget.src = resolveNoteCoverSrc('', sName);
                                }}
                                className="w-16 h-14 rounded-xl object-cover border border-[#E7E0D4] dark:border-[#2E3036] shrink-0 bg-[#FAF6EE] dark:bg-[#202228]"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 rounded bg-[#FAF6EE] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#343740] text-[10px] font-mono font-bold text-[#252525] dark:text-[#E7E1D7]">
                                    #{note.displayOrder || 0}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#5FD09A] text-[11px] font-bold">
                                    {sName}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-[#FDF1D6] dark:bg-amber-950/40 text-[#8C5B00] dark:text-[#F5B51F] text-[11px] font-semibold">
                                    {note.isArchived ? 'Archived' : NOTE_STATUS_LABELS[note.status]}
                                  </span>
                                </div>
                                <h4 className="font-bold text-sm text-[#252525] dark:text-[#F4EFE6]">{note.title}</h4>
                                {tName && (
                                  <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">Chapter: {tName}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {!note.isArchived && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy || orderIdx <= 0}
                                    onClick={() => void handleMoveNoteOrder(note.noteId, 'up')}
                                    aria-label={`Move ${note.title} up`}
                                    className="p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] disabled:opacity-35 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      busy ||
                                      orderIdx === -1 ||
                                      orderIdx >= activeOrderedNotes.length - 1
                                    }
                                    onClick={() => void handleMoveNoteOrder(note.noteId, 'down')}
                                    aria-label={`Move ${note.title} down`}
                                    className="p-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] disabled:opacity-35 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}

                              <select
                                value={getPrioritySelectVal(note)}
                                disabled={busy}
                                aria-label={`Mobile priority for ${note.title}`}
                                onChange={(e) =>
                                  void handleQuickPriorityChange(
                                    note,
                                    e.target.value as NoteLibraryPriority,
                                  )
                                }
                                className="rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-2 py-1.5 text-xs font-semibold bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                              >
                                {NOTE_LIBRARY_PRIORITY_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>

                              {driveShareUrl && (
                                <a
                                  href={driveShareUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Open PDF</span>
                                </a>
                              )}

                              <button
                                type="button"
                                onClick={() => openEditModal(note)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>

                              {!note.isArchived && note.status !== 'published' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleNoteAction(note, 'publish')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#087443] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Publish</span>
                                </button>
                              )}

                              {!note.isArchived && note.status === 'published' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleNoteAction(note, 'unpublish')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5B51F] text-[#252525] text-xs font-semibold cursor-pointer"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>Unpublish</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteNote(note)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* SUBJECT & CHAPTER TAXONOMY MANAGEMENT */}
          {section === 'taxonomy' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Subjects */}
              <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Subject Management
                </h3>

                <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="New Subject Name"
                    className="flex-1 min-w-[160px] rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] px-3 py-2 text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={newSubjectOrder}
                    onChange={(e) => setNewSubjectOrder(Number(e.target.value))}
                    className="w-20 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] px-2.5 py-2 text-sm text-[#252525] dark:text-[#F4EFE6]"
                  />
                  <button
                    type="submit"
                    disabled={taxonomyBusy}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#294B2D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>Add</span>
                  </button>
                </form>

                <div className="divide-y divide-[#F0EAE0] dark:divide-[#2E3036]">
                  {subjects.map((s) => (
                    <div key={s.subjectId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">
                          #{s.order} {s.name}
                        </p>
                        <p className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6]">
                          {s.isActive ? 'Visible to students' : 'Hidden'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void updateAdminNoteSubject(s.subjectId, {
                              name: s.name,
                              order: s.order,
                              isActive: !s.isActive,
                            }).then(loadAll)
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                        >
                          {s.isActive ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubject({ ...s })}
                          className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chapters / Topics */}
              <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Chapter &amp; Topic Suggestions
                </h3>

                <form onSubmit={handleAddTopic} className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={newTopicSubjectId}
                      onChange={(e) => setNewTopicSubjectId(e.target.value)}
                      className="rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2 text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                    >
                      {subjects.map((s) => (
                        <option key={s.subjectId} value={s.subjectId}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newTopicName}
                      onChange={(e) => setNewTopicName(e.target.value)}
                      placeholder="New Chapter / Topic Name"
                      className="flex-1 min-w-[150px] rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] px-3 py-2 text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={newTopicOrder}
                      onChange={(e) => setNewTopicOrder(Number(e.target.value))}
                      className="w-20 rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] px-2.5 py-2 text-sm text-[#252525] dark:text-[#F4EFE6]"
                    />
                    <button
                      type="submit"
                      disabled={taxonomyBusy}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#702B32] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>
                </form>

                <div className="max-h-[420px] overflow-y-auto divide-y divide-[#F0EAE0] dark:divide-[#2E3036]">
                  {topics.map((t) => (
                    <div key={t.topicId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#252525] dark:text-[#F4EFE6] truncate">{t.name}</p>
                        <p className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6]">
                          {subjectMap.get(t.subjectId)?.name || t.subjectId} · #{t.order} ·{' '}
                          {t.isActive ? 'Visible' : 'Hidden'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void updateAdminNoteTopic(t.topicId, {
                              subjectId: t.subjectId,
                              name: t.name,
                              order: t.order,
                              isActive: !t.isActive,
                            }).then(loadAll)
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                        >
                          {t.isActive ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTopic({ ...t })}
                          className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Library Note Modal */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingNote ? 'Edit Note' : 'Create New Note'}
        >
          <form
            onSubmit={handleSaveNoteModal}
            className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#F0EAE0] dark:border-[#2E3036] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                  {editingNote ? 'Edit Library Note' : 'Create New Note'}
                </h3>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                  Save note metadata in Firestore with a Google Drive sharing link for direct student access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNoteModalOpen(false);
                  setEditingNote(null);
                }}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {noteModalError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{noteModalError}</span>
              </div>
            )}

            {/* 1. Note Title */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                1. Note Title *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., Cell Biology & Organelles High-Yield Notes"
                className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* 2. Google Drive PDF Sharing URL */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                2. Google Drive PDF Sharing URL *
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    required
                    value={formDriveUrl}
                    onChange={(e) => setFormDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                    className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] pl-10 pr-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
                {parsedModalDriveId && (
                  <a
                    href={formDriveUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Test Link</span>
                  </a>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {formDriveUrl.trim() ? (
                  parsedModalDriveId ? (
                    <span className="text-[#087443] dark:text-[#5FD09A] font-semibold">
                      Valid Google Drive File ID detected: <code className="font-mono">{parsedModalDriveId}</code>
                    </span>
                  ) : (
                    <span className="text-red-700 dark:text-red-300 font-semibold">
                      Enter a valid Google Drive file sharing link (not a folder URL).
                    </span>
                  )
                ) : (
                  <span className="text-[#252525]/60 dark:text-[#B8B2A6]">
                    Supports drive.google.com/file/d/..., /open?id=..., and /uc?id=... sharing URLs.
                  </span>
                )}
              </div>
            </div>

            {/* 3. Cover Image */}
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#252525] dark:text-[#F4EFE6]">
                  3. Cover Image (Preset or Image URL)
                </label>
                {formCoverUrl && (
                  <button
                    type="button"
                    onClick={() => setFormCoverUrl('')}
                    className="text-[11px] font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline cursor-pointer"
                  >
                    Use Subject Default
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-start">
                <img
                  src={resolveNoteCoverSrc(formCoverUrl, formSubject)}
                  alt="Cover preview"
                  onError={(e) => {
                    e.currentTarget.src = resolveNoteCoverSrc('', formSubject);
                  }}
                  className="w-32 h-24 rounded-xl object-cover border border-[#E7E0D4] dark:border-[#343740] shrink-0 bg-white dark:bg-[#121316]"
                />

                <div className="flex-1 space-y-2 w-full">
                  <input
                    type="text"
                    value={
                      formCoverUrl.startsWith('data:') || formCoverUrl.startsWith('preset:')
                        ? ''
                        : formCoverUrl
                    }
                    onChange={(e) => setFormCoverUrl(e.target.value)}
                    placeholder={
                      formCoverUrl.startsWith('data:')
                        ? 'Legacy embedded cover preserved (choose preset or paste https:// URL to replace)'
                        : formCoverUrl.startsWith('preset:')
                          ? `${formCoverUrl.replace('preset:', '').toUpperCase()} preset selected (or paste https:// URL)`
                          : 'Paste https:// cover image URL or /static-path'
                    }
                    className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] px-3 py-2 text-xs"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {NOTE_COVER_PRESETS.map((preset) => {
                      const isSelected = formCoverUrl === preset.key;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => setFormCoverUrl(preset.key)}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                            isSelected
                              ? 'bg-[#702B32] text-white border-[#702B32]'
                              : 'border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#18191E] text-[#252525]/80 dark:text-[#D5CFC4] hover:border-[#702B32] dark:hover:border-[#F08A98]'
                          }`}
                        >
                          {preset.subject ? `${preset.subject} Preset` : preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">
                    Local image uploads to Firestore are disabled (no Firebase Storage on Spark free plan). Choose a bundled WebP preset or paste an https:// or / image URL.
                  </p>
                </div>
              </div>
            </div>

            {/* 4. Subject, 5. Priority, 6. Chapter/Topic */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                  4. Subject *
                </label>
                <select
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2.5 text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                >
                  {subjectChoiceOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                  5. Priority
                </label>
                <select
                  value={
                    formPriority === 'very_high'
                      ? 'featured'
                      : formPriority === 'high'
                        ? 'high_priority'
                        : formPriority || 'normal'
                  }
                  onChange={(e) => setFormPriority(e.target.value as NotePriority)}
                  className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] px-3 py-2.5 text-sm bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                >
                  {NOTE_LIBRARY_PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                  6. Chapter / Topic
                </label>
                <input
                  type="text"
                  list="note-chapter-suggestions"
                  maxLength={200}
                  value={formChapter}
                  onChange={(e) => setFormChapter(e.target.value)}
                  placeholder="e.g., Cell Biology"
                  className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] px-3 py-2.5 text-sm"
                />
                <datalist id="note-chapter-suggestions">
                  {chapterSuggestionsForForm.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* 7. Short Description */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                7. Short Description
              </label>
              <textarea
                rows={2}
                maxLength={1500}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Brief summary of chapters, key formulas, or concepts inside this PDF..."
                className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] px-3.5 py-2 text-sm"
              />
            </div>

            {/* 8. Status & Display Order */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                  8. Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['published', 'draft', 'unpublished'] as NoteStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFormStatus(st)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        formStatus === st
                          ? st === 'published'
                            ? 'bg-[#087443] text-white border-[#087443]'
                            : st === 'unpublished'
                              ? 'bg-[#702B32] text-white border-[#702B32]'
                              : 'bg-[#294B2D] text-white border-[#294B2D]'
                          : 'bg-white dark:bg-[#121316] text-[#252525] dark:text-[#E7E1D7] border-[#E7E0D4] dark:border-[#343740] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]'
                      }`}
                    >
                      {NOTE_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">
                  9. Display Order
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={formDisplayOrder}
                  onChange={(e) => setFormDisplayOrder(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            {/* Optional Historical Metadata when editing existing notes */}
            {editingNote && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvancedMeta((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {showAdvancedMeta
                      ? 'Hide Past-Paper Evidence Metadata'
                      : 'Show Past-Paper Evidence Metadata (Optional)'}
                  </span>
                </button>

                {showAdvancedMeta && (
                  <div className="mt-3 rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Paper Years</label>
                        <input
                          type="text"
                          value={formYearsText}
                          onChange={(e) => setFormYearsText(e.target.value)}
                          placeholder="2024, 2023"
                          className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-3 py-1.5 text-xs bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Repetitions</label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={formRepCountText}
                          onChange={(e) => setFormRepCountText(e.target.value)}
                          className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-3 py-1.5 text-xs bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Confidence</label>
                        <select
                          value={formConfidence}
                          onChange={(e) => setFormConfidence(e.target.value as NoteConfidenceLevel)}
                          className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-3 py-1.5 text-xs bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                        >
                          <option value="">Not Specified</option>
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1.5">Tags</p>
                      <div className="flex flex-wrap gap-1.5">
                        {NOTE_TAG_OPTIONS.map((tag) => {
                          const selected = formTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setFormTags((prev) =>
                                  selected ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 10),
                                )
                              }
                              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                selected
                                  ? 'bg-[#702B32] text-white border-[#702B32]'
                                  : 'bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] border-[#E7E0D4] dark:border-[#343740]'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Evidence Notes</label>
                        <input
                          type="text"
                          value={formEvidence}
                          onChange={(e) => setFormEvidence(e.target.value)}
                          className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-3 py-1.5 text-xs bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Last Reviewed</label>
                        <input
                          type="date"
                          value={formReviewedDate}
                          onChange={(e) => setFormReviewedDate(e.target.value)}
                          className="w-full rounded-lg border border-[#E7E0D4] dark:border-[#343740] px-3 py-1.5 text-xs bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6]"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-[#252525]/60 dark:text-[#B8B2A6]">{PAST_PAPER_DISCLAIMER}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#F0EAE0] dark:border-[#2E3036]">
              <button
                type="button"
                onClick={() => {
                  setNoteModalOpen(false);
                  setEditingNote(null);
                }}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={noteModalSaving}
                className="px-5 py-2 rounded-xl bg-[#087443] text-white text-sm font-semibold hover:bg-[#065E36] disabled:opacity-60 cursor-pointer"
              >
                {noteModalSaving
                  ? 'Saving...'
                  : editingNote
                    ? 'Save Note Changes'
                    : 'Create Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Notes Library Showcase Cover Settings Modal */}
      {coverModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit SAU Tayari Notes Library Cover"
        >
          <form
            onSubmit={handleSaveLibraryCover}
            className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#F0EAE0] dark:border-[#2E3036] pb-3">
              <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                SAU Tayari Notes Library Showcase Cover
              </h3>
              <button
                type="button"
                onClick={() => setCoverModalOpen(false)}
                className="p-1.5 rounded-lg text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {libCoverError && (
              <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs text-red-800 dark:text-red-200">
                {libCoverError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Showcase Card Title</label>
              <input
                type="text"
                required
                maxLength={140}
                value={libTitle}
                onChange={(e) => setLibTitle(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] mb-1">Showcase Subtitle</label>
              <textarea
                rows={2}
                maxLength={400}
                value={libSubtitle}
                onChange={(e) => setLibSubtitle(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#252525] dark:text-[#F4EFE6]">Library Cover Image</label>
                {libCoverUrl && (
                  <button
                    type="button"
                    onClick={() => setLibCoverUrl('')}
                    className="text-[11px] font-semibold text-[#702B32] dark:text-[#F08A98] hover:underline cursor-pointer"
                  >
                    Reset to Default Artwork
                  </button>
                )}
              </div>

              <img
                src={resolveLibraryHeroCoverSrc(libCoverUrl)}
                alt="Notes Library Showcase Cover Preview"
                onError={(e) => {
                  e.currentTarget.src = resolveLibraryHeroCoverSrc('');
                }}
                className="w-full h-44 rounded-xl object-cover border border-[#E7E0D4] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#121316]"
              />

              <input
                type="text"
                value={
                  libCoverUrl.startsWith('data:') || libCoverUrl.startsWith('preset:')
                    ? ''
                    : libCoverUrl
                }
                onChange={(e) => setLibCoverUrl(e.target.value)}
                placeholder={
                  libCoverUrl.startsWith('data:')
                    ? 'Legacy embedded cover preserved (choose preset or paste https:// URL to replace)'
                    : libCoverUrl.startsWith('preset:')
                      ? `${libCoverUrl.replace('preset:', '').toUpperCase()} preset selected (or paste https:// URL)`
                      : 'Paste https:// cover image URL or /static-path'
                }
                className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] px-3 py-2 text-xs"
              />

              <div className="flex flex-wrap gap-1.5">
                {NOTE_COVER_PRESETS.map((preset) => {
                  const isSelected = libCoverUrl === preset.key;
                  return (
                    <button
                      key={`lib-${preset.key}`}
                      type="button"
                      onClick={() => setLibCoverUrl(preset.key)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        isSelected
                          ? 'bg-[#702B32] text-white border-[#702B32]'
                          : 'border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#202228] text-[#252525]/80 dark:text-[#D5CFC4] hover:border-[#702B32] dark:hover:border-[#F08A98]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">
                Local image uploads to Firestore are disabled (no Firebase Storage on Spark free plan). Choose a bundled preset or paste an https:// or / image URL.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#F0EAE0] dark:border-[#2E3036]">
              <button
                type="button"
                onClick={() => setCoverModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={libCoverSaving}
                className="px-5 py-2 rounded-xl bg-[#087443] text-white text-sm font-semibold hover:bg-[#065E36] disabled:opacity-60 cursor-pointer"
              >
                {libCoverSaving ? 'Saving...' : 'Save Library Cover'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteNote && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              Delete Study Note?
            </h3>
            <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
              Permanently remove <strong>{confirmDeleteNote.title}</strong> from the SAU Tayari Notes Library? This deletes its Firestore metadata entry while leaving your file in Google Drive untouched.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteNote(null)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyNoteId === confirmDeleteNote.noteId}
                onClick={() => void handleDeleteNoteConfirmed()}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busyNoteId === confirmDeleteNote.noteId ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {confirmArchiveNote && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              Archive Study Note?
            </h3>
            <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
              Archiving <strong>{confirmArchiveNote.title}</strong> hides it from students while preserving the Firestore record. You can restore it anytime from Archived.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmArchiveNote(null)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleNoteAction(confirmArchiveNote, 'archive')}
                className="px-4 py-2 rounded-xl bg-[#702B32] text-white text-sm font-semibold cursor-pointer"
              >
                Archive Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateAdminNoteSubject(editingSubject.subjectId, {
                name: editingSubject.name,
                order: editingSubject.order,
                isActive: editingSubject.isActive,
              });
              setEditingSubject(null);
              await loadAll();
            }}
            className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-sm w-full p-5 space-y-3 shadow-2xl"
          >
            <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">Edit Subject</h3>
            <input
              type="text"
              value={editingSubject.name}
              onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
              className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={editingSubject.order}
              onChange={(e) =>
                setEditingSubject({ ...editingSubject, order: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="px-3 py-1.5 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#294B2D] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Chapter Modal */}
      {editingTopic && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateAdminNoteTopic(editingTopic.topicId, {
                subjectId: editingTopic.subjectId,
                name: editingTopic.name,
                order: editingTopic.order,
                isActive: editingTopic.isActive,
              });
              setEditingTopic(null);
              await loadAll();
            }}
            className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] max-w-sm w-full p-5 space-y-3 shadow-2xl"
          >
            <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">Edit Chapter</h3>
            <input
              type="text"
              value={editingTopic.name}
              onChange={(e) => setEditingTopic({ ...editingTopic, name: e.target.value })}
              className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={editingTopic.order}
              onChange={(e) =>
                setEditingTopic({ ...editingTopic, order: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-[#E7E0D4] dark:border-[#343740] bg-white dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                className="px-3 py-1.5 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#702B32] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
