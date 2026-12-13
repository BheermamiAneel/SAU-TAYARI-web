import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  ClipboardCheck,
  Compass,
  FileText,
  GraduationCap,
  Quote,
  UserCheck,
} from 'lucide-react';
import aboutHeroIllustration from '../assets/images/about_academic_hero_1796027984329.webp';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import {
  ABOUT_HERO_COPY,
  ABOUT_MISSION_COPY,
  ABOUT_OFFERINGS,
  ABOUT_OFFERINGS_HEADING,
  ABOUT_STORY_COPY,
  ABOUT_VISION_COPY,
  FOUNDER_PROFILE,
  FOUNDER_SECTION_HEADING,
  FOUNDER_SECTION_KICKER,
} from '../shared/aboutData';
import { isActiveAuthenticatedStudent } from '../shared/authSync';

const OFFERING_ICONS: Record<string, typeof BookOpen> = {
  'study-notes': FileText,
  'mock-tests': ClipboardCheck,
  'past-papers': BookOpen,
  'sau-mentor': Bot,
  'performance-tracking': BarChart3,
  'preparation-guidance': Compass,
};

export function AboutPage() {
  const { user } = useApp();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [founderImgFailed, setFounderImgFailed] = useState(false);

  // Enforce private noindex SEO metadata whenever the student-only About route is mounted
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'About SAU Tayari — Student Portal';

    const existingRobots = document.querySelector('meta[name="robots"]');
    const previousRobotsContent = existingRobots?.getAttribute('content') ?? null;
    const robotsMeta = existingRobots || document.createElement('meta');
    if (!existingRobots) {
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow');

    return () => {
      document.title = previousTitle;
      if (existingRobots && previousRobotsContent !== null) {
        existingRobots.setAttribute('content', previousRobotsContent);
      } else if (!existingRobots && robotsMeta.parentNode) {
        robotsMeta.parentNode.removeChild(robotsMeta);
      }
    };
  }, []);

  if (!isActiveAuthenticatedStudent(user)) {
    return null;
  }

  const lastStoryParagraphIndex = ABOUT_STORY_COPY.paragraphs.length - 1;

  return (
    <AppShell showFooter>
      <div className="bg-[#FFF9F5] dark:bg-[#111214] text-[#252525] dark:text-[#F4EFE6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-12 space-y-10 sm:space-y-14">
          {/* Top Return Action */}
          <div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:border-[#7A212C] dark:hover:border-[#F2C14E] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Dashboard</span>
            </Link>
          </div>

          {/* SECTION 1: About SAU Tayari Hero */}
          <section
            aria-labelledby="about-hero-heading"
            className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-xs overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-5">
                <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#7A212C] dark:text-[#F2C14E]">
                  {ABOUT_HERO_COPY.kicker}
                </p>

                <h1
                  id="about-hero-heading"
                  className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.14] tracking-tight text-[#6D1A24] dark:text-[#F4EFE6] text-balance"
                >
                  {ABOUT_HERO_COPY.heading}
                </h1>

                <p className="text-sm sm:text-base text-[#252525]/85 dark:text-[#D9D3C7] leading-relaxed max-w-xl">
                  {ABOUT_HERO_COPY.description}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    to="/mock-tests"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6D1A24] hover:bg-[#7A212C] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Explore Mock Tests</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                  <Link
                    to="/notes"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFF9F5] dark:bg-[#22242B] border border-[#EAE2D3] dark:border-[#343740] hover:border-[#7A212C] dark:hover:border-[#F2C14E] text-[#6D1A24] dark:text-[#F2C14E] text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Open Study Notes</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#FFF9F5] dark:bg-[#141519] border-t lg:border-t-0 lg:border-l border-[#EAE2D3] dark:border-[#2E3036] flex items-center justify-center p-4 sm:p-6">
                {heroImgFailed ? (
                  <div className="w-full min-h-[260px] rounded-2xl bg-gradient-to-br from-[#6D1A24] to-[#7A212C] text-white p-8 flex flex-col items-center justify-center text-center space-y-3">
                    <GraduationCap className="w-12 h-12 text-[#F2C14E]" />
                    <p className="font-display text-xl font-bold">SAU Tayari Learning Portal</p>
                    <p className="text-xs text-[#FFF9F5]/90 max-w-xs">
                      Study notes, timed mock tests, and past papers in one structured workspace.
                    </p>
                  </div>
                ) : (
                  <img
                    src={aboutHeroIllustration}
                    alt={ABOUT_HERO_COPY.imageAlt}
                    width={960}
                    height={717}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full max-h-[380px] object-cover rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036]"
                  />
                )}
              </div>
            </div>
          </section>

          {/* SECTION 2: My Story */}
          <section
            aria-labelledby="about-story-heading"
            className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 sm:p-10 lg:p-12 shadow-xs"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
              <div className="lg:col-span-4 space-y-3">
                <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#7A212C] dark:text-[#F2C14E]">
                  {ABOUT_STORY_COPY.kicker}
                </p>
                <h2
                  id="about-story-heading"
                  className="font-display text-2xl sm:text-3xl font-bold text-[#6D1A24] dark:text-[#F4EFE6] leading-tight text-balance"
                >
                  {ABOUT_STORY_COPY.heading}
                </h2>
                <div
                  aria-hidden="true"
                  className="w-14 h-1 rounded-full bg-[#F2C14E]"
                />
              </div>

              <div className="lg:col-span-8 space-y-4 text-sm sm:text-base text-[#252525]/88 dark:text-[#E2DDD2] leading-[1.75] max-w-prose">
                {ABOUT_STORY_COPY.paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className={
                      index === 0
                        ? 'font-display text-lg sm:text-xl font-semibold text-[#6D1A24] dark:text-[#F2C14E]'
                        : index === lastStoryParagraphIndex
                          ? 'pt-2 border-t border-[#EAE2D3] dark:border-[#2E3036] font-display text-base sm:text-lg font-semibold text-[#7A212C] dark:text-[#F2C14E]'
                          : ''
                    }
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 3: What SAU Tayari Offers */}
          <section aria-labelledby="about-offers-heading" className="space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#7A212C] dark:text-[#F2C14E]">
                What SAU Tayari Offers
              </p>
              <h2
                id="about-offers-heading"
                className="font-display text-2xl sm:text-3xl font-bold text-[#6D1A24] dark:text-[#F4EFE6] text-balance"
              >
                {ABOUT_OFFERINGS_HEADING}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {ABOUT_OFFERINGS.map((item) => {
                const Icon = OFFERING_ICONS[item.id] || BookOpen;
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="group bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] hover:border-[#7A212C] dark:hover:border-[#F2C14E] p-6 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#FFF9F5] dark:bg-[#22242B] border border-[#EAE2D3] dark:border-[#2E3036] text-[#6D1A24] dark:text-[#F2C14E] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6] group-hover:text-[#6D1A24] dark:group-hover:text-[#F2C14E] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-sm text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D1A24] dark:text-[#F2C14E] pt-1">
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* SECTION 4 & 5: My Mission (Rich Maroon) & My Vision (Warm Cream Surface) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
            {/* SECTION 4: My Mission */}
            <section
              aria-labelledby="about-mission-heading"
              className="rounded-3xl bg-gradient-to-br from-[#6D1A24] to-[#7A212C] text-white p-7 sm:p-10 shadow-sm flex flex-col justify-center space-y-3.5"
            >
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#F2C14E]">
                Purpose
              </p>
              <h2
                id="about-mission-heading"
                className="font-display text-2xl sm:text-3xl font-bold text-white"
              >
                {ABOUT_MISSION_COPY.heading}
              </h2>
              <p className="text-base sm:text-lg text-[#FFF9F5]/95 leading-relaxed">
                {ABOUT_MISSION_COPY.statement}
              </p>
            </section>

            {/* SECTION 5: My Vision */}
            <section
              aria-labelledby="about-vision-heading"
              className="rounded-3xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] p-7 sm:p-10 flex flex-col justify-center space-y-3.5 shadow-xs"
            >
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#7A212C] dark:text-[#F2C14E]">
                Future Outlook
              </p>
              <h2
                id="about-vision-heading"
                className="font-display text-2xl sm:text-3xl font-bold text-[#6D1A24] dark:text-[#F4EFE6]"
              >
                {ABOUT_VISION_COPY.heading}
              </h2>
              <p className="text-base sm:text-lg text-[#252525]/88 dark:text-[#D9D3C7] leading-relaxed">
                {ABOUT_VISION_COPY.statement}
              </p>
            </section>
          </div>

          {/* SECTION 6: Founder & Creator Profile */}
          <section
            aria-labelledby="about-founder-heading"
            className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 sm:p-10 lg:p-12 shadow-xs"
          >
            <div className="space-y-6 sm:space-y-7">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#7A212C] dark:text-[#F2C14E]">
                  {FOUNDER_SECTION_KICKER}
                </p>
                <h2
                  id="about-founder-heading"
                  className="font-display text-2xl sm:text-3xl font-bold text-[#6D1A24] dark:text-[#F4EFE6]"
                >
                  {FOUNDER_SECTION_HEADING}
                </h2>
              </div>

              <div className="flex flex-col items-center text-center space-y-3.5 sm:space-y-4">
                {/* Circular Founder Portrait (100px Mobile / 115px Desktop) */}
                <div className="w-[100px] h-[100px] sm:w-[115px] sm:h-[115px] rounded-[50%] overflow-hidden border-2 border-[#DFBE6B] dark:border-[#F2C14E]/75 ring-4 ring-[#FFF9F5] dark:ring-[#22242B] bg-gradient-to-b from-[#FAF5EB] to-[#EFE5D2] dark:from-[#23252C] dark:to-[#18191E] shadow-xs shrink-0">
                  {founderImgFailed ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FFF9F5] to-[#F7EFE2] dark:from-[#18191E] dark:to-[#22242B]">
                      <UserCheck className="w-9 h-9 text-[#6D1A24] dark:text-[#F2C14E]" />
                    </div>
                  ) : (
                    <img
                      src="/assets/aistudio/aneel-kumar_e3347639.webp"
                      alt={FOUNDER_PROFILE.imageAlt}
                      width={560}
                      height={484}
                      loading="lazy"
                      decoding="async"
                      onError={() => setFounderImgFailed(true)}
                      className="w-full h-full rounded-[50%] object-cover object-top"
                    />
                  )}
                </div>

                {/* Founder Name & Designation */}
                <div className="space-y-1">
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                    {FOUNDER_PROFILE.fullName}
                  </h3>
                  <p className="text-sm sm:text-base font-semibold text-[#7A212C] dark:text-[#F2C14E]">
                    {FOUNDER_PROFILE.designation}
                  </p>
                </div>
              </div>

              {/* First-Person Personal Note Quote Card */}
              <div className="max-w-3xl mx-auto rounded-2xl bg-[#FFF9F5] dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-6 space-y-3">
                <Quote
                  aria-hidden="true"
                  className="w-5 h-5 text-[#6D1A24] dark:text-[#F2C14E]"
                />
                <blockquote className="text-sm sm:text-base text-[#252525]/90 dark:text-[#E2DDD2] leading-[1.72] italic">
                  “{FOUNDER_PROFILE.introduction}”
                </blockquote>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
