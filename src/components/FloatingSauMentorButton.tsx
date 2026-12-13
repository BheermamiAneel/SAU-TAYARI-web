import { memo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { prefetchRoute } from '../lib/routePrefetch';
import {
  buildLoginRedirectUrl,
  persistPendingAuthRedirect,
} from '../shared/authRedirect';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import { SauMentorAvatar } from './SauMentorAvatar';

interface FloatingSauMentorButtonProps {
  showLabel?: boolean;
}

const MENTOR_TARGET = '/admission-guidance';

export const FloatingSauMentorButton = memo(function FloatingSauMentorButton({
  showLabel = true,
}: FloatingSauMentorButtonProps) {
  const { user, authReady } = useApp();
  const location = useLocation();
  const canOpenMentor = authReady && isActiveAuthenticatedStudent(user);

  // Hide inside the dedicated Admission Guidance page or during live timed exams
  if (
    location.pathname.startsWith('/admission-guidance') ||
    location.pathname.startsWith('/guidance') ||
    (location.pathname.startsWith('/test/') && location.pathname.endsWith('/live'))
  ) {
    return null;
  }

  const targetTo = canOpenMentor
    ? MENTOR_TARGET
    : buildLoginRedirectUrl(MENTOR_TARGET);

  return (
    <div className="pointer-events-none flex flex-col items-end gap-1.5">
      {/* Borderless temporary greeting label ABOVE the SAU Mentor robot hologram (fades smoothly after 5s) */}
      <span
        data-floating-greeting="mentor"
        aria-hidden={!showLabel}
        className={`text-[#6D1A24] dark:text-[#F2C14E] text-[10.5px] sm:text-xs font-extrabold tracking-tight leading-tight text-right whitespace-nowrap [paint-order:stroke_fill] [-webkit-text-stroke:2.5px_rgba(255,250,242,0.95)] dark:[-webkit-text-stroke:2.5px_rgba(17,18,20,0.92)] transition-opacity duration-500 ease-out select-none ${
          showLabel ? 'opacity-100' : 'opacity-0'
        }`}
      >
        Get Verified Guidance
      </span>

      {/* Stationary clickable hitbox wrapping the Circular Maroon & Gold Holographic Robot Trigger */}
      <Link
        to={targetTo}
        state={canOpenMentor ? undefined : { from: MENTOR_TARGET }}
        onMouseEnter={() => prefetchRoute(canOpenMentor ? MENTOR_TARGET : '/login')}
        onFocus={() => prefetchRoute(canOpenMentor ? MENTOR_TARGET : '/login')}
        onClick={() => {
          if (!canOpenMentor) {
            persistPendingAuthRedirect(MENTOR_TARGET);
          }
        }}
        aria-label="Get Verified Guidance — Open SAU Mentor Admission Guidance 2027"
        title="Get Verified Guidance"
        className="pointer-events-auto group relative inline-flex items-center justify-center w-11 h-11 sm:w-13 sm:h-13 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7A212C] dark:focus-visible:outline-[#F2C14E]"
      >
        <span className="sau-mentor-float relative inline-flex items-center justify-center w-full h-full rounded-full">
          {/* Soft maroon and gold holographic aura */}
          <span
            aria-hidden="true"
            className="sau-mentor-glow pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-[#7A212C]/55 via-[#F2C14E]/45 to-[#6D1A24]/55 blur-md opacity-75 group-hover:opacity-95 transition-opacity duration-200"
          />

          {/* Lightweight outer pulsing holographic ring */}
          <span
            aria-hidden="true"
            className="sau-mentor-ring pointer-events-none absolute -inset-1 rounded-full border border-[#F2C14E]/75"
          />

          {/* Maroon/Gold Glassmorphism Core */}
          <span className="relative inline-flex items-center justify-center w-full h-full rounded-full bg-gradient-to-br from-[#7A212C] via-[#6D1A24] to-[#4E1019] border-2 border-[#F2C14E] shadow-[0_8px_24px_rgba(109,26,36,0.42)] group-hover:scale-105 group-active:scale-95 transition-transform duration-200">
            <SauMentorAvatar className="w-8 h-8 sm:w-9.5 sm:h-9.5" />
          </span>
        </span>
      </Link>
    </div>
  );
});
