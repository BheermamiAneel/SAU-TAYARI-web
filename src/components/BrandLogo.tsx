import { memo, useState } from 'react';
import { useApp } from '../context/AppContext';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  showTagline?: boolean;
  inverted?: boolean;
}

export const BrandLogo = memo(function BrandLogo({
  className = '',
  compact = false,
  showTagline = false,
  inverted = false,
}: BrandLogoProps) {
  const { siteSettings } = useApp();
  const [imgError, setImgError] = useState(false);
  const displayTagline = showTagline || !compact;

  return (
    <span className={`inline-flex items-center ${compact ? 'gap-1.5 sm:gap-2.5' : 'gap-2 sm:gap-2.5'} min-w-0 ${className}`}>
      {!imgError && siteSettings.logoUrl ? (
        <img
          src={siteSettings.logoUrl}
          alt="SAU Tayari Logo"
          width={40}
          height={27}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`object-contain shrink-0 ${
            compact ? 'h-7 sm:h-9 w-auto' : 'h-10 sm:h-11 w-auto'
          } ${inverted ? 'bg-white/95 rounded-lg p-1' : ''}`}
        />
      ) : (
        <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#702B32] text-white font-display font-bold text-xs sm:text-sm shrink-0">
          ST
        </span>
      )}
      <span className="flex flex-col leading-tight min-w-0">
        <span
          className={`font-display font-bold tracking-tight whitespace-nowrap truncate ${
            compact ? 'text-[14px] sm:text-base' : 'text-base sm:text-lg'
          } ${inverted ? 'text-white' : 'text-[#702B32] dark:text-[#F5EFE6]'}`}
        >
          {siteSettings.siteName === 'SAU TAYARI' ? 'SAU Tayari' : siteSettings.siteName}
        </span>
        {displayTagline && (
          <span
            className={`font-medium whitespace-nowrap truncate ${
              compact ? 'text-[9.5px] sm:text-[11px] tracking-[-0.015em]' : 'text-[10px] sm:text-[11px]'
            } ${inverted ? 'text-[#F7F1E7]/90' : 'text-[#1F5E3B] dark:text-emerald-400'}`}
          >
            {siteSettings.slogan || siteSettings.tagline}
          </span>
        )}
      </span>
    </span>
  );
});
