import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Clock,
  ExternalLink,
  FileText,
  Layers,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import {
  DEFAULT_NOTES_LIBRARY_COVER,
  DEFAULT_NOTES_LIBRARY_SUBTITLE,
  DEFAULT_NOTES_LIBRARY_TITLE,
  getDefaultSubjectCover,
  resolveLibraryHeroCoverSrc,
  resolveNoteCoverSrc,
} from '../lib/noteCovers';
import {
  fetchStudentStudyMaterials,
  recordStudentNoteView,
  toggleStudentNoteBookmark,
} from '../lib/notesService';
import {
  buildLibraryTopicFilterOptions,
  filterAndSortLibraryNotes,
  formatFileSize,
  getDisplayPriorityLabel,
  isFeaturedNotePriority,
  isHighPriorityNote,
  LIBRARY_SUBJECTS,
  mapSubjectIdToDisplayName,
  mapSubjectNameToSubjectId,
  PAST_PAPER_DISCLAIMER,
  type NoteActivity,
  type NoteSubject,
  type NoteTopic,
  type PublicNoteItem,
} from '../shared/notesTypes';
import { StudentShell } from '../components/StudentShell';

interface StudyMaterialsPageProps {
  viewMode?: 'entry' | 'library';
}

export function StudyMaterialsPage({ viewMode = 'entry' }: StudyMaterialsPageProps) {
  const { user, authReady, siteSettings } = useApp();
  const { subjectId = '', topicId = '' } = useParams<{ subjectId?: string; topicId?: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCatalogIncomplete, setIsCatalogIncomplete] = useState(false);
  const [subjects, setSubjects] = useState<NoteSubject[]>([]);
  const [topics, setTopics] = useState<NoteTopic[]>([]);
  const [notes, setNotes] = useState<PublicNoteItem[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [recentActivity, setRecentActivity] = useState<NoteActivity[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>(() =>
    subjectId ? mapSubjectIdToDisplayName(subjectId) : '',
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(() => topicId || '');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  useEffect(() => {
    setSelectedSubject(subjectId ? mapSubjectIdToDisplayName(subjectId) : '');
  }, [subjectId]);

  useEffect(() => {
    if (topicId) {
      setSelectedTopic(topicId);
    }
  }, [topicId]);

  const loadStudyMaterials = useCallback(async () => {
    if (!authReady) return;
    if (!isActiveAuthenticatedStudent(user)) {
      setSubjects([]);
      setTopics([]);
      setNotes([]);
      setBookmarkedIds(new Set());
      setRecentActivity([]);
      setIsCatalogIncomplete(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setIsCatalogIncomplete(false);
    try {
      const res = await fetchStudentStudyMaterials(user.id);
      setSubjects(res.subjects);
      setTopics(res.topics);
      setNotes(res.notes);
      setBookmarkedIds(new Set(res.bookmarkedNoteIds));
      setRecentActivity(res.recentActivity);
      setIsCatalogIncomplete(Boolean(res.isCatalogIncomplete));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Notes Library right now.');
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadStudyMaterials();
  }, [loadStudyMaterials]);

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

  const subjectFilterOptions = useMemo(() => {
    const names = new Set<string>(LIBRARY_SUBJECTS);
    for (const s of subjects) {
      if (s.name) names.add(mapSubjectIdToDisplayName(s.subjectId) || s.name);
    }
    for (const n of notes) {
      const display = n.subject || mapSubjectIdToDisplayName(n.subjectId);
      if (display) names.add(display);
    }
    return Array.from(names);
  }, [notes, subjects]);

  const topicOptions = useMemo(
    () =>
      buildLibraryTopicFilterOptions({
        topics,
        notes,
        subjectFilter: selectedSubject,
      }),
    [notes, selectedSubject, topics],
  );

  useEffect(() => {
    if (!topicId && selectedTopic && !topicOptions.some((opt) => opt.value === selectedTopic)) {
      setSelectedTopic('');
    }
  }, [selectedTopic, topicId, topicOptions]);

  const activeTopic =
    (selectedTopic ? topicMap.get(selectedTopic) : null) ||
    (topicId ? topicMap.get(topicId) : null) ||
    null;

  const { filteredNotes, featuredNotes, latestNotes } = useMemo(() => {
    const baseNotes =
      topicId && selectedTopic === topicId ? notes.filter((n) => n.topicId === topicId) : notes;
    return filterAndSortLibraryNotes({
      notes: baseNotes,
      searchQuery,
      subjectFilter: selectedSubject,
      topicFilter: selectedTopic,
      priorityFilter,
      bookmarkedOnly,
      bookmarkedIds,
      subjectNameLookup,
      topicNameLookup,
    });
  }, [
    bookmarkedIds,
    bookmarkedOnly,
    notes,
    priorityFilter,
    searchQuery,
    selectedSubject,
    selectedTopic,
    subjectNameLookup,
    topicId,
    topicNameLookup,
  ]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedSubject ||
      selectedTopic ||
      priorityFilter ||
      bookmarkedOnly ||
      topicId,
  );

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedSubject('');
    setSelectedTopic('');
    setPriorityFilter('');
    setBookmarkedOnly(false);
    if (subjectId || topicId) {
      navigate('/notes/library');
    }
  };

  const recentNotes = useMemo(() => {
    const noteMap = new Map(notes.map((n) => [n.noteId, n]));
    return recentActivity
      .map((act) => noteMap.get(act.noteId))
      .filter((n): n is PublicNoteItem => Boolean(n))
      .slice(0, 3);
  }, [notes, recentActivity]);

  const handleRecordNoteOpen = (noteId: string) => {
    if (user) {
      void recordStudentNoteView(user.id, noteId).then((nextActivity) => {
        setRecentActivity(nextActivity);
      });
    }
  };

  const handleToggleBookmark = async (noteId: string) => {
    if (!user) return;
    const currently = bookmarkedIds.has(noteId);
    const next = new Set(bookmarkedIds);
    if (currently) next.delete(noteId);
    else next.add(noteId);
    setBookmarkedIds(next);

    try {
      await toggleStudentNoteBookmark(user.id, noteId, currently);
    } catch {
      setBookmarkedIds(new Set(bookmarkedIds));
    }
  };

  const libraryTitle = siteSettings.notesLibraryTitle || DEFAULT_NOTES_LIBRARY_TITLE;
  const librarySubtitle = siteSettings.notesLibrarySubtitle || DEFAULT_NOTES_LIBRARY_SUBTITLE;
  const libraryCoverSrc = resolveLibraryHeroCoverSrc(siteSettings.notesLibraryCoverUrl);
  const featuredCount = notes.filter((n) => isFeaturedNotePriority(n.priority)).length;

  const renderNoteCard = (note: PublicNoteItem, variant: 'featured' | 'standard' = 'standard') => {
    const sName =
      note.subject ||
      subjectMap.get(note.subjectId)?.name ||
      mapSubjectIdToDisplayName(note.subjectId) ||
      'Subject';
    const tName = note.chapter || topicMap.get(note.topicId)?.name || '';
    const isBm = bookmarkedIds.has(note.noteId);
    const featured = isFeaturedNotePriority(note.priority);
    const highPriority = isHighPriorityNote(note.priority);
    const coverSrc = resolveNoteCoverSrc(note.coverImageUrl, sName);

    return (
      <article
        key={`${variant}-${note.noteId}`}
        className={`group bg-white dark:bg-[#18191E] rounded-2xl border overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all ${
          featured
            ? 'border-[#C9A45C] dark:border-[#F5B51F]/60 ring-1 ring-[#F5B51F]/25'
            : 'border-[#EAE2D3] dark:border-[#2E3036] hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50'
        }`}
      >
        <div>
          {/* Card Cover Image */}
          <div className="relative aspect-16/10 bg-[#FAF6EE] dark:bg-[#202228] overflow-hidden border-b border-[#F0EAE0] dark:border-[#2E3036]">
            <img
              src={coverSrc}
              alt={note.title}
              width={900}
              height={672}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                e.currentTarget.src = getDefaultSubjectCover(sName);
              }}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2 bg-gradient-to-b from-black/45 via-black/15 to-transparent">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-lg bg-[#087443] text-white text-[11px] font-bold shadow-xs">
                  {sName}
                </span>
                {featured ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5B51F] text-[#252525] text-[11px] font-bold shadow-xs">
                    <Sparkles className="w-3 h-3" />
                    <span>Featured</span>
                  </span>
                ) : highPriority ? (
                  <span className="px-2.5 py-1 rounded-lg bg-[#7B1E2B] text-white text-[11px] font-bold shadow-xs">
                    High Priority
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => void handleToggleBookmark(note.noteId)}
                aria-label={isBm ? 'Remove bookmark' : 'Bookmark note'}
                aria-pressed={isBm}
                className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 shadow-xs ${
                  isBm
                    ? 'bg-[#F5B51F] text-[#252525] border-[#F5B51F]'
                    : 'bg-white/95 dark:bg-[#18191E]/95 text-[#252525]/80 dark:text-[#F4EFE6]/90 border-white/60 dark:border-[#343740] hover:bg-white dark:hover:bg-[#202228]'
                }`}
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Card Content */}
          <div className="p-4 sm:p-5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              {tName && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] text-[#252525]/85 dark:text-[#E7E1D7]">
                  {tName}
                </span>
              )}
              {!featured && !highPriority && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF6EE] dark:bg-[#202228] text-[#252525]/70 dark:text-[#B8B2A6]">
                  {getDisplayPriorityLabel(note.priority)}
                </span>
              )}
              {note.fileSize > 0 && (
                <span className="text-[#252525]/55 dark:text-[#B8B2A6] font-mono tabular-nums">
                  {formatFileSize(note.fileSize)}
                </span>
              )}
            </div>

            <h3 className="font-display font-bold text-base sm:text-lg text-[#252525] dark:text-[#F4EFE6] leading-snug line-clamp-2">
              {note.title}
            </h3>

            {note.description && (
              <p className="text-xs sm:text-sm text-[#252525]/75 dark:text-[#B8B2A6] line-clamp-2 leading-relaxed">
                {note.description}
              </p>
            )}
          </div>
        </div>

        {/* Card Action Footer */}
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2">
          <div className="pt-3 border-t border-[#F0EAE0] dark:border-[#2E3036]">
            {note.driveUrl ? (
              <a
                href={note.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleRecordNoteOpen(note.noteId)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open PDF</span>
              </a>
            ) : (
              <span className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] text-[#252525]/55 dark:text-[#8E897E] text-xs sm:text-sm font-semibold">
                PDF Link Unavailable
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  // =========================================================================
  // PART 2 — INITIAL STUDENT ENTRY VIEW (/notes): ONLY ONE MAIN SHOWCASE CARD
  // =========================================================================
  if (viewMode === 'entry') {
    return (
      <StudentShell>
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7B1E2B] dark:text-[#F08A98]">
                <Link to="/dashboard" className="hover:underline">
                  Dashboard
                </Link>
                <span>/</span>
                <span className="text-[#087443] dark:text-[#5FD09A]">Study Notes</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                Study Notes
              </h1>
              <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                Browse curated chapter-wise PDF notes inside the official SAU Tayari Notes Library.
              </p>
            </div>

            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </Link>
          </section>

          {error && (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadStudyMaterials()}
                className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* SINGLE MAIN MODULE CARD: SAU Tayari Notes Library */}
          <section aria-label="SAU Tayari Notes Library Showcase">
            <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Showcase Cover Image */}
              <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[320px] bg-[#FAF6EE] dark:bg-[#202228] overflow-hidden">
                <img
                  src={libraryCoverSrc}
                  alt={libraryTitle}
                  width={1280}
                  height={714}
                  decoding="async"
                  fetchPriority="high"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_NOTES_LIBRARY_COVER;
                  }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-black/15" />
                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7B1E2B] text-white text-xs font-bold shadow-sm">
                    <BookOpen className="w-3.5 h-3.5 text-[#F5B51F]" />
                    <span>Official PDF Library</span>
                  </span>
                </div>
              </div>

              {/* Showcase Details & Single Explore CTA */}
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-gradient-to-b from-white to-[#FFF8EF]/55 dark:from-[#18191E] dark:to-[#1F2127]">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0] text-xs font-bold tabular-nums">
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {loading
                          ? 'Loading library...'
                          : `${notes.length} Published ${notes.length === 1 ? 'Note' : 'Notes'}`}
                      </span>
                    </span>
                    {!loading && featuredCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#8C5B00] dark:text-[#F8CC58] text-xs font-bold tabular-nums">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{featuredCount} Featured</span>
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6] leading-tight">
                    {libraryTitle}
                  </h2>

                  <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                    {librarySubtitle}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {LIBRARY_SUBJECTS.map((subj) => (
                      <span
                        key={subj}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] text-xs font-semibold text-[#252525]/80 dark:text-[#E7E1D7]"
                      >
                        {subj}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    to="/notes/library"
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#7B1E2B] hover:bg-[#5A2127] text-white text-sm sm:text-base font-bold shadow-sm transition-colors"
                  >
                    <span>Explore Library</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </StudentShell>
    );
  }

  // =========================================================================
  // PART 3 — FULL PREMIUM NOTES LIBRARY PAGE (/notes/library)
  // =========================================================================
  const showFeaturedSection =
    featuredNotes.length > 0 &&
    priorityFilter !== 'high_priority' &&
    priorityFilter !== 'normal';

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Library Header, Breadcrumbs & Search/Filter Controls */}
        <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#7B1E2B] dark:text-[#F08A98]">
                <Link to="/dashboard" className="hover:underline">
                  Dashboard
                </Link>
                <span>/</span>
                <Link to="/notes" className="hover:underline">
                  Study Notes
                </Link>
                <span>/</span>
                <span className="text-[#087443] dark:text-[#5FD09A]">Notes Library</span>
                {selectedSubject && (
                  <>
                    <span>/</span>
                    <span className="text-[#252525] dark:text-[#F4EFE6]">{selectedSubject}</span>
                  </>
                )}
                {activeTopic && (
                  <>
                    <span>/</span>
                    <span className="text-[#252525] dark:text-[#F4EFE6]">{activeTopic.name}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                {libraryTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                Browse high-yield PDF study notes by subject and priority.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0] text-xs font-bold tabular-nums">
                <Layers className="w-3.5 h-3.5" />
                <span>{filteredNotes.length} Available</span>
              </span>
              <button
                type="button"
                onClick={() => navigate('/notes')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Study Notes</span>
              </button>
            </div>
          </div>

          {/* Search & Bookmarked Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-9 relative">
              <Search className="w-4 h-4 text-[#252525]/50 dark:text-[#B8B2A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search study notes by title, subject, chapter, or keyword..."
                className="w-full rounded-xl border border-[#EAE2D3] dark:border-[#343740] pl-10 pr-3.5 py-2.5 text-sm bg-[#FFF8EF]/50 dark:bg-[#121316] text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E]"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                onClick={() => setBookmarkedOnly((b) => !b)}
                aria-pressed={bookmarkedOnly}
                className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  bookmarkedOnly
                    ? 'bg-[#F5B51F] text-[#252525] border-[#F5B51F]'
                    : 'bg-white dark:bg-[#202228] text-[#252525] dark:text-[#F4EFE6] border-[#EAE2D3] dark:border-[#2E3036] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33]'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>Bookmarked ({bookmarkedIds.size})</span>
              </button>
            </div>
          </div>

          {/* Subject Filter Buttons */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#252525]/55 dark:text-[#B8B2A6] mr-1">
                Subjects:
              </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubject('');
                    setSelectedTopic('');
                    if (subjectId || topicId) navigate('/notes/library');
                  }}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    !selectedSubject
                      ? 'bg-[#7B1E2B] text-white border-[#7B1E2B]'
                      : 'bg-white dark:bg-[#202228] text-[#252525] dark:text-[#E7E1D7] border-[#EAE2D3] dark:border-[#2E3036] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33]'
                  }`}
                >
                  All Subjects
                </button>
                {subjectFilterOptions.map((subjName) => {
                  const active =
                    selectedSubject &&
                    mapSubjectNameToSubjectId(selectedSubject) === mapSubjectNameToSubjectId(subjName);
                  return (
                    <button
                      key={subjName}
                      type="button"
                      onClick={() => {
                        setSelectedSubject(active ? '' : subjName);
                        setSelectedTopic('');
                        if (topicId) navigate('/notes/library');
                      }}
                      className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#087443] text-white border-[#087443]'
                          : 'bg-white dark:bg-[#202228] text-[#252525] dark:text-[#E7E1D7] border-[#EAE2D3] dark:border-[#2E3036] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33]'
                      }`}
                    >
                      {subjName}
                    </button>
                  );
                })}
              </div>

              {/* Priority, Topic/Chapter & Clear Filters Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#252525]/55 dark:text-[#B8B2A6] mr-1">
                    Priority:
                  </span>
                  {[
                    { key: '', label: 'All' },
                    { key: 'featured', label: 'Featured' },
                    { key: 'high_priority', label: 'High Priority' },
                    { key: 'normal', label: 'Normal' },
                  ].map((p) => {
                    const active = priorityFilter === p.key;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setPriorityFilter(p.key)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#294B2D] text-white border-[#294B2D]'
                            : 'bg-[#FAF6EE]/60 dark:bg-[#202228] text-[#252525] dark:text-[#E7E1D7] border-[#EAE2D3] dark:border-[#2E3036] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="notes-topic-filter"
                    className="text-[11px] font-bold uppercase tracking-wider text-[#252525]/55 dark:text-[#B8B2A6]"
                  >
                    Topic / Chapter:
                  </label>
                  <select
                    id="notes-topic-filter"
                    value={selectedTopic}
                    onChange={(e) => {
                      const nextTopic = e.target.value;
                      setSelectedTopic(nextTopic);
                      if (topicId && nextTopic !== topicId) {
                        navigate('/notes/library');
                      }
                    }}
                    className="rounded-xl border border-[#EAE2D3] dark:border-[#343740] bg-[#FFF8EF]/60 dark:bg-[#121316] px-3 py-1.5 text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] max-w-[230px]"
                  >
                    <option value="">All Topics / Chapters</option>
                    {topicOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="px-3 py-1.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#202228] text-xs font-semibold text-[#7B1E2B] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#282B33] cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadStudyMaterials()}
              className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {isCatalogIncomplete && !loading && !error && (
          <div role="status" className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            Showing the first {notes.length} published notes via the REST fallback cap (500-note limit). Reconnect or refresh to view the full catalog if more notes exist.
          </div>
        )}

        {loading ? (
          <div
            aria-busy="true"
            aria-label="Loading notes library"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse"
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036]"
              />
            ))}
          </div>
        ) : error && notes.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-red-200 dark:border-red-800/60 p-8 text-center space-y-3">
            <AlertCircle className="w-9 h-9 text-red-600 dark:text-red-400 mx-auto" />
            <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
              Could not load the Notes Library.
            </p>
            <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => void loadStudyMaterials()}
              className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-semibold hover:bg-[#5A2127] cursor-pointer"
            >
              Retry Loading Notes
            </button>
          </div>
        ) : (
          <>
            {/* Recently Viewed Compact Bar */}
            {!searchQuery.trim() && !selectedSubject && !selectedTopic && !priorityFilter && !bookmarkedOnly && recentNotes.length > 0 && (
              <section aria-label="Recently Viewed Notes" className="space-y-2.5">
                <h2 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#7B1E2B] dark:text-[#F08A98]" />
                  <span>Continue Reading</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {recentNotes.map((note) => (
                    <div
                      key={`recent-${note.noteId}`}
                      className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-3.5 flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-xs sm:text-sm text-[#252525] dark:text-[#F4EFE6] truncate">
                          {note.title}
                        </p>
                        <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                          {note.subject || mapSubjectIdToDisplayName(note.subjectId)}
                          {note.chapter ? ` · ${note.chapter}` : ''}
                        </p>
                      </div>
                      {note.driveUrl && (
                        <a
                          href={note.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleRecordNoteOpen(note.noteId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#7B1E2B] text-white text-xs font-semibold shrink-0 hover:bg-[#5A2127]"
                        >
                          <span>Open PDF</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Featured Notes Section */}
            {showFeaturedSection && (
              <section aria-label="Featured Notes" className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#F5B51F]" />
                    <span>Featured Notes</span>
                  </h2>
                  <span className="text-xs font-semibold text-[#8C5B00] dark:text-[#F8CC58] bg-[#FDF1D6] dark:bg-[#F5B51F]/20 px-2.5 py-1 rounded-lg tabular-nums">
                    {featuredNotes.length} Highlighted
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredNotes.map((note) => renderNoteCard(note, 'featured'))}
                </div>
              </section>
            )}

            {/* Latest / Filtered Library Notes Section */}
            <section aria-label="Latest Notes" className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  {hasActiveFilters
                    ? `Matching Notes (${filteredNotes.length})`
                    : `Latest Notes (${latestNotes.length})`}
                </h2>
              </div>

              {filteredNotes.length === 0 ? (
                <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-10 text-center space-y-2.5">
                  <FileText className="w-9 h-9 text-[#7B1E2B]/50 dark:text-[#F08A98]/60 mx-auto" />
                  <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                    {notes.length === 0
                      ? 'Study notes are being prepared for the library.'
                      : 'No published PDF notes match your current search or filters.'}
                  </p>
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                    {notes.length === 0
                      ? 'Published study notes will appear here as soon as they are available.'
                      : 'Try clearing your search bar or selecting All Subjects.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(hasActiveFilters ? filteredNotes : latestNotes).map((note) =>
                    renderNoteCard(note, 'standard'),
                  )}
                </div>
              )}

              {filteredNotes.some((n) => Boolean(n.priority || n.evidenceNotes)) && (
                <p className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6] pt-1">{PAST_PAPER_DISCLAIMER}</p>
              )}
            </section>
          </>
        )}
      </div>
    </StudentShell>
  );
}
