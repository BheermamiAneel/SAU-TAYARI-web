import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileUp,
  FolderOpen,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Megaphone,
  Menu,
  PartyPopper,
  Settings,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { ThemeToggleButton } from './ThemeToggleButton';

export type AdminTabKey =
  | 'overview'
  | 'analytics'
  | 'top_scorers'
  | 'test_analytics'
  | 'mock_tests'
  | 'past_papers'
  | 'expected_papers'
  | 'mcq_upload'
  | 'notes'
  | 'students'
  | 'announcements'
  | 'homepage'
  | 'celebrations'
  | 'settings';

interface AdminShellProps {
  activeTab: AdminTabKey;
  onSelectTab: (tab: AdminTabKey) => void;
  children: React.ReactNode;
}

export function AdminShell({ activeTab, onSelectTab, children }: AdminShellProps) {
  const { user, logout } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const items: Array<{ key: AdminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'analytics', label: 'Analytics & Charts', icon: Activity },
    { key: 'top_scorers', label: 'Highest Scorers', icon: Trophy },
    { key: 'test_analytics', label: 'Test Analytics', icon: BarChart3 },
    { key: 'students', label: 'Manage Students', icon: Users },
    { key: 'mock_tests', label: 'Manage Mock Tests', icon: ClipboardCheck },
    { key: 'past_papers', label: 'Manage Past Papers', icon: BookOpen },
    { key: 'expected_papers', label: 'Manage Expected Papers', icon: Sparkles },
    { key: 'mcq_upload', label: 'MCQ Upload', icon: FileUp },
    { key: 'notes', label: 'Notes Manager', icon: FolderOpen },
    { key: 'announcements', label: 'Announcements', icon: Megaphone },
    { key: 'homepage', label: 'Homepage Content', icon: LayoutTemplate },
    { key: 'celebrations', label: 'Celebration Management', icon: PartyPopper },
    { key: 'settings', label: 'Website Settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#294B2D] text-white">
      <div className="p-5 border-b border-white/15 flex items-center justify-between">
        <Link to="/" onClick={() => setDrawerOpen(false)}>
          <BrandLogo compact inverted />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close admin sidebar"
          className="lg:hidden p-2 rounded-lg hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Admin sidebar navigation" className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectTab(item.key);
                setDrawerOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-white text-[#294B2D] font-semibold shadow-xs'
                  : 'text-[#F7F1E7]/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/15 space-y-2">
        <Link
          to="/dashboard"
          className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm text-[#F7F1E7]/85 hover:bg-white/10 transition-colors"
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Student Dashboard</span>
        </Link>
        <Link
          to="/"
          className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm text-[#F7F1E7]/85 hover:bg-white/10 transition-colors"
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>View Public Site</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F7F1E7] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  const activeTitle = items.find((i) => i.key === activeTab)?.label || 'Admin Dashboard';

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] text-[#252525] dark:bg-[#111214] dark:text-[#F4EFE6] transition-colors">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Dismiss admin drawer"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white dark:bg-[#16171C] border-b border-[#E7E0D4] dark:border-[#2A2C34] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E7E0D4] dark:border-[#2E3036] text-[#38633D] dark:text-emerald-400 hover:bg-[#F7F1E7] dark:hover:bg-[#22242B] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
                {activeTitle}
              </h1>
              <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] hidden sm:block">
                SAU Tayari Content & Examination Administration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton />
            <span className="text-xs font-medium text-[#38633D] dark:text-emerald-300 bg-[#F7F1E7] dark:bg-[#202228] px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#2E3036] truncate max-w-[180px] sm:max-w-none">
              Admin · {user?.fullName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
