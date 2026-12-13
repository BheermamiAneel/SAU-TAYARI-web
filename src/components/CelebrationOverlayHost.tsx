import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowRight, PartyPopper, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  clearNewYearCampaignSeen,
  hasSeenNewYearCampaign,
  isCelebrationBlockedRoute,
  markNewYearCampaignSeen,
  NEW_YEAR_AUTO_CLOSE_MS,
  normalizeCelebrationSettings,
  resolveNextCelebration,
  type ActiveCelebrationKind,
} from '../shared/celebrations';
import { BrandLogo } from './BrandLogo';

interface ConfettiSpec {
  id: number;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  color: string;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  rotDeg: number;
}

const CONFETTI_PALETTE = ['#F5B51F', '#FFF8EF', '#C9A45C', '#D96B78', '#38633D'];

const WELCOME_CONFETTI: ConfettiSpec[] = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: ((i * 37) % 94) + 3,
  widthPx: i % 2 === 0 ? 7 : 9,
  heightPx: i % 3 === 0 ? 14 : 10,
  color: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
  durationSec: 4.1 + (i % 5) * 0.45,
  delaySec: (i % 6) * 0.35,
  driftPx: (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 10),
  rotDeg: (i % 2 === 0 ? 1 : -1) * (240 + (i % 3) * 80),
}));

const FIREWORK_BURSTS = [
  { id: 1, top: '14%', left: '16%', size: 88, color: '#F5B51F', delay: '0s', dur: '2.7s' },
  { id: 2, top: '18%', left: '80%', size: 96, color: '#FFD97D', delay: '0.7s', dur: '3.0s' },
  { id: 3, top: '72%', left: '14%', size: 78, color: '#E8959F', delay: '1.2s', dur: '2.9s' },
  { id: 4, top: '68%', left: '84%', size: 92, color: '#F5B51F', delay: '0.4s', dur: '3.1s' },
];

