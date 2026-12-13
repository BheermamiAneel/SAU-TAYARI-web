import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatAnnouncementDateTime,
  getAnnouncementDisplayBody,
  isCustomAnnouncement,
} from '../shared/announcements';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import {
  buildDrawerPrimaryItems,
  type DrawerNavIconKey,
} from '../shared/studentNavigation';
import { getInitials } from '../utils/mobileStats';
import { prefetchRoute } from '../lib/routePrefetch';
import { BrandLogo } from './BrandLogo';
import { FloatingRightActions } from './FloatingRightActions';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AppShellProps {
  children: React.ReactNode;
  showFooter?: boolean;
}

export function AppShell({ children, showFooter = false }: AppShellProps) {
  const {
    user,
    isAdmin,
    announcements,
    unreadAnnouncementsCount,
    isAnnouncementRead,
    markAnnouncementRead,
    markAllAnnouncementsRead,
    notificationPrefs,
    siteSettings,
    logout,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close menus on route navigation
  useEffect(() => {
    setDrawerOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname, location.search]);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const visibleAnnouncements = useMemo(() => {
    if (!notificationPrefs.announcementAlerts) return [];
    return notificationPrefs.importantDeadlines
      ? announcements
      : announcements.filter((a) => !a.isImportant);
  }, [announcements, notificationPrefs.announcementAlerts, notificationPrefs.importantDeadlines]);

  const showVerifyAccountAlert = Boolean(user && !user.emailVerified);
  const badgeUnreadCount = unreadAnnouncementsCount + (showVerifyAccountAlert ? 1 : 0);

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      setDrawerOpen(false);
      setProfileMenuOpen(false);
      navigate('/');
    } finally {
      setLoggingOut(false);
    }
  };

  const currentTestKindParam = new URLSearchParams(location.search).get('kind');

  // Primary Navigation Items (desktop header; mobile uses hamburger menu drawer)
  const primaryNavItems = [
    {
      key: 'home',
      label: 'Home',
      to: '/dashboard',
      icon: Home,
      isActive: location.pathname === '/dashboard' || location.pathname === '/',
    },
    {
      key: 'mock-tests',
      label: 'Mock Tests',
      to: '/mock-tests',
      icon: ClipboardCheck,
      isActive:
        location.pathname.startsWith('/mock-tests') ||
        (location.pathname.startsWith('/test/') &&
          currentTestKindParam !== 'past_paper' &&
          currentTestKindParam !== 'expected_paper'),
    },
    {
      key: 'results',
      label: 'Results',
      to: '/my-results',
      icon: BarChart3,
      isActive:
        location.pathname.startsWith('/my-results') ||
        location.pathname.startsWith('/results/'),
    },
    {
      key: 'past-papers',
      label: 'Past Papers',
      to: '/past-papers',
      icon: BookOpen,
      isActive:
        location.pathname.startsWith('/past-papers') ||
        (location.pathname.startsWith('/test/') && currentTestKindParam === 'past_paper'),
    },
    {
      key: 'settings',
      label: 'Settings',
      to: '/settings',
      icon: Settings,
      isActive:
        location.pathname.startsWith('/settings') || location.pathname === '/profile',
    },
  ];

  const activeStudent = isActiveAuthenticatedStudent(user);

  const drawerIconMap: Record<DrawerNavIconKey, typeof Home> = {
    home: Home,
    mock_tests: ClipboardCheck,
    past_papers: BookOpen,
    expected_papers: Sparkles,
    study_materials: FileText,
    learning_insights: BarChart3,
    results: BarChart3,
    about: Info,
    settings: Settings,
    profile: UserIcon,
  };

  // Exact Drawer Items for authenticated student navigation
  const drawerPrimaryItems = buildDrawerPrimaryItems({
    activeStudent,
    hasUser: Boolean(user),
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8EF] text-[#252525] dark:bg-[#111214] dark:text-[#F4EFE6]">
      {/* Common Mobile + Desktop Header (Zero Android Status Bar) */}
      <header className="sticky top-0 z-40 bg-[#FFFCF7]/98 dark:bg-[#16171C]/98 border-b border-[#EAE2D3] dark:border-[#2A2C34] shadow-[0_2px_10px_rgba(37,37,37,0.04)]">
        <div className="max-w-6xl mx-auto px-2 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-2">
          {/* Left: Hamburger + Brand Logo & Tagline */}
          <div className="flex items-center gap-1 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center w-10 sm:w-11 h-11 rounded-xl text-[#702B32] dark:text-[#F5B51F] hover:bg-[#F3EBE0] dark:hover:bg-[#24262D] transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-5.5 h-5.5 sm:w-6 sm:h-6" />
            </button>

            <Link
              to="/dashboard"
              className="min-w-0 focus-visible:outline-2 focus-visible:outline-[#702B32] dark:focus-visible:outline-[#F5B51F] rounded-lg"
            >
              <BrandLogo compact showTagline />
            </Link>
          </div>

          {/* Center Desktop Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-3.5 xl:gap-5">
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                onMouseEnter={() => prefetchRoute(item.to)}
                onFocus={() => prefetchRoute(item.to)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                  item.isActive
                    ? 'text-[#702B32] dark:text-[#F5B51F] border-[#702B32] dark:border-[#F5B51F] font-semibold'
                    : 'text-[#252525]/80 dark:text-[#D9D3C7] border-transparent hover:text-[#702B32] dark:hover:text-[#F5B51F] hover:border-[#C9A45C]'
                }`}
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/expected-papers"
              onMouseEnter={() => prefetchRoute('/expected-papers')}
              onFocus={() => prefetchRoute('/expected-papers')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                location.pathname.startsWith('/expected-papers') ||
                (location.pathname.startsWith('/test/') && currentTestKindParam === 'expected_paper')
                  ? 'text-[#702B32] dark:text-[#F5B51F] border-[#702B32] dark:border-[#F5B51F] font-semibold'
                  : 'text-[#252525]/80 dark:text-[#D9D3C7] border-transparent hover:text-[#702B32] dark:hover:text-[#F5B51F] hover:border-[#C9A45C]'
              }`}
            >
              Expected Papers
            </NavLink>
            <NavLink
              to="/notes"
              onMouseEnter={() => prefetchRoute('/notes')}
              onFocus={() => prefetchRoute('/notes')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                location.pathname.startsWith('/notes')
                  ? 'text-[#702B32] dark:text-[#F5B51F] border-[#702B32] dark:border-[#F5B51F] font-semibold'
                  : 'text-[#252525]/80 dark:text-[#D9D3C7] border-transparent hover:text-[#702B32] dark:hover:text-[#F5B51F] hover:border-[#C9A45C]'
              }`}
            >
              Study Materials
            </NavLink>
          </nav>

          {/* Right: Admin Dashboard Link + Theme Toggle + Notification Bell + Profile Avatar */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {isAdmin && (
              <Link
                to="/admin"
                onMouseEnter={() => prefetchRoute('/admin')}
                onFocus={() => prefetchRoute('/admin')}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F5E3B] text-white text-xs font-semibold hover:bg-[#16472C] transition-colors shrink-0 mr-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </Link>
            )}

            <ThemeToggleButton variant="compact" />

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((v) => !v);
                }}
                aria-label={`Notifications${badgeUnreadCount > 0 ? `, ${badgeUnreadCount} unread` : ''}`}
                aria-expanded={notifOpen}
                className="relative inline-flex items-center justify-center w-10 sm:w-11 h-11 rounded-xl text-[#252525] dark:text-[#F4EFE6] hover:bg-[#F3EBE0] dark:hover:bg-[#24262D] transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5 text-[#252525] dark:text-[#F4EFE6]" />
                {badgeUnreadCount > 0 && (
                  <span
                    data-testid="notification-unread-badge"
                    className="absolute top-1.5 right-1 sm:right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C81E2B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs"
                  >
                    {badgeUnreadCount > 99 ? '99+' : badgeUnreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notifications panel"
                  className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-13 sm:w-[400px] bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-2xl z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#702B32] text-white flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Megaphone className="w-4 h-4 text-[#F5B82E] shrink-0" />
                      <span className="font-semibold text-sm truncate">Notifications</span>
                      {unreadAnnouncementsCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-bold tabular-nums">
                          {unreadAnnouncementsCount} unread
                        </span>
                      )}
                    </div>
                    {user && unreadAnnouncementsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllAnnouncementsRead()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-white transition-colors cursor-pointer shrink-0"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark All as Read</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-[65vh] sm:max-h-96 overflow-y-auto divide-y divide-[#F0EAE0] dark:divide-[#2A2C34]">
                    {showVerifyAccountAlert && (
                      <Link
                        to="/settings/profile"
                        onClick={() => setNotifOpen(false)}
                        className="block px-4 py-3 bg-[#FFF5EB] dark:bg-[#271F1E] hover:bg-[#FCECD9] dark:hover:bg-[#312625] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#C81E2B] dark:text-red-300">
                            Account Action Required
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                          Verify Your Email Address
                        </p>
                        <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                          Open Settings -&gt; My Profile to send or refresh your verification status.
                        </p>
                      </Link>
                    )}

                    {visibleAnnouncements.length === 0 && !showVerifyAccountAlert ? (
                      <div className="p-6 text-center space-y-1.5">
                        <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                          No Announcements Yet
                        </p>
                        <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                          {notificationPrefs.announcementAlerts
                            ? 'Published SAU announcements and updates will appear here.'
                            : 'Announcement alerts are paused in your Notification Settings.'}
                        </p>
                      </div>
                    ) : (
                      visibleAnnouncements.map((ann) => {
                        const isRead = isAnnouncementRead(ann);
                        const custom = isCustomAnnouncement(ann);
                        const fullText = getAnnouncementDisplayBody(ann);
                        const formattedDateTime = formatAnnouncementDateTime(ann);

                        return (
                          <div
                            key={ann.id}
                            className={`px-4 py-3.5 transition-colors space-y-2 ${
                              isRead
                                ? 'bg-white dark:bg-[#18191E]'
                                : 'bg-[#FFF8EF]/85 dark:bg-[#221E22]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {!isRead && (
                                  <span
                                    aria-label="Unread"
                                    className="w-2 h-2 rounded-full bg-[#C81E2B] shrink-0"
                                  />
                                )}
                                <span
                                  className={`text-[11px] font-semibold truncate ${
                                    ann.isImportant
                                      ? 'text-[#C81E2B] dark:text-red-300'
                                      : 'text-[#1F5E3B] dark:text-emerald-400'
                                  }`}
                                >
                                  {custom
                                    ? 'Announcement'
                                    : ann.isImportant
                                      ? 'Important Update'
                                      : ann.category}
                                </span>
                              </div>

                              {formattedDateTime && (
                                <span className="text-[11px] text-[#252525]/60 dark:text-[#B8B2A6] tabular-nums inline-flex items-center gap-1 shrink-0">
                                  <Calendar className="w-3 h-3" />
                                  {formattedDateTime}
                                </span>
                              )}
                            </div>

                            {!custom && ann.title && (
                              <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                                {ann.title}
                              </p>
                            )}

                            <p className="text-xs sm:text-[13px] text-[#252525]/85 dark:text-[#E2DDD2] whitespace-pre-line break-words leading-relaxed">
                              {fullText}
                            </p>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <Link
                                to={`/announcements/${ann.id}`}
                                onClick={() => {
                                  if (!isRead) {
                                    void markAnnouncementRead(ann.id);
                                  }
                                  setNotifOpen(false);
                                }}
                                className="text-[11px] font-semibold text-[#702B32] dark:text-[#F5C16C] hover:underline"
                              >
                                Open Details
                              </Link>

                              {user && (
                                isRead ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F5E3B] dark:text-emerald-400">
                                    <Check className="w-3 h-3" />
                                    <span>Read</span>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void markAnnouncementRead(ann.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#702B32]/10 dark:bg-[#702B32]/30 text-[#702B32] dark:text-[#F5C16C] hover:bg-[#702B32]/20 dark:hover:bg-[#702B32]/45 text-[11px] font-semibold transition-colors cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Mark as Read</span>
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="px-4 py-2.5 bg-[#FAF6EE] dark:bg-[#1E2027] border-t border-[#EAE2D3] dark:border-[#2E3036] flex items-center justify-between text-xs font-semibold">
                    <Link
                      to="/announcements"
                      onMouseEnter={() => prefetchRoute('/announcements')}
                      onFocus={() => prefetchRoute('/announcements')}
                      onClick={() => setNotifOpen(false)}
                      className="text-[#702B32] dark:text-[#F5C16C] hover:underline"
                    >
                      View All Announcements
                    </Link>
                    <Link
                      to="/settings/notifications"
                      onMouseEnter={() => prefetchRoute('/settings/notifications')}
                      onFocus={() => prefetchRoute('/settings/notifications')}
                      onClick={() => setNotifOpen(false)}
                      className="text-[#1F5E3B] dark:text-emerald-400 hover:underline"
                    >
                      Preferences
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Student Profile Avatar + Small Dropdown Arrow */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((v) => !v);
                }}
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                className="inline-flex items-center gap-0.5 sm:gap-1 pl-0.5 pr-1 sm:pl-1 sm:pr-1.5 py-1 min-h-[44px] rounded-full hover:bg-[#F3EBE0] dark:hover:bg-[#24262D] transition-colors cursor-pointer"
              >
                <span className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-full bg-[#702B32] text-white text-xs font-bold flex items-center justify-center shadow-xs shrink-0">
                  {user ? getInitials(user.fullName) : <UserIcon className="w-4 h-4" />}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#252525]/70 dark:text-[#B8B2A6] transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Profile dropdown"
                  className="absolute right-0 top-13 w-60 bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] shadow-xl z-50 overflow-hidden py-1.5"
                >
                  {user ? (
                    <>
                      <div className="px-4 py-2.5 border-b border-[#F0EAE0] dark:border-[#2A2C34]">
                        <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
                          {user.fullName}
                        </p>
                        <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                          {user.email}
                        </p>
                      </div>
                      <Link
                        to="/settings/profile"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                      >
                        <UserIcon className="w-4 h-4 text-[#702B32] dark:text-[#F5C16C]" />
                        <span>My Profile</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                      >
                        <Settings className="w-4 h-4 text-[#1F5E3B] dark:text-emerald-400" />
                        <span>Account Settings</span>
                      </Link>
                      {activeStudent && (
                        <Link
                          to="/about"
                          role="menuitem"
                          onMouseEnter={() => prefetchRoute('/about')}
                          onFocus={() => prefetchRoute('/about')}
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                        >
                          <Info className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                          <span>About SAU Tayari</span>
                        </Link>
                      )}
                      {isAdmin && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#1F5E3B] dark:text-emerald-400 hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>Admin Dashboard</span>
                        </Link>
                      )}
                      <div className="my-1 border-t border-[#F0EAE0] dark:border-[#2A2C34]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setLogoutModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#C81E2B] dark:text-red-400 hover:bg-red-50/60 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="px-4 py-2.5 border-b border-[#F0EAE0] dark:border-[#2A2C34]">
                        <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                          Student Account
                        </p>
                        <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                          Sign in to track test results
                        </p>
                      </div>
                      <Link
                        to="/login"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#702B32] dark:text-[#F5C16C] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Login</span>
                      </Link>
                      <Link
                        to="/register"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F5E3B] dark:text-emerald-400 hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
                      >
                        <UserIcon className="w-4 h-4" />
                        <span>Register Account</span>
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Slide-out Left Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#18191E] shadow-2xl flex flex-col border-r border-[#EAE2D3] dark:border-[#2E3036]">
            <div className="px-4 py-4 bg-[#702B32] text-white flex items-center justify-between">
              <Link to="/" onClick={() => setDrawerOpen(false)}>
                <BrandLogo compact showTagline inverted />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user && (
              <div className="px-4 py-3 bg-[#FAF6EE] dark:bg-[#202228] border-b border-[#EAE2D3] dark:border-[#2E3036] flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#702B32] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(user.fullName)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
                    {user.fullName}
                  </p>
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                    {user.email}
                  </p>
                </div>
              </div>
            )}

            <nav aria-label="Slide-out drawer navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
              {drawerPrimaryItems.map((item) => {
                const Icon = drawerIconMap[item.iconKey];
                const active = item.isStaticDocument
                  ? false
                  : item.to === '/dashboard'
                    ? location.pathname === '/dashboard' || location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                const itemClassName = `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium min-h-[44px] transition-colors ${
                  active
                    ? 'bg-[#F7EBE6] dark:bg-[#2C1F24] text-[#702B32] dark:text-[#F5B51F] font-semibold'
                    : 'text-[#252525] dark:text-[#E7E2D8] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]'
                }`;
                const iconClassName = `w-4 h-4 shrink-0 ${
                  active
                    ? 'text-[#702B32] dark:text-[#F5B51F]'
                    : 'text-[#475569] dark:text-[#9CA3AF]'
                }`;

                if (item.isStaticDocument) {
                  return (
                    <a
                      key={item.label}
                      href={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={itemClassName}
                    >
                      <Icon className={iconClassName} />
                      <span>{item.label}</span>
                    </a>
                  );
                }

                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    onMouseEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}
                    onClick={() => setDrawerOpen(false)}
                    className={itemClassName}
                  >
                    <Icon className={iconClassName} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setLogoutModalOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#C81E2B] dark:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/30 min-h-[44px] cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Logout</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  onMouseEnter={() => prefetchRoute('/login')}
                  onFocus={() => prefetchRoute('/login')}
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#702B32] dark:text-[#F5C16C] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B] min-h-[44px]"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Login / Register</span>
                </Link>
              )}

              <div className="my-2 border-t border-[#EAE2D3] dark:border-[#2E3036]" />

              <Link
                to="/dashboard"
                onMouseEnter={() => prefetchRoute('/dashboard')}
                onFocus={() => prefetchRoute('/dashboard')}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#252525] dark:text-[#E7E2D8] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B] min-h-[44px]"
              >
                <LayoutDashboard className="w-4 h-4 text-[#1F5E3B] dark:text-emerald-400" />
                <span>Student Dashboard</span>
              </Link>

              <Link
                to="/announcements"
                onMouseEnter={() => prefetchRoute('/announcements')}
                onFocus={() => prefetchRoute('/announcements')}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#252525] dark:text-[#E7E2D8] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B] min-h-[44px]"
              >
                <Megaphone className="w-4 h-4 text-[#702B32] dark:text-[#F5C16C]" />
                <span>Announcements</span>
              </Link>

              <Link
                to="/official-sau"
                onMouseEnter={() => prefetchRoute('/official-sau')}
                onFocus={() => prefetchRoute('/official-sau')}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#252525] dark:text-[#E7E2D8] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B] min-h-[44px]"
              >
                <ExternalLink className="w-4 h-4 text-[#1F5E3B] dark:text-emerald-400" />
                <span>Official SAU Links</span>
              </Link>

              {isAdmin && (
                <Link
                  to="/admin"
                  onMouseEnter={() => prefetchRoute('/admin')}
                  onFocus={() => prefetchRoute('/admin')}
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-[#1F5E3B] text-white min-h-[44px] mt-2"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
            </nav>

            <div className="p-3.5 border-t border-[#EAE2D3] dark:border-[#2E3036] text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">
              SAU Tayari is an independent entry test preparation platform.
            </div>
          </div>

          <button
            type="button"
            aria-label="Dismiss navigation drawer"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Content Area with clean bottom clearance above right-side floating stack */}
      <main className="flex-1 pb-16 sm:pb-20">{children}</main>

      {/* Desktop / Bottom Public Footer */}
      {showFooter && (
        <footer className="bg-[#702B32] text-white mt-8">
          <div className="bg-gradient-to-r from-[#702B32] via-[#5A2127] to-[#1F5E3B]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <div className="space-y-3">
                <BrandLogo inverted showTagline />
                <p className="text-sm text-[#F7F1E7]/90 leading-relaxed">
                  {siteSettings.footerDescription}
                </p>
              </div>

              <div>
                <h3 className="font-display font-semibold text-base text-white mb-3">Quick Links</h3>
                <ul className="space-y-2 text-sm text-[#F7F1E7]/90">
                  <li>
                    <Link to="/" className="hover:text-[#F5B82E] transition-colors">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/mock-tests" className="hover:text-[#F5B82E] transition-colors">
                      Mock Tests
                    </Link>
                  </li>
                  <li>
                    <Link to="/my-results" className="hover:text-[#F5B82E] transition-colors">
                      Results
                    </Link>
                  </li>
                  <li>
                    <Link to="/past-papers" className="hover:text-[#F5B82E] transition-colors">
                      Past Papers
                    </Link>
                  </li>
                  <li>
                    <Link to="/expected-papers" className="hover:text-[#F5B82E] transition-colors">
                      Expected Papers
                    </Link>
                  </li>
                  {activeStudent && (
                    <li>
                      <Link to="/about" className="hover:text-[#F5B82E] transition-colors">
                        About SAU Tayari
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link to="/settings" className="hover:text-[#F5B82E] transition-colors">
                      Settings
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display font-semibold text-base text-white mb-3">
                  Official SAU Links
                </h3>
                <ul className="space-y-2 text-sm text-[#F7F1E7]/90">
                  <li>
                    <a
                      href={siteSettings.officialLinks.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B82E] transition-colors"
                    >
                      <span>Official SAU Website</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={siteSettings.officialLinks.admissionsInfoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B82E] transition-colors"
                    >
                      <span>Admissions Information</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={siteSettings.officialLinks.admissionPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#F5B82E] transition-colors"
                    >
                      <span>Official Admission Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="font-display font-semibold text-base text-white mb-2">
                  Platform Notice
                </h3>
                <div className="rounded-xl bg-black/20 border border-white/15 p-3.5 text-xs text-[#F7F1E7]/90 leading-relaxed">
                  {siteSettings.footerDisclaimer}
                </div>
              </div>
            </div>
          </div>
          <div className="bg-[#4B1A20] border-t border-white/10">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F7F1E7]/80">
              <span>© {new Date().getFullYear()} SAU TAYARI. Independent Student Preparation Platform.</span>
              <span>Sindh Agriculture University, Tandojam Entry Test Prep</span>
            </div>
          </div>
        </footer>
      )}

      {/* Logout Confirmation Dialog */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-dialog-title"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FCEEEE] dark:bg-red-950/50 text-[#C81E2B] dark:text-red-300 flex items-center justify-center">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2
                id="logout-dialog-title"
                className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]"
              >
                Confirm Logout
              </h2>
              <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                Are you sure you want to log out of your SAU Tayari account?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                disabled={loggingOut}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 cursor-pointer"
              >
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Right-Side Floating Stack: WhatsApp Channel (top) + Glowing SAU Mentor Robot (below) */}
      <FloatingRightActions hasMobileBottomNav={false} />
    </div>
  );
}
