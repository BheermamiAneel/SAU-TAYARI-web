import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ExternalLink, Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { prefetchRoute } from '../lib/routePrefetch';
import {
  buildLoginRedirectUrl,
  persistPendingAuthRedirect,
} from '../shared/authRedirect';
import { BrandLogo } from './BrandLogo';
import { FloatingRightActions } from './FloatingRightActions';
import { ThemeToggleButton } from './ThemeToggleButton';

interface PublicMarketingShellProps {
  children: React.ReactNode;
  showFooter?: boolean;
}

const PUBLIC_NAV_LINKS = [
  { label: 'Home', hash: '#top' },
  { label: 'What You Get', hash: '#what-you-get' },
  { label: 'Features', hash: '#features' },
  { label: 'About Us', hash: '#about-us' },
];

export function PublicMarketingShell({
  children,
  showFooter = true,
}: PublicMarketingShellProps) {
  const { siteSettings } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  const handleSectionNavigation = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);

    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }

    if (hash === '#top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const targetId = hash.replace('#', '');
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FFF8EF] text-[#252525] dark:bg-[#111214] dark:text-[#F4EFE6]">
      {/* Clean Public Header / Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/98 dark:bg-[#16171C]/98 border-b border-[#EDE3D4] dark:border-[#2A2C34]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Left: SAU Tayari Logo & Brand */}
          <Link
            to="/"
            onClick={(e) => handleSectionNavigation(e, '#top')}
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-[#7B1E2B] dark:focus-visible:outline-[#F5B51F] rounded-lg"
          >
            <BrandLogo compact showTagline={false} />
          </Link>

          {/* Center: Public Navigation Links */}
          <nav
            aria-label="Public navigation"
            className="hidden md:flex items-center gap-7 lg:gap-8"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.hash}
                onClick={(e) => handleSectionNavigation(e, item.hash)}
                className="text-sm font-medium text-[#252525]/85 dark:text-[#E7E2D8] hover:text-[#7B1E2B] dark:hover:text-[#F5B51F] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#F5B51F]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Theme Toggle, Login & Prominent Start Free CTA (Desktop) */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton />
            <Link
              to="/login"
              onMouseEnter={() => prefetchRoute('/login')}
              onFocus={() => prefetchRoute('/login')}
              className="px-4 py-2 text-sm font-semibold text-[#7B1E2B] dark:text-[#F5C16C] hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
            <Link
              to={buildLoginRedirectUrl('/dashboard')}
              state={{ from: '/dashboard' }}
              onMouseEnter={() => prefetchRoute('/login')}
              onFocus={() => prefetchRoute('/login')}
              onClick={() => persistPendingAuthRedirect('/dashboard')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#611520] text-white text-sm font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <span>Start Free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Mobile Theme Toggle, Quick Start Free & Menu Toggle */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <ThemeToggleButton variant="compact" />
            <Link
              to={buildLoginRedirectUrl('/dashboard')}
              state={{ from: '/dashboard' }}
              onMouseEnter={() => prefetchRoute('/login')}
              onFocus={() => prefetchRoute('/login')}
              onClick={() => persistPendingAuthRedirect('/dashboard')}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#7B1E2B] text-white text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <span>Start Free</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-10 h-11 rounded-xl text-[#7B1E2B] dark:text-[#F5B51F] hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] transition-colors cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div
            role="region"
            aria-label="Mobile navigation menu"
            className="md:hidden bg-white dark:bg-[#18191E] border-t border-[#EDE3D4] dark:border-[#2A2C34] px-4 py-4 space-y-2 shadow-lg"
          >
            <nav className="flex flex-col space-y-1">
              {PUBLIC_NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.hash}
                  onClick={(e) => handleSectionNavigation(e, item.hash)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] hover:text-[#7B1E2B] dark:hover:text-[#F5B51F] min-h-[44px] flex items-center"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/announcements"
                onMouseEnter={() => prefetchRoute('/announcements')}
                onFocus={() => prefetchRoute('/announcements')}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] hover:text-[#7B1E2B] dark:hover:text-[#F5B51F] min-h-[44px] flex items-center"
              >
                Announcements
              </Link>
              <a
                href={siteSettings.officialLinks.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#087443] dark:text-emerald-400 hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] min-h-[44px] flex items-center justify-between"
              >
                <span>Official SAU Website</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </nav>

            <div className="pt-2 border-t border-[#EDE3D4] dark:border-[#2A2C34] grid grid-cols-2 gap-2.5">
              <Link
                to="/login"
                onMouseEnter={() => prefetchRoute('/login')}
                onFocus={() => prefetchRoute('/login')}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#7B1E2B]/30 dark:border-[#C9A45C]/40 text-center text-sm font-semibold text-[#7B1E2B] dark:text-[#F5C16C] hover:bg-[#FFF8EF] dark:hover:bg-[#22242B] flex items-center justify-center"
              >
                Login
              </Link>
              <Link
                to={buildLoginRedirectUrl('/dashboard')}
                state={{ from: '/dashboard' }}
                onMouseEnter={() => prefetchRoute('/login')}
                onFocus={() => prefetchRoute('/login')}
                onClick={() => {
                  persistPendingAuthRedirect('/dashboard');
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#7B1E2B] text-white text-center text-sm font-semibold hover:bg-[#611520] flex items-center justify-center gap-1.5"
              >
                <span>Start Free</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Deep Green Public Footer */}
      {showFooter && (
        <footer className="bg-[#087443] text-white">
          <div className="bg-gradient-to-b from-[#087443] to-[#065833]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
              {/* Brand Intro */}
              <div className="space-y-3 lg:col-span-1">
                <BrandLogo inverted showTagline />
                <p className="text-sm text-[#F7F1E7]/90 leading-relaxed pt-1">
                  {siteSettings.footerDescription}
                </p>
              </div>

              {/* Navigation Links */}
              <div>
                <h3 className="font-display font-semibold text-base text-[#F5B51F] mb-3.5">
                  Navigation
                </h3>
                <ul className="space-y-2.5 text-sm text-[#F7F1E7]/90">
                  <li>
                    <a
                      href="#top"
                      onClick={(e) => handleSectionNavigation(e, '#top')}
                      className="hover:text-[#F5B51F] transition-colors"
                    >
                      Home
                    </a>
                  </li>
                  <li>
                    <a
                      href="#what-you-get"
                      onClick={(e) => handleSectionNavigation(e, '#what-you-get')}
                      className="hover:text-[#F5B51F] transition-colors"
                    >
                      What You Get
                    </a>
                  </li>
                  <li>
                    <a
                      href="#features"
                      onClick={(e) => handleSectionNavigation(e, '#features')}
                      className="hover:text-[#F5B51F] transition-colors"
                    >
                      Features
                    </a>
                  </li>
                  <li>
                    <a
                      href="#about-us"
                      onClick={(e) => handleSectionNavigation(e, '#about-us')}
                      className="hover:text-[#F5B51F] transition-colors"
                    >
                      About Us
                    </a>
                  </li>
                </ul>
              </div>

              {/* Student Portal */}
              <div>
                <h3 className="font-display font-semibold text-base text-[#F5B51F] mb-3.5">
                  Student Access
                </h3>
                <ul className="space-y-2.5 text-sm text-[#F7F1E7]/90">
                  <li>
                    <Link to="/login" className="hover:text-[#F5B51F] transition-colors">
                      Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-[#F5B51F] transition-colors">
                      Create Free Account
                    </Link>
                  </li>
                  <li>
                    <Link to="/announcements" className="hover:text-[#F5B51F] transition-colors">
                      Admission Announcements
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Official SAU Links & Disclaimer */}
              <div className="space-y-3">
                <h3 className="font-display font-semibold text-base text-[#F5B51F] mb-3.5">
                  Official University Links
                </h3>
                <ul className="space-y-2.5 text-sm text-[#F7F1E7]/90">
                  <li>
                    <a
                      href={siteSettings.officialLinks.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B51F] transition-colors"
                    >
                      <span>Official SAU Website</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={siteSettings.officialLinks.admissionsInfoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B51F] transition-colors"
                    >
                      <span>Admissions Information</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={siteSettings.officialLinks.admissionPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B51F] transition-colors"
                    >
                      <span>Official Admission Portal</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </li>
                </ul>
                <p className="text-xs text-[#F7F1E7]/80 leading-relaxed pt-2 border-t border-white/15">
                  {siteSettings.footerDisclaimer}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-[#044125] border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F7F1E7]/85">
              <span>
                © {new Date().getFullYear()} SAU TAYARI. All rights reserved.
              </span>
              <span>Prepare Smart. Practice Better. Achieve More.</span>
            </div>
          </div>
        </footer>
      )}
      {/* Right-Side Floating Stack: WhatsApp Channel (top) + Glowing SAU Mentor Robot (below) */}
      <FloatingRightActions hasMobileBottomNav={false} />
    </div>
  );
}
