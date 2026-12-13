import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Megaphone,
  Send,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { prefetchRoute } from '../lib/routePrefetch';
import {
  buildLoginRedirectUrl,
  persistPendingAuthRedirect,
} from '../shared/authRedirect';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
  sortAnnouncementsNewestFirst,
} from '../shared/announcements';
import { CampusImage } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';

const WHAT_YOU_GET_ITEMS = [
  {
    title: 'Free Mock Tests',
    description:
      'Practice timed mock tests designed to match the Sindh Agriculture University entry test pattern and subject balance.',
    icon: ClipboardCheck,
    badgeClass: 'bg-[#7B1E2B]/10 dark:bg-[#7B1E2B]/30 text-[#7B1E2B] dark:text-[#F5A3AE]',
    targetTo: '/mock-tests',
    isPublic: false,
  },
  {
    title: 'Past & Expected Papers',
    description:
      'Explore year-wise previous papers and curated expected entry test papers organized by category to focus on high-yield topics.',
    icon: BookOpen,
    badgeClass: 'bg-[#087443]/10 dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0]',
    targetTo: '/past-papers',
    isPublic: false,
  },
  {
    title: 'Performance Tracking',
    description:
      'Monitor your completed attempts, average percentage, best score, and total marks directly from your dashboard.',
    icon: TrendingUp,
    badgeClass: 'bg-[#F5B51F]/25 dark:bg-[#F5B51F]/20 text-[#7A5100] dark:text-[#F5B51F]',
    targetTo: '/dashboard',
    isPublic: false,
  },
  {
    title: 'Detailed Test Results',
    description:
      'Receive instant evaluation with accurate +1 correct, 0 incorrect (no negative marking), and 0 skipped marking plus downloadable PDF reports.',
    icon: BarChart3,
    badgeClass: 'bg-[#7B1E2B]/10 dark:bg-[#7B1E2B]/30 text-[#7B1E2B] dark:text-[#F5A3AE]',
    targetTo: '/my-results',
    isPublic: false,
  },
  {
    title: 'Answer Review',
    description:
      'Inspect every question after test submission to compare your selected option against the correct answer and explanation.',
    icon: CheckCircle2,
    badgeClass: 'bg-[#087443]/10 dark:bg-[#087443]/25 text-[#087443] dark:text-[#7CE4B0]',
    targetTo: '/my-results',
    isPublic: false,
  },
  {
    title: 'Admission Announcements',
    description:
      'Stay updated with verified Sindh Agriculture University admission notices, entry test dates, and official portal links.',
    icon: Megaphone,
    badgeClass: 'bg-[#F5B51F]/25 dark:bg-[#F5B51F]/20 text-[#7A5100] dark:text-[#F5B51F]',
    targetTo: '/announcements',
    isPublic: true,
  },
];

const WHY_CHOOSE_BENEFITS = [
  {
    title: 'Focused SAU entry test preparation',
    detail:
      'Purpose-built study experience tailored specifically for Sindh Agriculture University, Tandojam candidates.',
  },
  {
    title: 'Practice with timed mock tests',
    detail:
      'Simulate real examination pacing with countdown timers, instant question palette navigation, and saved progress.',
  },
  {
    title: 'Previous paper preparation',
    detail:
      'Attempt previous entry test papers sorted cleanly by year and subject to strengthen core concepts.',
  },
  {
    title: 'Actionable performance review',
    detail:
      'Understand your strengths and mistakes immediately through right, wrong, and skipped question breakdowns.',
  },
  {
    title: 'Easy access to preparation resources',
    detail:
      'Everything from mock sets to official university admission portals is accessible in one organized place.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create Your Free Account',
    description:
      'Register in under a minute using your name and email address with a free student account.',
    icon: UserPlus,
    accentClass: 'bg-[#7B1E2B] text-white',
  },
  {
    step: '02',
    title: 'Choose a Mock Test, Past Paper, or Expected Paper',
    description:
      'Enter your student dashboard to select any published mock test, past paper, or expected practice paper.',
    icon: BookOpenCheck,
    accentClass: 'bg-[#087443] text-white',
  },
  {
    step: '03',
    title: 'Practice and Submit Your Test',
    description:
      'Answer multiple-choice questions at your own pace within the test timer and submit cleanly for scoring.',
    icon: Send,
    accentClass: 'bg-[#F5B51F] text-[#252525]',
  },
  {
    step: '04',
    title: 'Review Your Performance',
    description:
      'Inspect your +1 / 0 score breakdown with no negative marking, review every explanation, and download your result PDF scorecard.',
    icon: Award,
    accentClass: 'bg-[#7B1E2B] text-white',
  },
];

