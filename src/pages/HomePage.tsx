import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Calendar,
  FileText,
  Megaphone,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
  sortAnnouncementsNewestFirst,
} from '../shared/announcements';
import { CampusImage } from '../components/CampusImage';
import { CurvedHeroBanner } from '../components/CurvedHeroBanner';
import { OfficialSauSection } from '../components/OfficialSauSection';
import { PublicLayout } from '../components/PublicLayout';
import { WhatsAppInviteCard } from '../components/WhatsAppInviteCard';

const HERO_SLIDES = [
  {
    titleLeading: 'Welcome to',
    titleHighlight: 'SAU Tayari!',
    subtitle: 'Your SAU Entry Test Preparation Starts Here.',
    ctaLabel: 'Start Preparation',
    ctaTo: '/mock-tests',
  },
  {
    titleLeading: 'Practice',
    titleHighlight: 'Past Papers',
    subtitle: 'Attempt previous years’ SAU entry test papers with +1 / 0 scoring (no negative marking).',
    ctaLabel: 'Explore Past Papers',
    ctaTo: '/past-papers',
  },
  {
    titleLeading: 'Track',
    titleHighlight: 'Admissions 2027',
    subtitle: 'Stay updated with verified Sindh Agriculture University dates & portals.',
    ctaLabel: 'View Notices',
    ctaTo: '/announcements',
  },
];