export function CelebrationOverlayHost() {
  const {
    user,
    authReady,
    siteDataReady,
    siteSettings,
    loginCelebrationSession,
    consumeLoginCelebrationSession,
  } = useApp();
  const location = useLocation();

  const celebrationSettings = useMemo(
    () => normalizeCelebrationSettings(siteSettings.celebrations),
    [siteSettings.celebrations],
  );

  const sessionKey = loginCelebrationSession
    ? `user:${loginCelebrationSession.uid}:${loginCelebrationSession.sessionId}`
    : user?.id
      ? `user:${user.id}`
      : 'guest';
  const [activeCelebration, setActiveCelebration] = useState<ActiveCelebrationKind>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    Math.ceil(NEW_YEAR_AUTO_CLOSE_MS / 1000),
  );
  const shownForSessionRef = useRef<string | null>(null);
  const lastSessionRef = useRef<string>(sessionKey);

  // Reset per-visit guard on account/login-session change or logout
  if (lastSessionRef.current !== sessionKey) {
    lastSessionRef.current = sessionKey;
    if (shownForSessionRef.current !== sessionKey) {
      shownForSessionRef.current = null;
    }
  }

  // Clear active celebration immediately on logout or navigation into blocked routes
  useEffect(() => {
    if (!authReady) return;
    if (activeCelebration && isCelebrationBlockedRoute(location.pathname)) {
      setActiveCelebration(null);
      return;
    }
    if (activeCelebration === 'welcome' && (!user || user.role !== 'student' || user.status !== 'active')) {
      setActiveCelebration(null);
    }
  }, [activeCelebration, authReady, location.pathname, user]);

  // Clear local New Year seen flag whenever Admin turns New Year OFF so re-enabling shows it cleanly
  useEffect(() => {
    if (!siteDataReady || celebrationSettings.newYearEnabled) return;
    clearNewYearCampaignSeen(
      celebrationSettings.newYearCampaignId,
      null,
      undefined,
      celebrationSettings.newYearRevision,
    );
    if (user?.id) {
      clearNewYearCampaignSeen(
        celebrationSettings.newYearCampaignId,
        user.id,
        undefined,
        celebrationSettings.newYearRevision,
      );
    }
  }, [
    celebrationSettings.newYearCampaignId,
    celebrationSettings.newYearEnabled,
    celebrationSettings.newYearRevision,
    siteDataReady,
    user?.id,
  ]);

  // Evaluate centralized celebration priority controller
  useEffect(() => {
    if (activeCelebration) return;
    if (!authReady || !siteDataReady) return;
    if (isCelebrationBlockedRoute(location.pathname)) return;

    const seenCampaign = hasSeenNewYearCampaign(
      celebrationSettings.newYearCampaignId,
      user?.id ?? null,
      undefined,
      celebrationSettings.newYearRevision,
    );
    const shownThisVisit = shownForSessionRef.current === sessionKey;

    const next = resolveNextCelebration({
      authReady,
      siteDataReady,
      user,
      pathname: location.pathname,
      settings: celebrationSettings,
      hasSeenNewYearCampaign: seenCampaign,
      shownThisVisit,
      loginSession: loginCelebrationSession,
    });

    // Consume pending login celebration session once a verified active student is evaluated
    // on an unblocked route so disabling/re-enabling Welcome waits until the next login.
    if (
      user &&
      user.role === 'student' &&
      user.status === 'active' &&
      user.emailVerified === true &&
      loginCelebrationSession &&
      loginCelebrationSession.uid === user.id &&
      !loginCelebrationSession.handled
    ) {
      consumeLoginCelebrationSession(user.id, loginCelebrationSession.sessionId);
    }

    if (next) {
      shownForSessionRef.current = sessionKey;
      if (next === 'new_year') {
        setSecondsLeft(Math.ceil(NEW_YEAR_AUTO_CLOSE_MS / 1000));
      }
      setActiveCelebration(next);
    }
  }, [
    activeCelebration,
    authReady,
    celebrationSettings,
    consumeLoginCelebrationSession,
    location.pathname,
    loginCelebrationSession,
    sessionKey,
    siteDataReady,
    user,
  ]);

  const handleCloseWelcome = useCallback(() => {
    shownForSessionRef.current = sessionKey;
    if (
      user?.id &&
      loginCelebrationSession &&
      loginCelebrationSession.uid === user.id &&
      !loginCelebrationSession.handled
    ) {
      consumeLoginCelebrationSession(user.id, loginCelebrationSession.sessionId);
    }
    setActiveCelebration(null);
  }, [consumeLoginCelebrationSession, loginCelebrationSession, sessionKey, user?.id]);

  const handleCloseNewYear = useCallback(() => {
    markNewYearCampaignSeen(
      celebrationSettings.newYearCampaignId,
      user?.id ?? null,
      undefined,
      celebrationSettings.newYearRevision,
    );
    shownForSessionRef.current = sessionKey;
    if (
      user?.id &&
      loginCelebrationSession &&
      loginCelebrationSession.uid === user.id &&
      !loginCelebrationSession.handled
    ) {
      consumeLoginCelebrationSession(user.id, loginCelebrationSession.sessionId);
    }
    setActiveCelebration(null);
  }, [
    celebrationSettings.newYearCampaignId,
    celebrationSettings.newYearRevision,
    consumeLoginCelebrationSession,
    loginCelebrationSession,
    sessionKey,
    user?.id,
  ]);

  // Auto-close New Year 2027 after ~7 seconds cleanly
  useEffect(() => {
    if (activeCelebration !== 'new_year') return;

    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const rem = Math.max(0, Math.ceil((NEW_YEAR_AUTO_CLOSE_MS - elapsed) / 1000));
      setSecondsLeft(rem);
    }, 250);

    const timer = window.setTimeout(() => {
      handleCloseNewYear();
    }, NEW_YEAR_AUTO_CLOSE_MS);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [activeCelebration, handleCloseNewYear]);

  // Escape key dismissal support
  useEffect(() => {
    if (!activeCelebration) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (activeCelebration === 'welcome') {
        handleCloseWelcome();
      } else if (activeCelebration === 'new_year') {
        handleCloseNewYear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCelebration, handleCloseNewYear, handleCloseWelcome]);

  if (!activeCelebration) {
    return null;
  }

  if (activeCelebration === 'welcome') {
    const studentName = (user?.fullName || 'Student').trim();
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-celebration-title"
        className="fixed inset-0 z-[100] overflow-y-auto bg-gradient-to-br from-[#3D1217] via-[#702B32] to-[#260C10] text-white flex items-center justify-center p-4 sm:p-6"
      >
        {/* Lightweight Pure CSS Confetti Layer */}
        <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none">
          {WELCOME_CONFETTI.map((piece) => (
            <span
              key={piece.id}
              className="sau-confetti-piece rounded-xs"
              style={
                {
                  left: `${piece.leftPct}%`,
                  width: `${piece.widthPx}px`,
                  height: `${piece.heightPx}px`,
                  backgroundColor: piece.color,
                  '--confetti-dur': `${piece.durationSec}s`,
                  '--confetti-delay': `${piece.delaySec}s`,
                  '--confetti-drift': `${piece.driftPx}px`,
                  '--confetti-rot': `${piece.rotDeg}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="sau-celebration-card-enter relative w-full max-w-xl my-auto rounded-3xl border-2 border-[#C9A45C]/70 bg-gradient-to-b from-[#5A2127]/95 to-[#3A1116]/95 shadow-2xl px-5 py-7 sm:px-9 sm:py-10 text-center space-y-5">
          <button
            type="button"
            onClick={handleCloseWelcome}
            aria-label="Close welcome celebration"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex justify-center">
            <div className="px-4 py-2 rounded-2xl bg-white/10 border border-[#C9A45C]/45 inline-flex items-center gap-2">
              <BrandLogo compact inverted />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#C9A45C]/20 border border-[#F5B51F]/50 text-[#FFE8B3] text-xs sm:text-sm font-semibold max-w-full">
            <Sparkles className="w-4 h-4 text-[#F5B51F] shrink-0" />
            <span className="truncate">Welcome, {studentName}</span>
          </div>

          <div className="space-y-2.5">
            <h1
              id="welcome-celebration-title"
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
            >
              WELCOME TO SAU TAYARI!
            </h1>
            <p className="text-base sm:text-lg font-semibold text-[#F5C16C]">
              Your Journey to Success Starts Today.
            </p>
            <p className="text-xs sm:text-sm uppercase tracking-[0.18em] font-bold text-[#FFF8EF]/85 pt-1">
              Prepare Smart. Achieve More.
            </p>
          </div>

          <p className="text-xs sm:text-sm text-[#F7F1E7]/85 max-w-md mx-auto leading-relaxed">
            Explore timed SAU mock tests, verified past papers, PDF study notes, and real-time score tracking built to help you excel.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleCloseWelcome}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#F5B51F] hover:bg-[#FFD059] text-[#2B1013] font-bold text-sm sm:text-base shadow-lg transition-colors cursor-pointer"
            >
              <span>Let&apos;s Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rawCampaignName = celebrationSettings.newYearCampaignName.trim() || 'New Year 2027';
  const newYearHeading = /^happy\s+/i.test(rawCampaignName)
    ? rawCampaignName
    : `Happy ${rawCampaignName}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-year-celebration-title"
      className="fixed inset-0 z-[100] overflow-y-auto bg-gradient-to-br from-[#2B0C11] via-[#5A2127] to-[#1D0A0E] text-white flex items-center justify-center p-4 sm:p-6"
    >
      {/* Pure CSS Fireworks & Confetti Layer */}
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none">
        {FIREWORK_BURSTS.map((burst) => (
          <div
            key={burst.id}
            style={{
              position: 'absolute',
              top: burst.top,
              left: burst.left,
              width: `${burst.size}px`,
              height: `${burst.size}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <span
              className="sau-firework-burst inset-0"
              style={
                {
                  background: `radial-gradient(circle, ${burst.color}AA 0%, ${burst.color}33 45%, transparent 72%)`,
                  '--fw-delay': burst.delay,
                  '--fw-dur': burst.dur,
                } as React.CSSProperties
              }
            />
            <span
              className="sau-firework-ring inset-1 border-2"
              style={
                {
                  borderColor: `${burst.color}88`,
                  '--fw-delay': burst.delay,
                  '--fw-dur': burst.dur,
                } as React.CSSProperties
              }
            />
          </div>
        ))}

        {WELCOME_CONFETTI.slice(0, 14).map((piece) => (
          <span
            key={piece.id}
            className="sau-confetti-piece rounded-xs"
            style={
              {
                left: `${piece.leftPct}%`,
                width: `${piece.widthPx}px`,
                height: `${piece.heightPx}px`,
                backgroundColor: piece.color,
                '--confetti-dur': `${piece.durationSec}s`,
                '--confetti-delay': `${piece.delaySec}s`,
                '--confetti-drift': `${piece.driftPx}px`,
                '--confetti-rot': `${piece.rotDeg}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="sau-celebration-card-enter relative w-full max-w-xl my-auto rounded-3xl border-2 border-[#F5B51F]/65 bg-gradient-to-b from-[#4C1A20]/95 via-[#5A2127]/95 to-[#2D0E13]/95 shadow-2xl px-5 py-7 sm:px-9 sm:py-10 text-center space-y-5">
        <button
          type="button"
          onClick={handleCloseNewYear}
          aria-label="Close New Year celebration"
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex justify-center">
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-[#C9A45C]/45 inline-flex items-center gap-2">
            <BrandLogo compact inverted />
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F5B51F]/20 border border-[#F5B51F]/55 text-[#FFE8B3] text-xs sm:text-sm font-bold">
          <PartyPopper className="w-4 h-4 text-[#F5B51F] shrink-0" />
          <span>{rawCampaignName}</span>
        </div>

        <div className="space-y-2.5">
          <h1
            id="new-year-celebration-title"
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white"
          >
            {newYearHeading}
          </h1>
          <p className="text-sm sm:text-base font-semibold text-[#F5C16C]">
            Wishing every SAU Tayari student focus, confidence, and admission success!
          </p>
          <p className="text-xs uppercase tracking-[0.18em] font-bold text-[#FFF8EF]/85 pt-1">
            Prepare Smart. Achieve More.
          </p>
        </div>

        <div className="pt-2 space-y-3">
          <button
            type="button"
            onClick={handleCloseNewYear}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-[#F5B51F] hover:bg-[#FFD059] text-[#2B1013] font-bold text-sm sm:text-base shadow-lg transition-colors cursor-pointer"
          >
            <span>Continue to SAU Tayari</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-xs text-[#F7F1E7]/75 tabular-nums">
            Closing automatically in {secondsLeft}s
          </p>
        </div>
      </div>
    </div>
  );
}
