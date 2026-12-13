import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Megaphone,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
  sortAnnouncementsNewestFirst,
} from '../shared/announcements';
import type { AnnouncementCategory } from '../shared/types';
import { CampusImage } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';

const CATEGORIES: Array<'All' | AnnouncementCategory> = [
  'All',
  'Undergraduate Admissions',
  'Postgraduate Admissions',
  'Diploma Admissions',
  'Entry Test Schedule',
  'Application Deadline',
  'Merit List',
  'Important Notice',
  'Other',
];

export function AnnouncementsPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const {
    announcements,
    siteSettings,
    user,
    unreadAnnouncementsCount,
    isAnnouncementRead,
    markAnnouncementRead,
    markAllAnnouncementsRead,
  } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'All' | AnnouncementCategory>('All');

  const orderedAnnouncements = useMemo(
    () => sortAnnouncementsNewestFirst(announcements),
    [announcements],
  );

  const selectedAnnouncement = useMemo(
    () => (id ? orderedAnnouncements.find((a) => a.id === id) || null : null),
    [orderedAnnouncements, id],
  );

  // Automatically mark a specific announcement as read when opened by a signed-in student
  useEffect(() => {
    if (!user || !selectedAnnouncement) return;
    if (!isAnnouncementRead(selectedAnnouncement)) {
      void markAnnouncementRead(selectedAnnouncement.id);
    }
  }, [user, selectedAnnouncement, isAnnouncementRead, markAnnouncementRead]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return orderedAnnouncements;
    return orderedAnnouncements.filter((a) => a.category === selectedCategory);
  }, [orderedAnnouncements, selectedCategory]);

  // Dedicated Announcement Details Inner Screen (/announcements/:id)
  if (id) {
    const isCustom = selectedAnnouncement ? isCustomAnnouncement(selectedAnnouncement) : false;
    const dateTimeLabel = selectedAnnouncement
      ? formatAnnouncementDateTime(selectedAnnouncement)
      : '';
    const displayBody = selectedAnnouncement
      ? getAnnouncementDisplayBody(selectedAnnouncement)
      : '';

    return (
      <PublicLayout showFooter={!user}>
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/announcements')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#7B1E2B] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Announcements</span>
            </button>
          </div>

          {!selectedAnnouncement ? (
            <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 sm:p-10 text-center space-y-4">
              <Megaphone className="w-10 h-10 text-[#7B1E2B] dark:text-[#F08A98] mx-auto" />
              <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                Announcement Not Found
              </h1>
              <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                This notice may have expired or been archived by administrators.
              </p>
              <Link
                to="/announcements"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-sm font-semibold hover:bg-[#5E1520] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>View All Announcements</span>
              </Link>
            </div>
          ) : isCustom ? (
            <article className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#7B1E2B] via-[#5E1520] to-[#087443] p-6 sm:p-8 text-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs font-semibold">
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedAnnouncement.isImportant && (
                      <span className="px-2.5 py-1 rounded-full bg-[#C81E2B] text-white">
                        Important
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-white/15 text-[#F5B51F]">
                      Notice
                    </span>
                  </div>
                  {user && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white">
                      <Check className="w-3.5 h-3.5 text-[#7CE4B0]" />
                      <span>Read</span>
                    </span>
                  )}
                </div>
                {dateTimeLabel && (
                  <p className="text-xs sm:text-sm text-white/90 tabular-nums">
                    Published {dateTimeLabel}
                  </p>
                )}
              </div>

              <div className="p-5 sm:p-8 space-y-5">
                <div className="text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] leading-relaxed whitespace-pre-line break-words">
                  {displayBody}
                </div>
              </div>
            </article>
          ) : (
            <article className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#7B1E2B] via-[#5E1520] to-[#087443] p-6 sm:p-8 text-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs font-semibold">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {selectedAnnouncement.isImportant && (
                      <span className="px-2.5 py-1 rounded-full bg-[#C81E2B] text-white">
                        Important
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-white/15 text-[#F5B51F]">
                      {selectedAnnouncement.category}
                    </span>
                    {selectedAnnouncement.session && (
                      <span className="text-white/90">{selectedAnnouncement.session}</span>
                    )}
                  </div>
                  {user && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white">
                      <Check className="w-3.5 h-3.5 text-[#7CE4B0]" />
                      <span>Read</span>
                    </span>
                  )}
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                  {selectedAnnouncement.title}
                </h1>

                {dateTimeLabel && (
                  <p className="text-xs sm:text-sm text-white/85 tabular-nums">
                    Published {dateTimeLabel}
                  </p>
                )}
              </div>

              <div className="p-5 sm:p-8 space-y-6">
                <div className="rounded-2xl overflow-hidden border border-[#EAE2D3] dark:border-[#2E3036] h-44 sm:h-56">
                  <CampusImage
                    alt={selectedAnnouncement.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {(selectedAnnouncement.applicationDeadline || selectedAnnouncement.entryTestDate) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedAnnouncement.applicationDeadline && (
                      <div className="rounded-2xl bg-[#FFF8EF] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-[#7B1E2B] dark:text-[#F08A98] shrink-0" />
                        <div>
                          <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                            Application Deadline
                          </p>
                          <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                            {selectedAnnouncement.applicationDeadline}
                          </p>
                        </div>
                      </div>
                    )}
                    {selectedAnnouncement.entryTestDate && (
                      <div className="rounded-2xl bg-[#E5F1E9]/60 dark:bg-[#087443]/20 border border-[#087443]/25 dark:border-[#5FD09A]/30 p-4 flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-[#087443] dark:text-[#5FD09A] shrink-0" />
                        <div>
                          <p className="text-xs text-[#087443]/80 dark:text-[#7CE4B0]">
                            Entry Test Date
                          </p>
                          <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                            {selectedAnnouncement.entryTestDate}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3 text-sm sm:text-base text-[#252525]/85 dark:text-[#E7E1D7]/90 leading-relaxed">
                  <p className="font-medium text-[#252525] dark:text-[#F4EFE6]">
                    {selectedAnnouncement.shortDescription}
                  </p>
                  {selectedAnnouncement.fullDetails &&
                    selectedAnnouncement.fullDetails !== selectedAnnouncement.shortDescription && (
                      <div className="whitespace-pre-line break-words pt-2 border-t border-[#F0EAE0] dark:border-[#2E3036]">
                        {selectedAnnouncement.fullDetails}
                      </div>
                    )}
                </div>

                {selectedAnnouncement.instructions && (
                  <div className="rounded-2xl bg-[#FFF8EF] dark:bg-[#202228] border border-[#C9A45C]/50 dark:border-[#C9A45C]/40 p-4 sm:p-5 space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#087443] dark:text-[#5FD09A]">
                      Important Instructions
                    </p>
                    <p className="text-sm text-[#252525]/85 dark:text-[#E7E1D7]/90 leading-relaxed">
                      {selectedAnnouncement.instructions}
                    </p>
                  </div>
                )}

                {(selectedAnnouncement.officialSourceLink ||
                  selectedAnnouncement.attachmentUrl ||
                  selectedAnnouncement.applyOnlineLink) && (
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0EAE0] dark:border-[#2E3036]">
                    {selectedAnnouncement.officialSourceLink && (
                      <a
                        href={selectedAnnouncement.officialSourceLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#087443]/30 dark:border-[#5FD09A]/35 text-sm font-semibold text-[#087443] dark:text-[#5FD09A] hover:bg-[#E5F1E9]/50 dark:hover:bg-[#087443]/20 transition-colors"
                      >
                        <span>View Official Notice</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}

                    {selectedAnnouncement.attachmentUrl && (
                      <a
                        href={selectedAnnouncement.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-medium text-[#252525] dark:text-[#E7E1D7] hover:bg-[#FFF8EF] dark:hover:bg-[#202228] transition-colors"
                      >
                        <FileText className="w-4 h-4 text-[#7B1E2B] dark:text-[#F08A98]" />
                        <span>Official Document</span>
                      </a>
                    )}

                    {selectedAnnouncement.applyOnlineLink && (
                      <a
                        href={selectedAnnouncement.applyOnlineLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-sm font-semibold hover:bg-[#5E1520] sm:ml-auto transition-colors"
                      >
                        <span>Apply Online</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout showFooter={!user}>
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EAE2D3] dark:border-[#2E3036] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087443] dark:text-[#5FD09A]">
              Verified Updates & Notices
            </p>
            <h1 className="font-display text-3xl font-bold text-[#252525] dark:text-[#F4EFE6] mt-1">
              Announcements
            </h1>
            <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
              SAU Tayari student broadcasts and Sindh Agriculture University admission notices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {user && unreadAnnouncementsCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAnnouncementsRead()}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#087443]/35 dark:border-[#5FD09A]/35 bg-white dark:bg-[#18191E] text-[#087443] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold hover:bg-[#E5F1E9]/50 dark:hover:bg-[#087443]/20 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark All Read ({unreadAnnouncementsCount})</span>
              </button>
            )}
            <a
              href={siteSettings.officialLinks.admissionPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-sm font-semibold hover:bg-[#5E1520] transition-colors shrink-0"
            >
              <span>Apply Online (SAU Portal)</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Category filter bar */}
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#7B1E2B] text-white'
                  : 'bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-[#252525]/80 dark:text-[#E7E1D7] hover:bg-[#FFF8EF] dark:hover:bg-[#202228]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-8 text-center space-y-4">
            <Megaphone className="w-10 h-10 text-[#7B1E2B] dark:text-[#F08A98] mx-auto" />
            <p className="text-base font-medium text-[#252525] dark:text-[#F4EFE6]">
              No announcements found in this category right now.
            </p>
            <a
              href={siteSettings.officialLinks.admissionPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#087443] text-white text-sm font-semibold hover:bg-[#065A34] transition-colors"
            >
              <span>Visit Official Admission Portal</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const custom = isCustomAnnouncement(item);
              const dateTimeLabel = formatAnnouncementDateTime(item);
              const displayBody = getAnnouncementDisplayBody(item);
              const isRead = user ? isAnnouncementRead(item) : true;

              return (
                <article
                  key={item.id}
                  className={`bg-white dark:bg-[#18191E] rounded-2xl border p-5 sm:p-6 shadow-xs space-y-4 transition-colors ${
                    user && !isRead
                      ? 'border-[#7B1E2B]/55 dark:border-[#F5B51F]/55'
                      : 'border-[#EAE2D3] dark:border-[#2E3036] hover:border-[#C9A45C] dark:hover:border-[#C9A45C]/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                        {user && !isRead && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7B1E2B] text-white font-semibold">
                            Unread
                          </span>
                        )}
                        <span className="font-semibold text-[#087443] dark:text-[#5FD09A]">
                          {custom ? 'Announcement' : item.category}
                        </span>
                        {dateTimeLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">Published {dateTimeLabel}</span>
                          </>
                        )}
                        {!custom && item.session && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.session}</span>
                          </>
                        )}
                      </div>

                      {!custom && (
                        <Link
                          to={`/announcements/${item.id}`}
                          className="block font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6] hover:text-[#7B1E2B] dark:hover:text-[#F5B51F] transition-colors"
                        >
                          {item.title}
                        </Link>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                      {item.isImportant && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#C81E2B] text-white text-xs font-semibold">
                          Important
                        </span>
                      )}
                      {user && (
                        <button
                          type="button"
                          disabled={isRead}
                          onClick={() => void markAnnouncementRead(item.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                            isRead
                              ? 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0] cursor-default'
                              : 'border border-[#087443]/35 dark:border-[#5FD09A]/40 text-[#087443] dark:text-[#5FD09A] hover:bg-[#E5F1E9]/60 dark:hover:bg-[#087443]/20 cursor-pointer'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRead ? 'Read' : 'Mark as Read'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {custom ? (
                    <div className="text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] leading-relaxed whitespace-pre-line break-words">
                      {displayBody}
                    </div>
                  ) : (
                    <p className="text-sm text-[#252525]/85 dark:text-[#E7E1D7]/90 leading-relaxed whitespace-pre-line break-words">
                      {item.shortDescription}
                    </p>
                  )}

                  {(item.applicationDeadline || item.entryTestDate) && (
                    <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm bg-[#FFF8EF] dark:bg-[#202228] rounded-xl px-4 py-3 text-[#252525] dark:text-[#F4EFE6]">
                      {item.applicationDeadline && (
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-4 h-4 text-[#7B1E2B] dark:text-[#F08A98]" />
                          <strong>Last Date to Apply:</strong> {item.applicationDeadline}
                        </span>
                      )}
                      {item.entryTestDate && (
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-4 h-4 text-[#087443] dark:text-[#5FD09A]" />
                          <strong>Entry Test Date:</strong> {item.entryTestDate}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to={`/announcements/${item.id}`}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-sm font-semibold hover:bg-[#5E1520] transition-colors"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>

                    {item.officialSourceLink && (
                      <a
                        href={item.officialSourceLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl border border-[#087443]/30 dark:border-[#5FD09A]/35 text-sm font-semibold text-[#087443] dark:text-[#5FD09A] hover:bg-[#FFF8EF] dark:hover:bg-[#202228] transition-colors"
                      >
                        <span>View Official Notice</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {item.applyOnlineLink && (
                      <a
                        href={item.applyOnlineLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-[#7B1E2B] dark:text-[#F08A98] text-sm font-semibold hover:bg-[#FFF8EF] dark:hover:bg-[#202228] sm:ml-auto transition-colors"
                      >
                        <span>Apply Online</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
