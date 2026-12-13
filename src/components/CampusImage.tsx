import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import cleanCampusHeroImg from '../assets/images/sau_campus_hero_1795102125838.webp';

interface CampusImageProps {
  className?: string;
  alt?: string;
  showAdminHint?: boolean;
  loading?: 'eager' | 'lazy';
  decoding?: 'sync' | 'async' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
}

export const CampusImage = memo(function CampusImage({
  className = 'w-full h-full object-cover',
  alt = 'Sindh Agriculture University, Tandojam Campus',
  loading = 'eager',
  decoding = 'async',
  fetchPriority,
  width = 1280,
  height = 714,
}: CampusImageProps) {
  const { siteSettings } = useApp();
  const [failed, setFailed] = useState(false);

  const resolvedSrc =
    !siteSettings.campusImageUrl || siteSettings.campusImageUrl === '/images/sau-campus.png'
      ? cleanCampusHeroImg
      : siteSettings.campusImageUrl;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#087443] to-[#7B1E2B] text-white p-6 text-center ${className}`}
      >
        <Building2 className="w-10 h-10 mb-2 text-[#F5B51F]" />
        <p className="font-display font-semibold text-base">
          Sindh Agriculture University, Tandojam
        </p>
        <p className="text-xs text-[#F7F1E7]/85 mt-1 max-w-xs">
          Entry test preparation and admission updates portal.
        </p>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
});

export function SafeExternalButton({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function UnauthenticatedGuardCard() {
  return (
    <div className="max-w-md mx-auto my-16 bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-sm p-8 text-center">
      <h2 className="font-display text-2xl font-bold text-[#702B32] dark:text-[#F5A3AE]">
        Sign In Required
      </h2>
      <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] mt-2">
        Please log in or create a free student account to access your dashboard, attempt tests, and
        save your progress.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Link
          to="/login"
          className="px-5 py-2.5 rounded-lg bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors"
        >
          Login
        </Link>
        <Link
          to="/register"
          className="px-5 py-2.5 rounded-lg border border-[#702B32]/30 dark:border-[#F08A98]/35 text-[#702B32] dark:text-[#F08A98] text-sm font-semibold hover:bg-[#F7F1E7] dark:hover:bg-[#202228] transition-colors"
        >
          Register
        </Link>
      </div>
    </div>
  );
}
