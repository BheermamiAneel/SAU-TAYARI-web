import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Home,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ADMISSION_VERIFICATION_DATE,
  GUIDANCE_SECTIONS,
  OFFICIAL_POLICY_2027_URL,
  OFFICIAL_PORTAL_URL,
  type GuidanceSectionId,
} from '../shared/admissionGuidance2027';
import {
  calculateJourneyPercentage,
  EMPTY_JOURNEY_PROGRESS,
  JOURNEY_INTRO_DATA,
  loadJourneyProgress,
  markJourneyStepCompleted,
  markJourneyStepVisited,
  saveJourneyProgress,
  type JourneyProgressState,
} from '../shared/admissionGuidanceJourneyData';
import { PublicLayout } from '../components/PublicLayout';
import { SauMentorAvatar } from '../components/SauMentorAvatar';
import { AdmissionGuidanceSectionContent } from '../components/admission/AdmissionGuidanceSections';

const VALID_SECTION_IDS = new Set<GuidanceSectionId>(GUIDANCE_SECTIONS.map((s) => s.id));

export function AdmissionGuidancePage() {
  const { user } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [topicQuery, setTopicQuery] = useState('');
  const [journeyProgress, setJourneyProgress] = useState<JourneyProgressState>(() =>
    loadJourneyProgress(),
  );

  const rawSection = searchParams.get('section');
  const isLegacyDownloadParam = rawSection === 'download';
  const activeSectionId: GuidanceSectionId | null = isLegacyDownloadParam
    ? 'sources'
    : rawSection && VALID_SECTION_IDS.has(rawSection as GuidanceSectionId)
      ? (rawSection as GuidanceSectionId)
      : null;

  const activeSection = useMemo(
    () => (activeSectionId ? GUIDANCE_SECTIONS.find((s) => s.id === activeSectionId) ?? null : null),
    [activeSectionId],
  );

  const activeIndex = useMemo(
    () => (activeSection ? GUIDANCE_SECTIONS.findIndex((s) => s.id === activeSection.id) : -1),
    [activeSection],
  );

  // Normalize legacy ?section=download or ?autostart=1
  useEffect(() => {
    if (isLegacyDownloadParam) {
      setSearchParams({ section: 'sources' }, { replace: true });
      requestAnimationFrame(() => {
        document.getElementById('download-guide-panel')?.scrollIntoView({ behavior: 'smooth' });
      });
      return;
    }

    if (!activeSectionId && searchParams.get('autostart') === '1') {
      setSearchParams({ section: 'overview' }, { replace: true });
    }
  }, [isLegacyDownloadParam, activeSectionId, searchParams, setSearchParams]);

  // Persist visited / completed progress cleanly in localStorage only (zero Firestore)
  useEffect(() => {
    if (!activeSectionId) return;
    setJourneyProgress((prev) => {
      const next =
        activeSectionId === 'sources'
          ? markJourneyStepCompleted(prev, activeSectionId)
          : markJourneyStepVisited(prev, activeSectionId);
      return saveJourneyProgress(next);
    });
  }, [activeSectionId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSectionId]);

  const filteredSections = useMemo(() => {
    const q = topicQuery.trim().toLowerCase();
    if (!q) return GUIDANCE_SECTIONS;
    return GUIDANCE_SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    );
  }, [topicQuery]);

  const homeTarget = user ? '/dashboard' : '/';

  const openSection = (id: GuidanceSectionId) => {
    if (activeSectionId) {
      const targetIdx = GUIDANCE_SECTIONS.findIndex((s) => s.id === id);
      if (activeIndex >= 0 && targetIdx > activeIndex) {
        setJourneyProgress((prev) => saveJourneyProgress(markJourneyStepCompleted(prev, activeSectionId)));
      }
    }
    setSearchParams({ section: id });
  };

  const openDownloadSection = () => {
    setSearchParams({ section: 'sources' });
    setTimeout(() => {
      document.getElementById('download-guide-panel')?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  };

  const backToMenu = () => {
    setSearchParams({});
  };

  const resetProgress = () => {
    setJourneyProgress(saveJourneyProgress({ ...EMPTY_JOURNEY_PROGRESS }));
  };

  const exploredCount = new Set([
    ...journeyProgress.visitedIds,
    ...journeyProgress.completedIds,
  ]).size;
  const progressPct = calculateJourneyPercentage(journeyProgress);
  const resumeSection = journeyProgress.lastVisitedId
    ? GUIDANCE_SECTIONS.find((s) => s.id === journeyProgress.lastVisitedId) ?? null
    : null;

  return (
    <PublicLayout showFooter={false}>
      <div className="sau-guidance-surface max-w-4xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 pb-24 sm:pb-12 space-y-4 sm:space-y-5">
        {/* Top Utility Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {activeSection ? (
              <button
                type="button"
                onClick={backToMenu}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-xs sm:text-sm font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:bg-[#FFF9F5] dark:hover:bg-[#22242B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>All 14 Steps Overview</span>
              </button>
            ) : null}

            <Link
              to={homeTarget}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-xs sm:text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:border-[#6D1A24] dark:hover:border-[#F2C14E] transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4 text-[#176044] dark:text-[#6EE7B7] shrink-0" />
              <span>Return to Homepage</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={openDownloadSection}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F2C14E] hover:bg-[#E2B13D] text-[#252525] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ml-auto sm:ml-0"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download A4 Guide</span>
          </button>
        </div>

        {/* Welcoming SAU Mentor Visual Header */}
        <section
          aria-label="SAU Mentor Admission Guidance Header"
          className="rounded-3xl overflow-hidden border border-[#7A212C]/30 dark:border-[#F2C14E]/30 bg-gradient-to-br from-[#6D1A24] via-[#7A212C] to-[#4E1019] text-[#FFF9F5] shadow-md"
        >
          <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#FFF9F5] border-2 border-[#F2C14E] flex items-center justify-center shrink-0 shadow-sm">
                <SauMentorAvatar className="w-12 h-12 sm:w-14 sm:h-14" />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F2C14E]">
                  SAU Mentor · Undergraduate Admission System 2027
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight text-white">
                  Sindh Agriculture University Admission Guide
                </h1>
                <p className="text-xs sm:text-sm text-[#FFF9F5]/85">
                  Academic Session 2026–27 · Verified from Official 2027 Policy &amp; Portal{' '}
                  <span className="whitespace-nowrap">({ADMISSION_VERIFICATION_DATE})</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 text-[11px]">
              <a
                href={OFFICIAL_POLICY_2027_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#F2C14E] hover:underline font-semibold whitespace-nowrap"
              >
                <span>2027 Policy PDF</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={OFFICIAL_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#FFF9F5]/90 hover:text-[#F2C14E] hover:underline font-medium whitespace-nowrap"
              >
                <span>admission.sau.edu.pk</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="px-4 pb-3.5 sm:px-6 sm:pb-4">
            <div className="rounded-2xl rounded-tl-sm bg-[#FFF9F5]/12 border border-white/15 px-4 py-2.5 text-xs sm:text-sm text-[#FFF9F5]/95 leading-relaxed">
              {activeSection ? (
                <span>
                  Step <strong>{String(activeSection.order).padStart(2, '0')} / 14</strong> —{' '}
                  <strong>{activeSection.title}</strong>: {activeSection.summary}
                </span>
              ) : (
                <span>
                  Assalam-o-Alaikum! Main hoon <strong>SAU Mentor</strong>. Neeche diye gaye 14-step Admission Journey se tum SAU ke campuses, dates, eligibility, entry test, merit formula, fees, seats aur rules ko asaan Roman Urdu mein samajh sakte ho.
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Overview Start Screen + 14 Compact Front Cards OR Active Step View */}
        {!activeSection ? (
          <div className="space-y-4">
            {/* Start Your Admission Journey Card */}
            <section
              aria-label="Start Your Admission Journey"
              className="rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#176044] dark:text-[#6EE7B7]">
                    Complete {JOURNEY_INTRO_DATA.totalSteps}-Step Connected Guide
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                    {JOURNEY_INTRO_DATA.heading}
                  </h2>
                </div>
                <div className="text-right">
                  <span
                    data-testid="journey-progress-summary"
                    className="font-mono text-xs sm:text-sm font-bold text-[#176044] dark:text-[#6EE7B7] tabular-nums"
                  >
                    {exploredCount} / {JOURNEY_INTRO_DATA.totalSteps} Steps ({progressPct}%)
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#252525] dark:text-[#F4EFE6] leading-relaxed font-medium">
                {JOURNEY_INTRO_DATA.exactRomanUrduIntro}
              </p>

              <p className="text-xs sm:text-sm text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
                {JOURNEY_INTRO_DATA.explanation}
              </p>

              {/* Overall Reading Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-[#F3ECE0] dark:bg-[#262830] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#176044] dark:bg-[#6EE7B7] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#252525]/70 dark:text-[#9CA3AF]">
                  <span>Total {JOURNEY_INTRO_DATA.totalSteps} steps · Aapke browser mein save hota hai</span>
                  {exploredCount > 0 && (
                    <button
                      type="button"
                      onClick={resetProgress}
                      className="inline-flex items-center gap-1 font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Progress</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openSection(GUIDANCE_SECTIONS[0].id)}
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#6D1A24] hover:bg-[#5A151D] text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  <span>{JOURNEY_INTRO_DATA.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                {resumeSection && resumeSection.id !== 'overview' && (
                  <button
                    type="button"
                    onClick={() => openSection(resumeSection.id)}
                    className="inline-flex items-center gap-1.5 min-h-[46px] px-4 py-2.5 rounded-2xl border border-[#176044]/40 bg-[#E5F1E9]/70 dark:bg-[#123024] text-[#176044] dark:text-[#6EE7B7] text-xs sm:text-sm font-bold hover:bg-[#E5F1E9] transition-colors cursor-pointer"
                  >
                    <span>
                      Continue Step {String(resumeSection.order).padStart(2, '0')}: {resumeSection.shortTitle}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </section>

            {/* Quick Topic Filter + 14 Front Guidance Cards */}
            <section aria-label="14-Step Admission Journey Topics" className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6D1A24]/60 dark:text-[#F2C14E]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="mentor-topic-search" className="sr-only">
                  Admission guidance topics search karein
                </label>
                <input
                  id="mentor-topic-search"
                  type="search"
                  value={topicQuery}
                  onChange={(e) => setTopicQuery(e.target.value)}
                  placeholder="Topic search karein (maslan: DVM, fees, CPN, Umerkot, documents)..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-2xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                />
              </div>

              {filteredSections.length === 0 ? (
                <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-6 text-center space-y-2">
                  <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
                    “{topicQuery}” ke mutabiq koi step nahi mila.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTopicQuery('')}
                    className="px-4 py-2 rounded-xl bg-[#6D1A24] text-white text-xs font-semibold cursor-pointer"
                  >
                    Tamam 14 Steps Dikhao
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredSections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      data-testid={`guidance-card-${sec.id}`}
                      onClick={() => openSection(sec.id)}
                      className="group text-left rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] hover:border-[#6D1A24] dark:hover:border-[#F2C14E] p-4 shadow-xs hover:shadow-sm transition-all flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                            {String(sec.order).padStart(2, '0')}.
                          </span>
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#252525] dark:text-[#F4EFE6] group-hover:text-[#6D1A24] dark:group-hover:text-[#F2C14E] transition-colors">
                            {sec.title}
                          </h3>
                          {sec.verifiedBadge && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E5F1E9] dark:bg-[#143627] text-[#176044] dark:text-[#6EE7B7] text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span>Verified</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
                          {sec.summary}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#6D1A24]/60 dark:text-[#F2C14E]/70 shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <section aria-label={activeSection.title} className="space-y-4">
            {/* Step Progress & Journey Breadcrumb Strip */}
            <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] px-4 py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                  Journey Step {String(activeSection.order).padStart(2, '0')} of {GUIDANCE_SECTIONS.length}
                </span>
                <span className="font-mono text-[#176044] dark:text-[#6EE7B7] font-semibold tabular-nums">
                  Overall Progress: {exploredCount}/{GUIDANCE_SECTIONS.length} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#F3ECE0] dark:bg-[#262830] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#176044] dark:bg-[#6EE7B7] transition-all duration-300"
                  style={{ width: `${Math.round(((activeIndex + 1) / GUIDANCE_SECTIONS.length) * 100)}%` }}
                />
              </div>
            </div>

            {/* Active Step Detail Container */}
            <div className="rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE2D3] dark:border-[#2E3036]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SauMentorAvatar className="w-9 h-9 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                      {String(activeSection.order).padStart(2, '0')}. {activeSection.title}
                    </h2>
                    <p className="text-[11px] font-mono text-[#252525]/65 dark:text-[#B8B2A6]">
                      Controlling Source: {activeSection.policyRef}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={backToMenu}
                  className="text-xs font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline cursor-pointer whitespace-nowrap"
                >
                  All 14 Steps
                </button>
              </div>

              <AdmissionGuidanceSectionContent
                sectionId={activeSection.id}
                onSelectSection={openSection}
                onBackToOverview={backToMenu}
                homeTarget={homeTarget}
              />
            </div>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
