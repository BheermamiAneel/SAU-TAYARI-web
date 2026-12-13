import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { useApp } from '../context/AppContext';
import { auth } from '../lib/firebase';
import { mapFirebaseErrorMessage } from '../lib/firestoreErrors';
import {
  getVerificationDashboardTarget,
  parseAuthActionParams,
  processEmailVerificationAction,
  sanitizeInternalContinuePath,
  type VerificationActionResult,
} from '../shared/emailVerification';
import { BrandLogo } from '../components/BrandLogo';
import { CampusImage } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';

export function VerifyEmailPage() {
  const {
    user,
    firebaseUser,
    isAdmin,
    authReady,
    refreshUser,
    resendVerificationEmail,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const params = useMemo(() => parseAuthActionParams(location.search), [location.search]);

  const [result, setResult] = useState<VerificationActionResult>({
    status: 'verifying',
    title: 'Verifying Your Email',
    message: 'Please wait while we confirm your verification link...',
  });
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [resendErr, setResendErr] = useState('');
  const [refreshBusy, setRefreshBusy] = useState(false);

  // Optional password-reset mode support in case Firebase Console's shared Action URL points here
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const runVerification = useCallback(async () => {
    setResult({
      status: 'verifying',
      title: 'Verifying Your Email',
      message: 'Please wait while we confirm your verification link...',
    });

    if (params.mode === 'resetPassword' && params.oobCode) {
      try {
        const emailForReset = await verifyPasswordResetCode(auth, params.oobCode);
        setResetEmail(emailForReset);
        setResult({
          status: 'reset_password',
          title: 'Reset Your Password',
          message: `Create a new password for ${emailForReset}.`,
          email: emailForReset,
        });
      } catch (err) {
        const msg = mapFirebaseErrorMessage(err);
        setResult({
          status:
            typeof err === 'object' &&
            err !== null &&
            'code' in err &&
            (err as { code?: string }).code === 'auth/expired-action-code'
              ? 'expired'
              : 'invalid',
          title: 'Password Reset Link Unavailable',
          message: msg,
        });
      }
      return;
    }

    const nextResult = await processEmailVerificationAction({
      params,
      checkCode: (code) => checkActionCode(auth, code),
      applyCode: (code) => applyActionCode(auth, code),
      refreshProfile: () => refreshUser(),
      currentUserEmail: firebaseUser?.email || user?.email || null,
      currentUserVerified: Boolean(firebaseUser?.emailVerified ?? user?.emailVerified),
    });

    setResult(nextResult);
  }, [firebaseUser?.email, firebaseUser?.emailVerified, params, refreshUser, user?.email, user?.emailVerified]);

  useEffect(() => {
    if (!authReady && !params.oobCode) {
      return;
    }
    void runVerification();
  }, [authReady, params.oobCode, runVerification]);

  const handleResend = async () => {
    setResendBusy(true);
    setResendMsg('');
    setResendErr('');
    try {
      await resendVerificationEmail();
      setResendMsg(
        'A fresh verification link has been sent to your email address. Check your inbox and spam folder.',
      );
    } catch (err) {
      setResendErr(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setResendBusy(false);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshBusy(true);
    setResendMsg('');
    setResendErr('');
    try {
      const updated = await refreshUser();
      if (updated?.emailVerified) {
        setResult({
          status: 'success',
          title: 'Email Verified Successfully',
          message:
            'Your email address is verified and synchronized with your SAU Tayari account.',
          email: updated.email,
        });
      } else {
        setResendMsg(
          'Verification is still pending. Please open the verification link in your inbox first, then refresh again.',
        );
      }
    } catch (err) {
      setResendErr(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setRefreshBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendErr('');
    if (newPassword.length < 6) {
      setResendErr('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResendErr('Passwords do not match.');
      return;
    }
    setResetBusy(true);
    try {
      await confirmPasswordReset(auth, params.oobCode, newPassword);
      setResetDone(true);
    } catch (err) {
      setResendErr(mapFirebaseErrorMessage(err));
    } finally {
      setResetBusy(false);
    }
  };

  const defaultTarget = getVerificationDashboardTarget({
    isSignedIn: Boolean(user),
    isAdmin,
  });

  const safeContinuePath =
    typeof window !== 'undefined'
      ? sanitizeInternalContinuePath(params.continueUrl, window.location.origin)
      : null;

  const primaryDestination =
    user && safeContinuePath && !safeContinuePath.startsWith('/verify-email')
      ? safeContinuePath
      : defaultTarget.to;

  const primaryButtonLabel =
    user && safeContinuePath && !safeContinuePath.startsWith('/verify-email')
      ? 'Continue'
      : defaultTarget.label;

  const isPositiveState =
    result.status === 'success' ||
    result.status === 'already_verified' ||
    result.status === 'returned_signed_out';

  const statusBadge = () => {
    switch (result.status) {
      case 'verifying':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/50 text-[#702B32] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
        );
      case 'success':
      case 'already_verified':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#38633D]/30 dark:border-[#5FD09A]/35 text-[#1F5E3B] dark:text-[#7CE4B0] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
        );
      case 'returned_signed_out':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#38633D]/30 dark:border-[#5FD09A]/35 text-[#1F5E3B] dark:text-[#7CE4B0] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
        );
      case 'expired':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#FDF1D6] dark:bg-[#F5B51F]/20 border border-[#C9A45C] dark:border-[#F5B51F]/50 text-[#8C5B00] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
        );
      case 'pending':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/50 text-[#702B32] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
            <MailCheck className="w-7 h-7" />
          </div>
        );
      case 'disabled':
        return (
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[#702B32] dark:text-red-300 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
        );
      case 'reset_password':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/50 text-[#702B32] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
        );
      case 'missing_code':
      case 'network':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#FDF1D6] dark:bg-[#F5B51F]/20 border border-[#C9A45C] dark:border-[#F5B51F]/50 text-[#8C5B00] dark:text-[#F5B51F] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
        );
      case 'invalid':
      case 'error':
      default:
        return (
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[#7B1E2B] dark:text-red-300 flex items-center justify-center mx-auto">
            <XCircle className="w-7 h-7" />
          </div>
        );
    }
  };

  return (
    <PublicLayout>
      <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center py-10 sm:py-14 px-4">
        <div className="absolute inset-0 overflow-hidden">
          <CampusImage className="w-full h-full object-cover opacity-20 dark:opacity-15" />
          <div className="absolute inset-0 bg-[#FAF9F6]/90 dark:bg-[#111214]/90" />
        </div>

        <div className="relative w-full max-w-lg bg-white dark:bg-[#18191E] rounded-3xl border border-[#C9A45C]/60 dark:border-[#2E3036] shadow-lg overflow-hidden">
          {/* Top Academic Accent Ribbon */}
          <div className="h-2 bg-gradient-to-r from-[#702B32] via-[#C9A45C] to-[#38633D]" />

          <div className="p-6 sm:p-8 space-y-6">
            {/* Brand Header */}
            <div className="flex flex-col items-center text-center border-b border-[#EAE2D3] dark:border-[#2E3036] pb-5">
              <BrandLogo />
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38633D] dark:text-[#5FD09A] mt-3">
                Account Email Verification
              </p>
            </div>

            {/* Status Visual & Message */}
            <div className="text-center space-y-3">
              {statusBadge()}

              <h1 className="font-display text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] pt-1">
                {result.status === 'reset_password' && resetDone
                  ? 'Password Updated'
                  : result.title}
              </h1>

              {result.email && result.status !== 'reset_password' && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#C9A45C]/60 dark:border-[#C9A45C]/40 text-xs font-semibold text-[#702B32] dark:text-[#F5B51F]">
                  <span>{result.email}</span>
                </div>
              )}

              <p className="text-sm text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed max-w-md mx-auto">
                {result.status === 'reset_password' && resetDone
                  ? 'Your SAU Tayari password has been reset. You can now sign in with your new password.'
                  : result.message}
              </p>
            </div>

            {resendErr && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 text-center"
              >
                {resendErr}
              </div>
            )}

            {resendMsg && (
              <div
                role="status"
                className="rounded-xl bg-[#E5F1E9] dark:bg-[#087443]/25 border border-[#38633D]/30 dark:border-[#5FD09A]/35 px-4 py-3 text-sm text-[#1F5E3B] dark:text-[#7CE4B0] text-center"
              >
                {resendMsg}
              </div>
            )}

            {/* Password Reset Form (if Firebase Action URL points here for resetPassword) */}
            {result.status === 'reset_password' && !resetDone && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                {resetEmail && (
                  <p className="text-xs text-center text-[#252525]/70 dark:text-[#B8B2A6]">
                    Account: <strong className="text-[#702B32] dark:text-[#F5B51F]">{resetEmail}</strong>
                  </p>
                )}
                <div>
                  <label htmlFor="reset-new-pw" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-pw"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-4 pr-11 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#252525]/55 dark:text-[#B8B2A6] hover:text-[#252525] dark:hover:text-[#F4EFE6] cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-confirm-pw" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-3 rounded-xl bg-[#702B32] text-white font-semibold text-sm hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {resetBusy ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            )}

            {/* Primary & Secondary Action Controls */}
            {result.status !== 'verifying' && (result.status !== 'reset_password' || resetDone) && (
              <div className="space-y-3 pt-1">
                {isPositiveState || resetDone ? (
                  <button
                    type="button"
                    onClick={() => navigate(resetDone ? '/login' : primaryDestination, { replace: true })}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] transition-colors cursor-pointer"
                  >
                    <span>{resetDone ? 'Continue to Login' : primaryButtonLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : result.status === 'pending' && user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleResend()}
                      disabled={resendBusy || refreshBusy}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <MailCheck className="w-4 h-4" />
                      <span>{resendBusy ? 'Sending Email...' : 'Resend Verification Email'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleManualRefresh()}
                      disabled={resendBusy || refreshBusy}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/50 text-sm font-semibold text-[#702B32] dark:text-[#F5B51F] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${refreshBusy ? 'animate-spin' : ''}`} />
                      <span>I&apos;ve Verified — Refresh Status</span>
                    </button>
                  </>
                ) : (
                  <>
                    {user && !user.emailVerified && (
                      <button
                        type="button"
                        onClick={() => void handleResend()}
                        disabled={resendBusy}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <MailCheck className="w-4 h-4" />
                        <span>{resendBusy ? 'Sending Email...' : 'Send New Verification Email'}</span>
                      </button>
                    )}

                    {result.status === 'network' && (
                      <button
                        type="button"
                        onClick={() => void runVerification()}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Retry Verification</span>
                      </button>
                    )}

                    <Link
                      to={user ? defaultTarget.to : '/login'}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FAF6EE] dark:bg-[#202228] border border-[#C9A45C] dark:border-[#C9A45C]/50 text-sm font-semibold text-[#702B32] dark:text-[#F5B51F] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33] transition-colors"
                    >
                      <span>{user ? defaultTarget.label : 'Go to Login'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs font-semibold">
                  {user && !isPositiveState && (
                    <Link to="/settings/profile" className="text-[#38633D] dark:text-[#5FD09A] hover:underline">
                      Profile Settings
                    </Link>
                  )}
                  <Link to="/" className="text-[#252525]/70 dark:text-[#B8B2A6] hover:text-[#702B32] dark:hover:text-[#F5B51F] hover:underline">
                    Back to Home
                  </Link>
                </div>
              </div>
            )}

            {/* Academic Footer Note */}
            <div className="rounded-2xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] px-4 py-3 text-center">
              <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6] leading-relaxed">
                SAU Tayari — Independent Sindh Agriculture University (Tandojam) Entry Test
                Preparation Platform.
              </p>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