export function LandingPage() {
  const { announcements, siteSettings } = useApp();
  const location = useLocation();

  const latestAnnouncement = useMemo(
    () => sortAnnouncementsNewestFirst(announcements)[0] || null,
    [announcements],
  );
  const isLatestCustom = latestAnnouncement ? isCustomAnnouncement(latestAnnouncement) : false;

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  return (
    <PublicLayout showFooter>
      {/* SECTION B: HERO BANNER WITH CURVED MAROON OVERLAY & SAU CAMPUS PHOTOGRAPH */}
      <section className="bg-[#FFF8EF] dark:bg-[#111214] pt-5 sm:pt-8 pb-10 sm:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl overflow-hidden bg-[#7B1E2B] text-white shadow-xl">
            {/* Single Responsive Campus Photograph Container (Top on mobile/tablet, Right split on desktop) */}
            <div className="relative h-52 sm:h-64 lg:h-auto lg:static overflow-hidden">
              <div className="relative w-full h-full lg:absolute lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[58%]">
                <CampusImage
                  alt="Sindh Agriculture University, Tandojam Main Campus"
                  fetchPriority="high"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#7B1E2B]/80 via-transparent to-transparent"
                />
              </div>

              <div
                aria-hidden="true"
                className="lg:hidden absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#7B1E2B] via-[#7B1E2B]/60 to-transparent"
              />
              <div
                aria-hidden="true"
                className="lg:hidden absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-[#087443] via-[#F5B51F] to-[#087443]"
              />

              <svg
                aria-hidden="true"
                viewBox="0 0 1200 560"
                preserveAspectRatio="none"
                className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none"
              >
                <defs>
                  <linearGradient id="landingMaroonSweep" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#7B1E2B" />
                    <stop offset="70%" stopColor="#651621" />
                    <stop offset="100%" stopColor="#4E1019" />
                  </linearGradient>
                </defs>
                {/* Agriculture Green outer ribbon */}
                <path
                  d="M 0 0 L 668 0 C 742 190, 775 370, 845 560 L 0 560 Z"
                  fill="#087443"
                />
                {/* Golden Yellow accent ribbon */}
                <path
                  d="M 0 0 L 648 0 C 722 190, 756 370, 824 560 L 0 560 Z"
                  fill="#F5B51F"
                />
                {/* Deep Maroon primary sweep */}
                <path
                  d="M 0 0 L 632 0 C 706 190, 740 370, 806 560 L 0 560 Z"
                  fill="url(#landingMaroonSweep)"
                />
              </svg>
            </div>

            {/* Foreground Hero Copy & Actions */}
            <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-16 lg:min-h-[480px] flex items-center">
              <div className="w-full lg:max-w-[54%] space-y-5">
                <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#F5B51F]">
                  Sindh Agriculture University, Tandojam · Independent Student Prep
                </p>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.12] tracking-tight text-white text-balance">
                  Your Journey to SAU Starts Here!
                </h1>

                <p className="text-base sm:text-lg font-semibold text-[#F5B51F]">
                  Prepare Smart. Practice Better. Achieve More.
                </p>

                <p className="text-sm sm:text-base text-[#FFF8EF]/92 leading-relaxed max-w-xl">
                  SAU Tayari helps aspiring students prepare for the Sindh Agriculture University
                  entry test with free mock tests, previous entry test papers, instant score
                  breakdowns, and verified admission updates.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3.5">
                  <Link
                    to={buildLoginRedirectUrl('/dashboard')}
                    state={{ from: '/dashboard' }}
                    onMouseEnter={() => prefetchRoute('/login')}
                    onFocus={() => prefetchRoute('/login')}
                    onClick={() => persistPendingAuthRedirect('/dashboard')}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-[#F5B51F] hover:bg-[#E0A314] text-[#252525] font-bold text-sm sm:text-base shadow-md transition-colors whitespace-nowrap"
                  >
                    <span>Start Free</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    to={buildLoginRedirectUrl('/dashboard')}
                    state={{ from: '/dashboard' }}
                    onMouseEnter={() => prefetchRoute('/login')}
                    onFocus={() => prefetchRoute('/login')}
                    onClick={() => persistPendingAuthRedirect('/dashboard')}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/35 font-semibold text-sm sm:text-base transition-colors whitespace-nowrap"
                  >
                    <span>Explore Features</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C: WHAT YOU GET — ABSOLUTELY FREE! */}
      <section id="what-you-get" className="bg-[#FFF8EF] dark:bg-[#111214] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#087443] dark:text-[#5FD09A]">
              Everything You Need in One Place
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#7B1E2B] dark:text-[#F5A3AE] text-balance">
              What You Get — Absolutely Free!
            </h2>
            <p className="text-sm sm:text-base text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
              Practical preparation resources designed to help Sindh Agriculture University entry
              test candidates practice consistently and evaluate every attempt.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {WHAT_YOU_GET_ITEMS.map((item) => {
              const Icon = item.icon;
              const linkTo = item.isPublic
                ? item.targetTo
                : buildLoginRedirectUrl(item.targetTo);
              return (
                <Link
                  key={item.title}
                  to={linkTo}
                  state={item.isPublic ? undefined : { from: item.targetTo }}
                  onMouseEnter={() => prefetchRoute(item.isPublic ? item.targetTo : '/login')}
                  onFocus={() => prefetchRoute(item.isPublic ? item.targetTo : '/login')}
                  onClick={() => {
                    if (!item.isPublic) {
                      persistPendingAuthRedirect(item.targetTo);
                    }
                  }}
                  className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EDE3D4] dark:border-[#2E3036] p-6 sm:p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4 focus-visible:outline-2 focus-visible:outline-[#7B1E2B] dark:focus-visible:outline-[#F5B51F]"
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION D: WHY CHOOSE SAU TAYARI? */}
      <section
        id="features"
        className="bg-[#087443] dark:bg-[#064E2D] text-white py-16 sm:py-20 relative overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#F5B51F]">
                Why Choose SAU Tayari?
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight text-balance">
                Focused Preparation for Sindh Agriculture University Aspirants
              </h2>
              <p className="text-sm sm:text-base text-[#FFF8EF]/90 leading-relaxed">
                Avoid scattered notes and guesswork. Practice on a dedicated student portal built
                around realistic entry test timing, official no-negative-marking scoring rules, and answer explanations.
              </p>
            </div>

            <ul className="space-y-4">
              {WHY_CHOOSE_BENEFITS.map((benefit) => (
                <li key={benefit.title} className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#F5B51F] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm sm:text-base text-white">
                      {benefit.title}
                    </p>
                    <p className="text-xs sm:text-sm text-[#FFF8EF]/82 leading-relaxed mt-0.5">
                      {benefit.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#F4EFE6] rounded-3xl p-5 sm:p-7 shadow-xl space-y-5 border border-transparent dark:border-[#2E3036]">
              <div className="rounded-2xl overflow-hidden h-52 sm:h-60 border border-[#EDE3D4] dark:border-[#2E3036]">
                <CampusImage
                  alt="Sindh Agriculture University Tandojam Campus Grounds"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-[#7B1E2B] dark:text-[#F5B51F] uppercase tracking-wider">
                    Latest Announcement
                  </span>
                  {latestAnnouncement && (
                    <span className="text-[#087443] dark:text-[#5FD09A] tabular-nums">
                      {!isLatestCustom && latestAnnouncement.session
                        ? latestAnnouncement.session
                        : formatAnnouncementDateTime(latestAnnouncement)}
                    </span>
                  )}
                </div>

                {latestAnnouncement ? (
                  isLatestCustom ? (
                    <p className="text-sm text-[#252525]/85 dark:text-[#E7E1D7] whitespace-pre-line line-clamp-4 leading-relaxed">
                      {getAnnouncementDisplayBody(latestAnnouncement)}
                    </p>
                  ) : (
                    <>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                        {latestAnnouncement.title}
                      </h3>
                      <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] line-clamp-2 leading-relaxed">
                        {latestAnnouncement.shortDescription}
                      </p>
                      {(latestAnnouncement.applicationDeadline || latestAnnouncement.entryTestDate) && (
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-[#252525]/80 dark:text-[#E7E1D7] tabular-nums">
                          {latestAnnouncement.applicationDeadline && (
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-[#7B1E2B] dark:text-[#F08A98]" />
                              Last Date: <strong>{latestAnnouncement.applicationDeadline}</strong>
                            </span>
                          )}
                          {latestAnnouncement.entryTestDate && (
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-[#087443] dark:text-[#5FD09A]" />
                              Entry Test: <strong>{latestAnnouncement.entryTestDate}</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )
                ) : (
                  <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
                    Access verified Sindh Agriculture University announcements and official
                    admission links anytime.
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to="/announcements"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#611520] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>View Announcements</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href={siteSettings.officialLinks.admissionPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#EDE3D4] dark:border-[#343740] hover:bg-[#FFF8EF] dark:hover:bg-[#202228] text-[#087443] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Official SAU Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION E: HOW IT WORKS */}
      <section
        id="how-it-works"
        className="bg-white dark:bg-[#141519] py-16 sm:py-20 border-b border-[#EDE3D4] dark:border-[#2E3036]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#7B1E2B] dark:text-[#F5B51F]">
              4-Step Preparation Flow
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#252525] dark:text-[#F4EFE6] text-balance">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-[#252525]/75 dark:text-[#B8B2A6]">
              Start practicing in minutes with a simple, student-friendly preparation process.
            </p>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Desktop connecting step line */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-0.5 bg-[#EDE3D4] dark:bg-[#2E3036]"
            />

            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="relative bg-[#FFF8EF] dark:bg-[#18191E] rounded-2xl border border-[#EDE3D4] dark:border-[#2E3036] p-6 shadow-xs flex flex-col items-start gap-4"
                >
                  <div className="w-full flex items-center justify-between">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-xs relative z-10 ${item.accentClass}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-lg font-bold text-[#7B1E2B]/55 dark:text-[#F5B51F]/65 tabular-nums">
                      {item.step}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ABOUT US & INDEPENDENT PLATFORM CLARITY */}
      <section id="about-us" className="bg-[#FFF8EF] dark:bg-[#111214] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EDE3D4] dark:border-[#2E3036] p-6 sm:p-10 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#087443] dark:text-[#5FD09A]">
                About Us
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#7B1E2B] dark:text-[#F5A3AE]">
                Dedicated to Empowering SAU Entry Test Students
              </h2>
              <p className="text-sm sm:text-base text-[#252525]/80 dark:text-[#E7E1D7]/90 leading-relaxed">
                SAU Tayari is an independent student preparation platform created to help candidates prepare confidently for the Sindh Agriculture University (SAU), Tandojam Pre-Admission Entry Test with timed mock tests, previous papers, expected papers, study notes, and instant +1 / 0 result breakdowns (no negative marking).
              </p>
              <p className="text-xs sm:text-sm text-[#252525]/65 dark:text-[#B8B2A6] leading-relaxed pt-1">
                {siteSettings.footerDisclaimer} For official applications, fee challans, and admit
                slips, always visit the official university portals.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <a
                href={siteSettings.officialLinks.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#FFF8EF] dark:bg-[#202228] border border-[#EDE3D4] dark:border-[#2E3036] hover:border-[#087443] dark:hover:border-[#5FD09A] transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                    Official SAU Website
                  </p>
                  <p className="text-xs text-[#087443] dark:text-[#5FD09A] font-medium">
                    www.sau.edu.pk
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#087443] dark:text-[#5FD09A] shrink-0" />
              </a>

              <a
                href={siteSettings.officialLinks.admissionPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#FFF8EF] dark:bg-[#202228] border border-[#EDE3D4] dark:border-[#2E3036] hover:border-[#7B1E2B] dark:hover:border-[#F08A98] transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                    Official SAU Admission Portal
                  </p>
                  <p className="text-xs text-[#7B1E2B] dark:text-[#F08A98] font-medium">
                    admission.sau.edu.pk
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#7B1E2B] dark:text-[#F08A98] shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION F: FINAL CALL-TO-ACTION MAROON BANNER */}
      <section className="bg-[#FFF8EF] dark:bg-[#111214] pb-16 sm:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl overflow-hidden bg-[#7B1E2B] text-white px-6 py-10 sm:px-12 sm:py-14 shadow-xl text-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 320"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-90"
            >
              <path d="M 940 0 C 1020 110, 1080 215, 1200 280 L 1200 0 Z" fill="#087443" />
              <path
                d="M 920 0 C 1004 114, 1068 220, 1200 292"
                stroke="#F5B51F"
                strokeWidth="7"
                fill="none"
              />
              <path d="M 0 320 C 110 250, 210 185, 290 320 Z" fill="#087443" opacity="0.45" />
            </svg>

            <div className="relative z-10 max-w-2xl mx-auto space-y-5">
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight text-balance">
                Your SAU Preparation Starts Today!
              </h2>
              <p className="text-sm sm:text-base text-[#FFF8EF]/92 leading-relaxed">
                Start preparing with SAU Tayari and take your next step towards your admission
                journey.
              </p>
              <div className="pt-1">
                <Link
                  to={buildLoginRedirectUrl('/dashboard')}
                  state={{ from: '/dashboard' }}
                  onMouseEnter={() => prefetchRoute('/login')}
                  onFocus={() => prefetchRoute('/login')}
                  onClick={() => persistPendingAuthRedirect('/dashboard')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3.5 rounded-xl bg-[#F5B51F] hover:bg-[#E0A314] text-[#252525] font-bold text-sm sm:text-base shadow-md transition-colors whitespace-nowrap"
                >
                  <span>Start Free</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
