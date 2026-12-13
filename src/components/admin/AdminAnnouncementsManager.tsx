import React, { useMemo, useState } from 'react';
import { Archive, Check, Edit3, ExternalLink, Megaphone, Pin, Plus, Trash2, X } from 'lucide-react';
import {
  createAdminAnnouncement,
  createCustomAdminAnnouncement,
  deleteAdminAnnouncement,
  updateAdminAnnouncement,
  updateCustomAdminAnnouncement,
} from '../../lib/firestoreService';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
  MAX_CUSTOM_ANNOUNCEMENT_LENGTH,
  sortAnnouncementsNewestFirst,
} from '../../shared/announcements';
import type { AnnouncementCategory, AnnouncementRecord } from '../../shared/types';

interface AdminAnnouncementsManagerProps {
  announcements: AnnouncementRecord[];
  onRefresh: () => Promise<void>;
}

const CATEGORIES: AnnouncementCategory[] = [
  'Undergraduate Admissions',
  'Postgraduate Admissions',
  'Diploma Admissions',
  'Entry Test Schedule',
  'Application Deadline',
  'Merit List',
  'Important Notice',
  'Other',
];

export function AdminAnnouncementsManager({
  announcements,
  onRefresh,
}: AdminAnnouncementsManagerProps) {
  // Simple Custom Announcement box state (strictly one textarea + one button)
  const [customMessage, setCustomMessage] = useState('');
  const [publishingCustom, setPublishingCustom] = useState(false);

  // Secondary structured official notice modal/panel state
  const [showOfficialForm, setShowOfficialForm] = useState(false);
  const [editingOfficial, setEditingOfficial] = useState<AnnouncementRecord | null>(null);
  const [title, setTitle] = useState('');
  const [session, setSession] = useState('Academic Session 2027');
  const [category, setCategory] = useState<AnnouncementCategory>('Undergraduate Admissions');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDetails, setFullDetails] = useState('');
  const [publicationDate, setPublicationDate] = useState(new Date().toISOString().slice(0, 10));
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [entryTestDate, setEntryTestDate] = useState('');
  const [officialSourceLink, setOfficialSourceLink] = useState('https://admission.sau.edu.pk/');
  const [applyOnlineLink, setApplyOnlineLink] = useState('https://admission.sau.edu.pk/');
  const [isImportant, setIsImportant] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [savingOfficial, setSavingOfficial] = useState(false);

  // Custom announcement single-textarea edit modal state
  const [editingCustom, setEditingCustom] = useState<AnnouncementRecord | null>(null);
  const [editingCustomText, setEditingCustomText] = useState('');
  const [savingCustomEdit, setSavingCustomEdit] = useState(false);

  // Explicit delete confirmation state
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<AnnouncementRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const sortedAnnouncements = useMemo(
    () => sortAnnouncementsNewestFirst(announcements),
    [announcements],
  );

  const handlePublishCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    if (!customMessage.trim()) {
      setError('Please write or paste an announcement message before publishing.');
      return;
    }
    setPublishingCustom(true);
    try {
      await createCustomAdminAnnouncement(customMessage);
      setCustomMessage('');
      setFeedback('Announcement published! All students can now view it in Announcements and notifications.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setPublishingCustom(false);
    }
  };

  const openCreateOfficial = () => {
    setEditingOfficial(null);
    setTitle('');
    setSession('Academic Session 2027');
    setCategory('Undergraduate Admissions');
    setShortDescription('');
    setFullDetails('');
    setPublicationDate(new Date().toISOString().slice(0, 10));
    setApplicationDeadline('');
    setEntryTestDate('');
    setOfficialSourceLink('https://admission.sau.edu.pk/');
    setApplyOnlineLink('https://admission.sau.edu.pk/');
    setIsImportant(true);
    setIsPublished(true);
    setShowOfficialForm(true);
    setError('');
  };

  const openEdit = (item: AnnouncementRecord) => {
    setError('');
    setFeedback('');
    if (isCustomAnnouncement(item)) {
      setEditingCustom(item);
      setEditingCustomText(getAnnouncementDisplayBody(item));
      return;
    }
    setEditingOfficial(item);
    setTitle(item.title);
    setSession(item.session);
    setCategory(item.category);
    setShortDescription(item.shortDescription);
    setFullDetails(item.fullDetails);
    setPublicationDate(item.publicationDate);
    setApplicationDeadline(item.applicationDeadline);
    setEntryTestDate(item.entryTestDate);
    setOfficialSourceLink(item.officialSourceLink);
    setApplyOnlineLink(item.applyOnlineLink);
    setIsImportant(item.isImportant);
    setIsPublished(item.isPublished);
    setShowOfficialForm(true);
  };

  const handleSaveOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOfficial(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        title,
        session,
        category,
        shortDescription,
        fullDetails: fullDetails || shortDescription,
        publicationDate,
        applicationDeadline,
        entryTestDate,
        officialSourceLink,
        applyOnlineLink,
        isImportant,
        isPublished,
      };
      if (editingOfficial) {
        await updateAdminAnnouncement(editingOfficial.id, payload);
        setFeedback('Official announcement updated.');
      } else {
        await createAdminAnnouncement(payload);
        setFeedback('Official announcement created.');
      }
      setShowOfficialForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setSavingOfficial(false);
    }
  };

  const handleSaveCustomEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustom) return;
    setError('');
    setFeedback('');
    if (!editingCustomText.trim()) {
      setError('Announcement message cannot be empty.');
      return;
    }
    setSavingCustomEdit(true);
    try {
      await updateCustomAdminAnnouncement(editingCustom.id, editingCustomText);
      setEditingCustom(null);
      setEditingCustomText('');
      setFeedback('Announcement updated.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update announcement.');
    } finally {
      setSavingCustomEdit(false);
    }
  };

  const toggleField = async (
    item: AnnouncementRecord,
    patch: Partial<Pick<AnnouncementRecord, 'isImportant' | 'isPublished' | 'isArchived'>>,
  ) => {
    setError('');
    try {
      await updateAdminAnnouncement(item.id, patch);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update announcement.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeleting(true);
    setError('');
    setFeedback('');
    try {
      await deleteAdminAnnouncement(confirmDeleteItem.id);
      setConfirmDeleteItem(null);
      setFeedback('Announcement deleted.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete announcement.');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:outline-none focus:ring-2 focus:ring-[#38633D]/40 dark:focus:ring-[#5FD09A]/40';

  return (
    <div className="space-y-6">
      {/* PRIMARY CUSTOM ANNOUNCEMENT COMPOSER: STRICTLY ONE TEXTAREA + ONE PUBLISH BUTTON */}
      <section
        aria-labelledby="custom-announcement-heading"
        className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#7B1E2B]/10 dark:bg-[#7B1E2B]/30 text-[#7B1E2B] dark:text-[#F5A3AE] flex items-center justify-center shrink-0">
            <Megaphone className="w-4.5 h-4.5" />
          </span>
          <h2
            id="custom-announcement-heading"
            className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]"
          >
            Create Custom Announcement
          </h2>
        </div>

        <form onSubmit={handlePublishCustom} className="space-y-3.5">
          <textarea
            aria-label="Custom Announcement Message"
            rows={6}
            maxLength={MAX_CUSTOM_ANNOUNCEMENT_LENGTH}
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Write or paste your announcement here..."
            className="w-full px-4 py-3.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/50 dark:placeholder:text-[#8E897E] leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#7B1E2B]/40 dark:focus:ring-[#F5B51F]/40"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={publishingCustom}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#5E1520] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {publishingCustom ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {/* HISTORY HEADER & SECONDARY STRUCTURED OFFICIAL NOTICE BUTTON */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
            Published & Saved Announcements ({sortedAnnouncements.length})
          </h3>
          <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
            Newest announcements appear at the top for students and trigger unread bell notifications.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateOfficial}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#38633D]/40 dark:border-[#5FD09A]/40 bg-white dark:bg-[#18191E] text-[#38633D] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold hover:bg-[#E5F1E9]/60 dark:hover:bg-[#087443]/20 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Official Admission Notice</span>
        </button>
      </div>

      {/* STRUCTURED OFFICIAL NOTICE FORM (SECONDARY) */}
      {showOfficialForm && (
        <form
          onSubmit={handleSaveOfficial}
          className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#C9A45C] dark:border-[#C9A45C]/60 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
              {editingOfficial ? 'Edit Official Notice' : 'New Official Admission Notice'}
            </h4>
            <button
              type="button"
              onClick={() => setShowOfficialForm(false)}
              aria-label="Close official notice form"
              className="p-1.5 rounded-lg text-[#252525]/60 dark:text-[#B8B2A6] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ann-title" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Notice Title
              </label>
              <input
                id="ann-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-category" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Category
              </label>
              <select
                id="ann-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ann-session" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Admission Session
              </label>
              <input
                id="ann-session"
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-pubdate" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Publication Date
              </label>
              <input
                id="ann-pubdate"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-deadline" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Application Deadline
              </label>
              <input
                id="ann-deadline"
                type="date"
                value={applicationDeadline}
                onChange={(e) => setApplicationDeadline(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-testdate" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Entry Test Date
              </label>
              <input
                id="ann-testdate"
                type="date"
                value={entryTestDate}
                onChange={(e) => setEntryTestDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-source" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Verified Official Source Link
              </label>
              <input
                id="ann-source"
                type="url"
                required
                value={officialSourceLink}
                onChange={(e) => setOfficialSourceLink(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ann-apply" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
                Official Apply Online Link
              </label>
              <input
                id="ann-apply"
                type="url"
                value={applyOnlineLink}
                onChange={(e) => setApplyOnlineLink(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ann-short" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
              Short Description
            </label>
            <textarea
              id="ann-short"
              required
              rows={2}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="ann-full" className="block text-xs font-semibold mb-1 text-[#252525] dark:text-[#E7E1D7]">
              Full Details
            </label>
            <textarea
              id="ann-full"
              rows={3}
              value={fullDetails}
              onChange={(e) => setFullDetails(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#252525] dark:text-[#E7E1D7]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
                className="accent-[#7B1E2B]"
              />
              <span>Pin as Important Announcement</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="accent-[#38633D]"
              />
              <span>Publish Immediately</span>
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowOfficialForm(false)}
              className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingOfficial}
              className="px-5 py-2 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer disabled:opacity-60"
            >
              {savingOfficial ? 'Saving...' : 'Save Official Notice'}
            </button>
          </div>
        </form>
      )}

      {/* HISTORY LIST */}
      <div className="space-y-3">
        {sortedAnnouncements.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-dashed border-[#D8D0C2] dark:border-[#343740] p-8 text-center space-y-2">
            <p className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
              No Announcements Yet
            </p>
            <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6] max-w-md mx-auto">
              Use the Create Custom Announcement box above to publish updates for all students.
            </p>
          </div>
        ) : (
          sortedAnnouncements.map((item) => {
            const custom = isCustomAnnouncement(item);
            const displayBody = getAnnouncementDisplayBody(item);
            const dateTimeLabel = formatAnnouncementDateTime(item);

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        item.isPublished && !item.isArchived
                          ? 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0]'
                          : 'bg-[#F7F1E7] dark:bg-[#202228] text-[#252525]/75 dark:text-[#B8B2A6]'
                      }`}
                    >
                      {item.isArchived ? 'Archived' : item.isPublished ? 'Published' : 'Unpublished'}
                    </span>

                    <span className="font-semibold text-[#38633D] dark:text-[#5FD09A]">
                      {custom ? 'Custom Announcement' : item.category}
                    </span>

                    {dateTimeLabel && (
                      <>
                        <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                          ·
                        </span>
                        <span className="tabular-nums text-[#252525]/70 dark:text-[#B8B2A6]">
                          {dateTimeLabel}
                        </span>
                      </>
                    )}

                    {item.isImportant && (
                      <>
                        <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                          ·
                        </span>
                        <span className="font-semibold text-[#702B32] dark:text-[#F5A3AE]">
                          Pinned Important
                        </span>
                      </>
                    )}
                  </div>

                  {custom ? (
                    <p className="text-sm text-[#252525] dark:text-[#F4EFE6] whitespace-pre-line break-words leading-relaxed">
                      {displayBody}
                    </p>
                  ) : (
                    <>
                      <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#252525]/75 dark:text-[#B8B2A6] whitespace-pre-line break-words">
                        {item.shortDescription}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleField(item, { isImportant: !item.isImportant })}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      item.isImportant
                        ? 'bg-[#F7F1E7] dark:bg-[#7B1E2B]/30 border-[#C9A45C] dark:border-[#C9A45C]/60 text-[#702B32] dark:text-[#F5A3AE]'
                        : 'border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{item.isImportant ? 'Pinned' : 'Pin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleField(item, { isPublished: !item.isPublished })}
                    className="px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer transition-colors"
                  >
                    {item.isPublished ? 'Unpublish' : 'Publish'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleField(item, { isArchived: !item.isArchived })}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer transition-colors"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{item.isArchived ? 'Restore' : 'Archive'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {item.officialSourceLink && (
                    <a
                      href={item.officialSourceLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-[#38633D] dark:text-[#5FD09A] hover:bg-[#FAF9F6] dark:hover:bg-[#202228]"
                      aria-label="Open official source"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteItem(item)}
                    aria-label={`Delete ${item.title || 'announcement'}`}
                    className="p-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* SINGLE-TEXTAREA EDIT MODAL FOR CUSTOM ANNOUNCEMENTS */}
      {editingCustom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-custom-ann-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveCustomEdit}
            className="w-full max-w-xl bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h4
                id="edit-custom-ann-title"
                className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
              >
                Edit Announcement
              </h4>
              <button
                type="button"
                onClick={() => setEditingCustom(null)}
                aria-label="Cancel editing"
                className="p-1.5 rounded-lg text-[#252525]/60 dark:text-[#B8B2A6] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              aria-label="Edit announcement message"
              rows={6}
              maxLength={MAX_CUSTOM_ANNOUNCEMENT_LENGTH}
              value={editingCustomText}
              onChange={(e) => setEditingCustomText(e.target.value)}
              placeholder="Write or paste your announcement here..."
              className="w-full px-4 py-3 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#7B1E2B]/40 dark:focus:ring-[#F5B51F]/40"
            />

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingCustom(null)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCustomEdit}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#7B1E2B] hover:bg-[#5E1520] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{savingCustomEdit ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EXPLICIT IN-APP DELETE CONFIRMATION MODAL */}
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-ann-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-2xl p-6 space-y-4">
            <h4
              id="delete-ann-title"
              className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]"
            >
              Delete Announcement?
            </h4>
            <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
              This will permanently remove the announcement for all students.
            </p>
            <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#121316] border border-[#E7E0D4] dark:border-[#2E3036] p-3 text-xs text-[#252525]/80 dark:text-[#E7E1D7]/85 line-clamp-3 whitespace-pre-line">
              {getAnnouncementDisplayBody(confirmDeleteItem)}
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 rounded-xl border border-[#E7E0D4] dark:border-[#343740] text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FAF9F6] dark:hover:bg-[#202228] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
