import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserPen,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import {
  clearAllLocalTestDrafts,
  countLocalTestDrafts,
  getInitials,
} from '../utils/mobileStats';
import { UnauthenticatedGuardCard } from '../components/CampusImage';
import { CurvedHeroBanner } from '../components/CurvedHeroBanner';
import { PublicLayout } from '../components/PublicLayout';

type SettingsSection =
  | 'index'
  | 'profile'
  | 'edit-profile'
  | 'change-password'
  | 'notifications'
  | 'privacy'
  | 'about';

export function SettingsPage({ forcedSection }: { forcedSection?: SettingsSection }) {
  const { section } = useParams<{ section?: string }>();
  const activeSection: SettingsSection =
    forcedSection ||
    (section === 'profile' ||
    section === 'edit-profile' ||
    section === 'change-password' ||
    section === 'notifications' ||
    section === 'privacy' ||
    section === 'about'
      ? section
      : 'index');

  const {
    user,
    authReady,
    notificationPrefs,
    updateNotificationPrefs,
    updateProfileName,
    changePassword,
    refreshUser,
    resendVerificationEmail,
    logout,
  } = useApp();
  const navigate = useNavigate();

  // Logout confirmation dialog state
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Edit Personal Info state
  const [fullNameInput, setFullNameInput] = useState(user?.fullName || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Change Password state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  // Email Verification state
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState('');
  const [verifyErr, setVerifyErr] = useState('');

  // Saved test progress state
  const [localDraftCount, setLocalDraftCount] = useState(() =>
    countLocalTestDrafts(user?.id),
  );
  const [privacyMsg, setPrivacyMsg] = useState('');

  useEffect(() => {
    setLocalDraftCount(countLocalTestDrafts(user?.id));
  }, [user?.id]);

  const handleOpenEditProfile = () => {
    setFullNameInput(user?.fullName || '');
    setProfileMsg('');
    setProfileErr('');
    navigate('/settings/edit-profile');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    const clean = fullNameInput.trim();
    if (clean.length < 2) {
      setProfileErr('Full name must be at least 2 characters.');
      return;
    }
    setProfileBusy(true);
    try {
      await updateProfileName(clean);
      setProfileMsg('Your personal information has been saved to your account.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (!currentPw) {
      setPwErr('Please enter your current password.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwErr('Your new passwords do not match.');
      return;
    }
    if (newPw.length < 6) {
      setPwErr('Your new password must meet the minimum length requirement.');
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg('Your password has been updated successfully.');
    } catch (err) {
      setPwErr(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to update your password. Please try again.',
      );
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg('');
    setVerifyErr('');
    try {
      await resendVerificationEmail();
      setVerifyMsg(
        'Verification email sent! Please open the link in your inbox, then click "Refresh Status".',
      );
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg('');
    setVerifyErr('');
    try {
      const updated = await refreshUser();
      setVerifyMsg(
        updated?.emailVerified
          ? 'Your email address is verified.'
          : 'Email verification is still pending. Please check your inbox and spam folder.',
      );
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Unable to refresh status.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleClearDrafts = () => {
    const removed = clearAllLocalTestDrafts(user?.id);
    setLocalDraftCount(countLocalTestDrafts(user?.id));
    setPrivacyMsg(
      removed > 0
        ? `Cleared saved progress for ${removed} unfinished test${removed === 1 ? '' : 's'} on this device.`
        : 'No saved test progress found on this device.',
    );
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      navigate('/');
    } finally {
      setLoggingOut(false);
    }
  };

  // Inner Views Helper
  if (activeSection === 'about') {
    if (!authReady) {
      return (
        <PublicLayout showFooter={false}>
          <div className="max-w-2xl mx-auto px-3.5 sm:px-6 pt-4">
            <div
              aria-busy="true"
              aria-label="Checking account access"
              className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 sm:p-8 space-y-4 animate-pulse"
            >
              <div className="h-6 w-48 rounded-lg bg-[#EFE6D8] dark:bg-[#262830]" />
              <div className="h-4 w-72 rounded-lg bg-[#F5EFE4] dark:bg-[#20222A]" />
            </div>
          </div>
        </PublicLayout>
      );
    }
    return isActiveAuthenticatedStudent(user) ? (
      <Navigate to="/about" replace />
    ) : (
      <Navigate to="/login" state={{ from: '/about' }} replace />
    );
  }

  if (activeSection !== 'index') {
    const requiresAuth = activeSection !== 'notifications';

    return (
      <PublicLayout showFooter={false}>
        <div className="max-w-2xl mx-auto px-3.5 sm:px-6 pt-4 space-y-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Settings</span>
            </button>
          </div>

          {!authReady && requiresAuth ? (
            <div
              aria-busy="true"
              aria-label="Loading settings"
              className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 sm:p-8 space-y-4 animate-pulse"
            >
              <div className="h-6 w-48 rounded-lg bg-[#EFE6D8] dark:bg-[#262830]" />
              <div className="h-4 w-72 rounded-lg bg-[#F5EFE4] dark:bg-[#20222A]" />
              <div className="h-24 w-full rounded-2xl bg-[#F5EFE4] dark:bg-[#20222A]" />
            </div>
          ) : requiresAuth && !user ? (
            <UnauthenticatedGuardCard />
          ) : activeSection === 'profile' && user ? (
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-7 shadow-xs space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-15 h-15 rounded-full bg-[#702B32] text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
                  {getInitials(user.fullName)}
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
                    {user.fullName}
                  </h1>
                  <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] truncate">{user.email}</p>
                </div>
              </div>

              <dl className="divide-y divide-[#F0EAE0] dark:divide-[#2E3036] text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#252525]/65 dark:text-[#B8B2A6]">Account Role</dt>
                  <dd className="font-semibold capitalize text-[#252525] dark:text-[#F4EFE6]">{user.role}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#252525]/65 dark:text-[#B8B2A6]">Account Status</dt>
                  <dd className="font-semibold text-[#1F5E3B] dark:text-[#5FD09A] capitalize">{user.status}</dd>
                </div>
                <div className="py-3 flex flex-wrap justify-between items-center gap-2">
                  <dt className="text-[#252525]/65 dark:text-[#B8B2A6]">Email Verification</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    {user.emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-[#1F5E3B] dark:text-[#5FD09A] font-semibold">
                        <CheckCircle2 className="w-4 h-4" /> Verified
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleSendVerification}
                          disabled={verifyBusy}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#F5B51F]/50 text-xs font-semibold text-[#702B32] dark:text-[#F8CC58] cursor-pointer disabled:opacity-60"
                        >
                          <MailCheck className="w-3.5 h-3.5" />
                          <span>Send Verification Email</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRefreshVerification}
                          disabled={verifyBusy}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Refresh Status</span>
                        </button>
                      </>
                    )}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#252525]/65 dark:text-[#B8B2A6]">Member Since</dt>
                  <dd className="tabular-nums text-[#252525] dark:text-[#F4EFE6]">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              {verifyErr && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                  {verifyErr}
                </div>
              )}
              {verifyMsg && (
                <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#F5B51F]/40 px-4 py-3 text-sm text-[#252525] dark:text-[#F4EFE6]">
                  {verifyMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleOpenEditProfile}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer"
                >
                  Edit Personal Information
                </button>
                <Link
                  to="/my-results"
                  className="inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#1F5E3B] dark:text-[#5FD09A] hover:bg-[#FAF6EE] dark:hover:bg-[#202228]"
                >
                  View My Results
                </Link>
              </div>
            </section>
          ) : activeSection === 'edit-profile' && user ? (
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-7 shadow-xs space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Edit Personal Information
                </h1>
                <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                  Update the display name shown on your dashboard and downloadable PDF scorecards.
                </p>
              </div>

              {profileErr && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
                >
                  {profileErr}
                </div>
              )}
              {profileMsg && (
                <div
                  role="status"
                  className="rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#1F5E3B]/30 dark:border-[#5FD09A]/35 px-4 py-3 text-sm text-[#113A22] dark:text-[#A7F3D0]"
                >
                  {profileMsg}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label
                    htmlFor="edit-fullname"
                    className="block text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="edit-fullname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-email-readonly"
                    className="block text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5"
                  >
                    Registered Email
                  </label>
                  <input
                    id="edit-email-readonly"
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#F5F2EB] dark:bg-[#202228] text-sm text-[#252525]/65 dark:text-[#B8B2A6] cursor-not-allowed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={profileBusy}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 cursor-pointer"
                  >
                    {profileBusy ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </section>
          ) : activeSection === 'change-password' && user ? (
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-7 shadow-xs space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Change Your Password
                </h1>
                <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                  Enter your current password and choose a new password to update your account credentials.
                </p>
              </div>

              {pwErr && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
                >
                  {pwErr}
                </div>
              )}
              {pwMsg && (
                <div
                  role="status"
                  className="rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#1F5E3B]/30 dark:border-[#5FD09A]/35 px-4 py-3 text-sm text-[#113A22] dark:text-[#A7F3D0]"
                >
                  {pwMsg}
                </div>
              )}

              <form onSubmit={handleSavePassword} className="space-y-4">
                <div>
                  <label
                    htmlFor="cp-current"
                    className="block text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      id="cp-current"
                      type={showPw ? 'text' : 'password'}
                      required
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      placeholder="Enter your current password"
                      className="w-full min-h-[46px] pl-4 pr-11 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#252525]/55 dark:text-[#B8B2A6] cursor-pointer"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cp-new"
                    className="block text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5"
                  >
                    New Password
                  </label>
                  <input
                    id="cp-new"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="Create a new password"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cp-confirm"
                    className="block text-sm font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="cp-confirm"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF6EE] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 cursor-pointer"
                  >
                    {pwBusy ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </section>
          ) : activeSection === 'notifications' ? (
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-7 shadow-xs space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Notification Preferences
                </h1>
                <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                  Control which alerts appear in your header notification bell and test reminders.
                </p>
              </div>

              <div className="divide-y divide-[#F0EAE0] dark:divide-[#2E3036]">
                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      Admission & Entry Test Announcements
                    </p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] mt-0.5">
                      Show published SAU notices in the top notification bell panel.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationPrefs.announcementAlerts}
                    aria-label="Toggle announcement alerts"
                    onClick={() =>
                      updateNotificationPrefs({
                        announcementAlerts: !notificationPrefs.announcementAlerts,
                      })
                    }
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      notificationPrefs.announcementAlerts ? 'bg-[#1F5E3B]' : 'bg-[#D1C9BA] dark:bg-[#3A3D47]'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                        notificationPrefs.announcementAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      Important Deadline Highlights
                    </p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] mt-0.5">
                      Include priority admission deadline alerts in your notification feed.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationPrefs.importantDeadlines}
                    aria-label="Toggle important deadline alerts"
                    onClick={() =>
                      updateNotificationPrefs({
                        importantDeadlines: !notificationPrefs.importantDeadlines,
                      })
                    }
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      notificationPrefs.importantDeadlines ? 'bg-[#1F5E3B]' : 'bg-[#D1C9BA] dark:bg-[#3A3D47]'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                        notificationPrefs.importantDeadlines ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      Live Test Timer Warnings
                    </p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] mt-0.5">
                      Highlight low-time countdown warnings during live practice tests.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationPrefs.timerWarnings}
                    aria-label="Toggle live test timer warnings"
                    onClick={() =>
                      updateNotificationPrefs({
                        timerWarnings: !notificationPrefs.timerWarnings,
                      })
                    }
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      notificationPrefs.timerWarnings ? 'bg-[#1F5E3B]' : 'bg-[#D1C9BA] dark:bg-[#3A3D47]'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                        notificationPrefs.timerWarnings ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </section>
          ) : activeSection === 'privacy' && user ? (
            <section className="bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-5 sm:p-7 shadow-xs space-y-5">
              <div className="space-y-1">
                <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                  Privacy &amp; Account Security
                </h1>
                <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                  Manage your account settings and review the measures that help protect your personal information and study activity.
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 space-y-1">
                  <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">Your Data, Protected</p>
                  <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                    Your personal account details, completed test attempts, and score history remain private and accessible only to your signed-in student session.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">Password &amp; Account Access</p>
                    <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                      Update your account password regularly to keep your profile protected.
                    </p>
                  </div>
                  <Link
                    to="/settings/change-password"
                    className="px-3.5 py-2 rounded-xl bg-[#702B32] text-white text-xs font-semibold shrink-0 hover:bg-[#5A2127] transition-colors"
                  >
                    Change Password
                  </Link>
                </div>

                <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">
                      Saved Test Progress ({localDraftCount})
                    </p>
                    <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                      Unfinished test answers remain saved on this device until you submit your test.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearDrafts}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] text-xs font-semibold text-[#C81E2B] dark:text-red-300 hover:bg-red-50/70 dark:hover:bg-red-950/40 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Saved Progress</span>
                  </button>
                </div>

                {privacyMsg && (
                  <div className="rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#1F5E3B]/30 dark:border-[#5FD09A]/35 px-4 py-3 text-xs font-medium text-[#113A22] dark:text-[#A7F3D0]">
                    {privacyMsg}
                  </div>
                )}
              </div>
            </section>
          ) : null}
        </div>
      </PublicLayout>
    );
  }

  // Main /settings page
  const settingsMenu = [
    {
      id: 'my-profile',
      title: 'My Profile',
      description: 'View your registered student details & verification status',
      icon: UserIcon,
      iconBg: 'bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE]',
      to: user ? '/settings/profile' : '/login',
    },
    {
      id: 'edit-personal',
      title: 'Edit Personal Information',
      description: 'Update your display name shown on scorecards',
      icon: UserPen,
      iconBg: 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0]',
      to: user ? '/settings/edit-profile' : '/login',
    },
    {
      id: 'change-password',
      title: 'Change Password',
      description: 'Update your account password to keep your profile secure',
      icon: Lock,
      iconBg: 'bg-[#FDF1D6] dark:bg-[#F5B51F]/20 text-[#B47800] dark:text-[#F8CC58]',
      to: user ? '/settings/change-password' : '/login',
    },
    {
      id: 'notifications',
      title: 'Notifications',
      description: notificationPrefs.announcementAlerts
        ? 'Announcement & deadline alerts enabled'
        : 'Announcement alerts paused',
      icon: Bell,
      iconBg: 'bg-[#E5F1E9] dark:bg-[#087443]/25 text-[#1F5E3B] dark:text-[#7CE4B0]',
      to: '/settings/notifications',
      hasToggle: true,
    },
    {
      id: 'privacy',
      title: 'Privacy & Account Security',
      description: 'Account privacy, password access, and saved test progress',
      icon: ShieldCheck,
      iconBg: 'bg-[#F8E9EC] dark:bg-[#7B1E2B]/30 text-[#702B32] dark:text-[#F5A3AE]',
      to: user ? '/settings/privacy' : '/login',
    },
    ...(isActiveAuthenticatedStudent(user)
      ? [
          {
            id: 'about',
            title: 'About SAU Tayari',
            description: 'Platform mission, story, features & founder profile',
            icon: Info,
            iconBg: 'bg-[#E5F1E9] dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#5EEAD4]',
            to: '/about',
          },
        ]
      : []),
  ];

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 space-y-5">
        {/* Curved Maroon & Green Hero Banner */}
        <CurvedHeroBanner
          titleLeading="Settings"
          titleHighlight=""
          subtitle="Manage your account and preferences."
          icon={<Settings className="w-5 h-5" />}
          showCampusImage={false}
          showGoldUnderline
        />

        {/* Profile Card */}
        {user ? (
          <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-13 h-13 rounded-full bg-[#702B32] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#252525] dark:text-[#F4EFE6] truncate">
                  {user.fullName}
                </h2>
                <p className="text-xs sm:text-sm text-[#252525]/65 dark:text-[#B8B2A6] truncate">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenEditProfile}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] shrink-0 cursor-pointer"
            >
              Edit Profile
            </button>
          </section>
        ) : (
          <section className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                Sign in to manage your student account
              </h2>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                Access your profile, password settings, and saved test results.
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </Link>
          </section>
        )}

        {/* Settings Menu Cards */}
        <section aria-label="Settings menu" className="space-y-2.5">
          {settingsMenu.map((item) => {
            const Icon = item.icon;
            if (item.hasToggle) {
              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] px-4 py-3.5 shadow-xs flex items-center justify-between gap-3 hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50 transition-colors"
                >
                  <Link to={item.to} className="flex items-center gap-3.5 flex-1 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">{item.title}</p>
                      <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">{item.description}</p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notificationPrefs.announcementAlerts}
                      aria-label="Toggle announcement notifications"
                      onClick={() =>
                        updateNotificationPrefs({
                          announcementAlerts: !notificationPrefs.announcementAlerts,
                        })
                      }
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                        notificationPrefs.announcementAlerts ? 'bg-[#1F5E3B]' : 'bg-[#D1C9BA] dark:bg-[#3A3D47]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                          notificationPrefs.announcementAlerts ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <Link
                      to={item.to}
                      aria-label="Open Notification Preferences"
                      className="p-1 text-[#252525]/45 dark:text-[#B8B2A6] hover:text-[#702B32] dark:hover:text-[#F08A98]"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </Link>
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={item.id}
                to={item.to}
                className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] px-4 py-3.5 shadow-xs flex items-center justify-between gap-3 hover:border-[#C9A45C] dark:hover:border-[#F5B51F]/50 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">{item.title}</p>
                    <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">{item.description}</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#252525]/45 dark:text-[#B8B2A6] shrink-0" />
              </Link>
            );
          })}

          {user && (
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="w-full bg-white dark:bg-[#18191E] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] px-4 py-3.5 shadow-xs flex items-center justify-between gap-3 hover:border-[#C81E2B]/40 dark:hover:border-red-700/60 hover:bg-red-50/30 dark:hover:bg-red-950/30 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FCEEEE] dark:bg-red-950/50 text-[#C81E2B] dark:text-red-300 flex items-center justify-center shrink-0">
                  <LogOut className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#C81E2B] dark:text-red-300">Logout</p>
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6] truncate">
                    Sign out of your SAU Tayari account
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#C81E2B]/60 dark:text-red-400/70 shrink-0" />
            </button>
          )}
        </section>
      </div>

      {/* Logout Confirmation Dialog */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-logout-title"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#18191E] rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FCEEEE] dark:bg-red-950/50 text-[#C81E2B] dark:text-red-300 flex items-center justify-center">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 id="settings-logout-title" className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
                Confirm Logout
              </h2>
              <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6]">
                Are you sure you want to log out from your SAU Tayari student account?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] cursor-pointer"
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
    </PublicLayout>
  );
}