export function HomePage() {
  const { isAdmin, announcements } = useApp();
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlide = HERO_SLIDES[slideIndex] || HERO_SLIDES[0];
  const latestImportant = useMemo(
    () => sortAnnouncementsNewestFirst(announcements)[0] || null,
    [announcements],
  );
  const isLatestCustom = latestImportant ? isCustomAnnouncement(latestImportant) : false;

  const quickActions = [
    {
      title: 'Start Mock Test',
      to: '/mock-tests',
      icon: Play,
      circleClass: 'bg-[#7B1E2B] text-white',
    },
    {
      title: 'View Past Papers',
      to: '/past-papers',
      icon: BookOpen,
      circleClass: 'bg-[#087443] text-white',
    },
    {
      title: 'Expected Papers',
      to: '/expected-papers',
      icon: Sparkles,
      circleClass: 'bg-[#F5B51F] text-[#252525]',
    },
    {
      title: 'Study Notes (PDF)',
      to: '/notes',
      icon: FileText,
      circleClass: 'bg-[#7B1E2B] text-white',
    },
    {
      title: 'Check Results',
      to: '/my-results',
      icon: Trophy,
      circleClass: 'bg-[#F5B51F] text-[#252525]',
    },
    {
      title: 'Aggregate Calculator',
      to: '/aggregate-calculator',
      icon: Calculator,
      circleClass: 'bg-[#087443] text-white',
    },
  ];

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 space-y-5 sm:space-y-7">
        {/* Curved Maroon / Gold / Green Campus Hero */}
        <CurvedHeroBanner
          titleLeading={activeSlide.titleLeading}
          titleHighlight={activeSlide.titleHighlight}
          subtitle={activeSlide.subtitle}
          ctaLabel={activeSlide.ctaLabel}
          ctaTo={activeSlide.ctaTo}
          showCampusImage
          showLocationBadge
          fetchPriority="high"
          footerDots={{
            total: HERO_SLIDES.length,
            active: slideIndex,
            onSelect: setSlideIndex,
          }}
        />

        {/* WhatsApp Friend Invitation Card */}
        <WhatsAppInviteCard />

        {isAdmin && (
          <section
            aria-label="Administrator Access"
            className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#1F5E3B]/30 dark:border-[#5FD09A]/30 shadow-xs px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Administrator Access Active
                </p>
                <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] truncate">
                  Manage mock tests, past papers, expected papers, MCQs, students, and announcements.
                </p>
              </div>
            </div>
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F5E3B] text-white text-xs sm:text-sm font-semibold hover:bg-[#16472C] transition-colors shrink-0"
            >
              <span>Admin Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        )}

        {/* Quick Actions Panel */}
        <section
          aria-labelledby="quick-actions-heading"
          className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-xs overflow-hidden"
        >
          <div className="bg-[#7B1E2B] px-4 py-2.5 flex items-center justify-between text-white">
            <h2 id="quick-actions-heading" className="flex items-center gap-2 font-display font-bold text-base">
              <Zap className="w-4 h-4 text-[#F5B51F]" />
              <span>Quick Actions</span>
            </h2>
            <Link
              to="/mock-tests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFF8EF] hover:text-[#F5B51F] transition-colors"
            >
              <span>Explore More</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5 bg-[#FFF8EF] dark:bg-[#141519]">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.title}
                  to={action.to}
                  className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-2.5 sm:p-4 flex flex-col items-center text-center gap-2 hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/60 hover:shadow-xs transition-all min-h-[100px] justify-center"
                >
                  <div
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shadow-xs ${action.circleClass}`}
                  >
                    <Icon className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-[11.5px] sm:text-sm font-bold text-[#252525] dark:text-[#F4EFE6] leading-tight">
                    {action.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Latest Announcement Section */}
        <section
          aria-labelledby="latest-announcement-heading"
          className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-xs overflow-hidden"
        >
          <div className="bg-[#7B1E2B] px-4 py-2.5 flex items-center justify-between text-white">
            <h2
              id="latest-announcement-heading"
              className="flex items-center gap-2 font-display font-bold text-base"
            >
              <Megaphone className="w-4 h-4 text-[#F5B51F]" />
              <span>Latest Announcement</span>
            </h2>
            <Link
              to="/announcements"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFF8EF] hover:text-[#F5B51F] transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {latestImportant ? (
            <Link
              to={`/announcements/${latestImportant.id}`}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FFF8EF]/80 dark:hover:bg-[#202228] transition-colors"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {latestImportant.isImportant && (
                    <span className="text-[#C81E2B] dark:text-[#F5A3AE]">Important</span>
                  )}
                  <span className="text-[#087443] dark:text-[#5FD09A]">
                    {isLatestCustom ? 'Announcement' : latestImportant.session || latestImportant.category}
                  </span>
                  {formatAnnouncementDateTime(latestImportant) && (
                    <>
                      <span aria-hidden="true" className="text-[#252525]/35 dark:text-[#8E897E]">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums font-normal">
                        <Calendar className="w-3.5 h-3.5 text-[#087443] dark:text-[#5FD09A]" />
                        {formatAnnouncementDateTime(latestImportant)}
                      </span>
                    </>
                  )}
                </div>

                {isLatestCustom ? (
                  <p className="text-sm sm:text-base text-[#252525] dark:text-[#F4EFE6] whitespace-pre-line line-clamp-4 leading-relaxed">
                    {getAnnouncementDisplayBody(latestImportant)}
                  </p>
                ) : (
                  <>
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                      {latestImportant.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#252525]/75 dark:text-[#B8B2A6] line-clamp-2">
                      {latestImportant.shortDescription}
                    </p>
                    {latestImportant.entryTestDate && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#252525]/65 dark:text-[#B8B2A6] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#7B1E2B] dark:text-[#F08A98]" />
                          Entry Test: {latestImportant.entryTestDate}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {!isLatestCustom && (
                <div className="w-full sm:w-36 h-24 rounded-xl overflow-hidden border border-[#EAE2D3] dark:border-[#2E3036] shrink-0">
                  <CampusImage
                    alt="Sindh Agriculture University Announcement"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </Link>
          ) : (
            <div className="p-5 flex items-center justify-between gap-4">
              <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
                Check official SAU admissions notices and upcoming entry test updates.
              </p>
              <Link
                to="/announcements"
                className="px-4 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-semibold shrink-0"
              >
                Open Notices
              </Link>
            </div>
          )}
        </section>

        {/* Official SAU Links */}
        <OfficialSauSection />
      </div>
    </PublicLayout>
  );
}
