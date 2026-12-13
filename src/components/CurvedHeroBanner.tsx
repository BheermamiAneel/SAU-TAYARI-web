import React, { memo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { CampusImage } from './CampusImage';

interface CurvedHeroBannerProps {
  titleLeading: string;
  titleHighlight: string;
  subtitle: string;
  icon?: React.ReactNode;
  showCampusImage?: boolean;
  showLocationBadge?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  ctaLabel?: string;
  ctaTo?: string;
  showGoldUnderline?: boolean;
  footerDots?: {
    total: number;
    active: number;
    onSelect: (index: number) => void;
  };
}

export const CurvedHeroBanner = memo(function CurvedHeroBanner({
  titleLeading,
  titleHighlight,
  subtitle,
  icon,
  showCampusImage = true,
  showLocationBadge = false,
  fetchPriority,
  ctaLabel,
  ctaTo,
  showGoldUnderline = false,
  footerDots,
}: CurvedHeroBannerProps) {
  return (
    <section className="relative rounded-3xl overflow-hidden shadow-md bg-[#6B1D28] text-white min-h-[172px] sm:min-h-[214px] flex items-center">
      {/* Right visual backdrop (authentic campus photo or rich academic curve) */}
      {showCampusImage ? (
        <div className="absolute inset-0">
          <div className="absolute inset-y-0 right-0 w-[60%] sm:w-[56%]">
            <CampusImage
              alt="Sindh Agriculture University, Tandojam Campus"
              fetchPriority={fetchPriority}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#6B1D28]/90 via-[#6B1D28]/25 to-transparent" />
          </div>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#6B1D28] via-[#5A1822] to-[#1D5C38]"
        />
      )}

      {/* Signature Maroon + Green + Gold Curved Sweeps */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 320"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="sauMaroonCurve" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7B1E2B" />
            <stop offset="65%" stopColor="#651923" />
            <stop offset="100%" stopColor="#4F121B" />
          </linearGradient>
        </defs>

        {showCampusImage ? (
          <>
            {/* Green outer sweep */}
            <path
              d="M 0 0 L 405 0 C 460 115, 500 230, 585 320 L 0 320 Z"
              fill="#087443"
              opacity="0.92"
            />
            {/* Thin Gold curve accent */}
            <path
              d="M 0 0 L 395 0 C 450 115, 490 232, 568 320 L 0 320 Z"
              fill="#F5B51F"
              opacity="0.92"
            />
            {/* Main Maroon curved panel */}
            <path
              d="M 0 0 L 388 0 C 442 118, 480 234, 550 320 L 0 320 Z"
              fill="url(#sauMaroonCurve)"
            />
          </>
        ) : (
          <>
            {/* Academic curves for Results & Settings banners */}
            <path
              d="M 480 0 C 560 95, 650 185, 800 230 L 800 0 Z"
              fill="#087443"
              opacity="0.88"
            />
            <path
              d="M 520 320 C 610 215, 700 140, 800 105 L 800 320 Z"
              fill="#065A34"
              opacity="0.82"
            />
            <path
              d="M 465 0 C 550 98, 645 190, 800 238"
              stroke="#F5B51F"
              strokeWidth="6"
              fill="none"
              opacity="0.92"
            />
            <path
              d="M 505 320 C 598 212, 695 135, 800 98"
              stroke="#C9A45C"
              strokeWidth="4"
              fill="none"
              opacity="0.7"
            />
          </>
        )}
      </svg>

      {/* Top-right Campus Location Pill (only when enabled on Home) */}
      {showLocationBadge && (
        <div className="hidden xs:flex sm:flex absolute top-3 right-3 z-10 items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#5A1822]/85 backdrop-blur-xs border border-white/20 text-[11px] font-medium text-white shadow-sm">
          <MapPin className="w-3.5 h-3.5 text-[#F5B82E] shrink-0" />
          <span className="leading-tight">
            Sindh Agriculture University
            <span className="block text-[10px] text-white/80">Tandojam</span>
          </span>
        </div>
      )}

      {/* Foreground Content */}
      <div className="relative z-10 w-full px-4 py-5 sm:px-8 sm:py-7 flex items-center justify-between gap-4">
        <div
          className={`space-y-2 ${
            showCampusImage ? 'max-w-[58%] sm:max-w-[56%]' : 'max-w-[78%] sm:max-w-[64%]'
          }`}
        >
          {icon && (
            <div className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/12 border border-white/15 text-[#F5B82E] mb-0.5">
              {icon}
            </div>
          )}

          <h1 className="font-display text-xl sm:text-3xl font-bold leading-tight tracking-tight text-white">
            {titleLeading}
            {titleHighlight ? (
              <>
                {' '}
                <span className="text-[#F5B51F]">{titleHighlight}</span>
              </>
            ) : null}
          </h1>

          <p className="text-xs sm:text-sm text-[#FFF8EF]/95 leading-snug max-w-md">
            {subtitle}
          </p>

          {showGoldUnderline && (
            <svg
              aria-hidden="true"
              viewBox="0 0 140 12"
              className="w-28 sm:w-36 h-2.5 text-[#F5B51F]"
              fill="none"
            >
              <path
                d="M2 8 C 42 2, 92 2, 138 6"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
          )}

          {ctaLabel && ctaTo && (
            <div className="pt-1.5">
              <Link
                to={ctaTo}
                className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full bg-[#F5B51F] hover:bg-[#E0A526] text-[#252525] font-semibold text-xs sm:text-sm shadow-sm transition-colors whitespace-nowrap"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {!showCampusImage && icon && (
          <div className="hidden sm:flex items-center justify-center w-20 h-20 rounded-2xl bg-white/10 border border-white/15 text-[#F5B82E] shrink-0">
            {icon}
          </div>
        )}
      </div>

      {/* Interactive Carousel Dots on Home Hero */}
      {footerDots && footerDots.total > 1 && (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
          {Array.from({ length: footerDots.total }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => footerDots.onSelect(idx)}
              aria-label={`Show slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                footerDots.active === idx ? 'w-5 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
});
