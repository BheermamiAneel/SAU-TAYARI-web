import type { ActionCodeSettings } from 'firebase/auth';
import type { UserPublic } from './types';

export const VERIFICATION_ACTION_PATH = '/verify-email';

export interface AuthActionParams {
  mode: string;
  oobCode: string;
  continueUrl: string;
  returnedFromAction: boolean;
}

export type VerificationViewStatus =
  | 'verifying'
  | 'success'
  | 'already_verified'
  | 'expired'
  | 'invalid'
  | 'disabled'
  | 'network'
  | 'pending'
  | 'returned_signed_out'
  | 'missing_code'
  | 'reset_password'
  | 'error';

export interface VerificationActionResult {
  status: VerificationViewStatus;
  title: string;
  message: string;
  email?: string;
}

export interface ActionCodeInfoLike {
  data?: {
    email?: string | null;
  };
}

function normalizeHttpOrigin(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === 'null') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the safe return URL for Firebase email verification links.
 * Never hardcodes an unstable development URL; uses an explicit configured public URL
 * if provided, otherwise falls back to the active browser origin.
 */
export function resolveVerificationRedirectUrl(options?: {
  configuredPublicUrl?: string | null;
  currentOrigin?: string | null;
}): string | null {
  const origin =
    normalizeHttpOrigin(options?.configuredPublicUrl) ||
    normalizeHttpOrigin(options?.currentOrigin);
  if (!origin) return null;
  return `${origin}${VERIFICATION_ACTION_PATH}?from=firebase-action`;
}

export function buildVerificationActionCodeSettings(options?: {
  configuredPublicUrl?: string | null;
  currentOrigin?: string | null;
}): ActionCodeSettings | undefined {
  const url = resolveVerificationRedirectUrl(options);
  if (!url) return undefined;
  return {
    url,
    handleCodeInApp: false,
  };
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '').trim();
  }
  return '';
}

export function isContinueUriConfigError(error: unknown): boolean {
  const code = extractFirebaseErrorCode(error);
  if (
    code === 'auth/unauthorized-continue-uri' ||
    code === 'auth/invalid-continue-uri' ||
    code === 'auth/missing-continue-uri'
  ) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error || '').toLowerCase();
  return (
    msg.includes('unauthorized-continue-uri') ||
    msg.includes('invalid-continue-uri') ||
    msg.includes('domain not whitelisted')
  );
}

/**
 * Sends Firebase verification email with ActionCodeSettings, and if the current
 * hostname is not yet allowlisted in Firebase Authorized Domains, safely falls back
 * to standard sendEmailVerification(user) so registration/resend never break.
 */
export async function sendVerificationEmailWithSettings<TUser>(options: {
  user: TUser;
  actionCodeSettings?: ActionCodeSettings;
  sendWithSettings: (user: TUser, settings?: ActionCodeSettings) => Promise<void>;
}): Promise<{
  usedActionCodeSettings: boolean;
  redirectUrl: string | null;
  fallbackUsed: boolean;
}> {
  const { user, actionCodeSettings, sendWithSettings } = options;
  if (!actionCodeSettings) {
    await sendWithSettings(user, undefined);
    return { usedActionCodeSettings: false, redirectUrl: null, fallbackUsed: false };
  }

  try {
    await sendWithSettings(user, actionCodeSettings);
    return {
      usedActionCodeSettings: true,
      redirectUrl: actionCodeSettings.url,
      fallbackUsed: false,
    };
  } catch (err) {
    if (isContinueUriConfigError(err)) {
      await sendWithSettings(user, undefined);
      return {
        usedActionCodeSettings: false,
        redirectUrl: null,
        fallbackUsed: true,
      };
    }
    throw err;
  }
}

export function parseAuthActionParams(search: string): AuthActionParams {
  const params = new URLSearchParams(search || '');
  const mode = (params.get('mode') || '').trim();
  const oobCode = (params.get('oobCode') || '').trim();
  const continueUrl = (params.get('continueUrl') || '').trim();
  const returnedFromAction =
    params.get('from') === 'firebase-action' || params.get('verified') === '1';
  return {
    mode,
    oobCode,
    continueUrl,
    returnedFromAction,
  };
}

export function sanitizeInternalContinuePath(
  continueUrl: string | null | undefined,
  currentOrigin: string | null | undefined,
): string | null {
  const trimmed = (continueUrl || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  const safeOrigin = normalizeHttpOrigin(currentOrigin);
  if (!safeOrigin) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin === safeOrigin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
    }
  } catch {
    return null;
  }
  return null;
}

export function classifyVerificationActionError(error: unknown): VerificationActionResult {
  const code = extractFirebaseErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  switch (code) {
    case 'auth/expired-action-code':
      return {
        status: 'expired',
        title: 'Verification Link Expired',
        message:
          'This email verification link has expired. Verification links are valid for a limited time, so please request a fresh link.',
      };
    case 'auth/invalid-action-code':
      return {
        status: 'invalid',
        title: 'Invalid or Already Used Link',
        message:
          'This verification link is invalid, incomplete, or has already been used. If your email is still unverified, please request a new verification link.',
      };
    case 'auth/user-disabled':
      return {
        status: 'disabled',
        title: 'Account Disabled',
        message:
          'This SAU Tayari account has been disabled or suspended. Please contact the administrator.',
      };
    case 'auth/user-not-found':
      return {
        status: 'invalid',
        title: 'Account Not Found',
        message:
          'No active SAU Tayari account was found for this verification link. Please register or sign in again.',
      };
    case 'auth/network-request-failed':
      return {
        status: 'network',
        title: 'Connection Error',
        message:
          'Unable to complete verification right now. Please check your internet connection and try again.',
      };
    default:
      return {
        status: 'error',
        title: 'Verification Could Not Be Completed',
        message:
          rawMessage ||
          'Something went wrong while verifying your email address. Please request a new link or try again.',
      };
  }
}

export function getVerificationDashboardTarget(options: {
  isSignedIn: boolean;
  isAdmin: boolean;
}): { to: string; label: string } {
  if (!options.isSignedIn) {
    return { to: '/login', label: 'Continue to Login' };
  }
  if (options.isAdmin) {
    return { to: '/admin', label: 'Continue to Admin Dashboard' };
  }
  return { to: '/dashboard', label: 'Continue to Student Dashboard' };
}

export async function processEmailVerificationAction(options: {
  params: AuthActionParams;
  checkCode: (oobCode: string) => Promise<ActionCodeInfoLike>;
  applyCode: (oobCode: string) => Promise<void>;
  refreshProfile: () => Promise<UserPublic | null>;
  currentUserEmail?: string | null;
  currentUserVerified?: boolean;
}): Promise<VerificationActionResult> {
  const { params, checkCode, applyCode, refreshProfile } = options;

  if (params.oobCode) {
    if (params.mode && params.mode !== 'verifyEmail') {
      if (params.mode === 'resetPassword') {
        return {
          status: 'reset_password',
          title: 'Reset Your Password',
          message: 'Enter a new password for your SAU Tayari account.',
        };
      }
      return {
        status: 'invalid',
        title: 'Unsupported Action Link',
        message: 'This authentication link is not an email verification link.',
      };
    }

    try {
      const info = await checkCode(params.oobCode);
      const targetEmail = (info?.data?.email || options.currentUserEmail || '').trim() || undefined;
      await applyCode(params.oobCode);
      const refreshed = await refreshProfile().catch(() => null);
      return {
        status: 'success',
        title: 'Email Verified Successfully',
        message:
          'Your email address has been verified and synchronized with your SAU Tayari account.',
        email: refreshed?.email || targetEmail,
      };
    } catch (err) {
      const classified = classifyVerificationActionError(err);
      if (classified.status === 'invalid') {
        const refreshed = await refreshProfile().catch(() => null);
        if (refreshed?.emailVerified) {
          return {
            status: 'already_verified',
            title: 'Email Already Verified',
            message:
              'This verification link has already been used, and your SAU Tayari email address is already verified.',
            email: refreshed.email,
          };
        }
      }
      return classified;
    }
  }

  const refreshed = await refreshProfile().catch(() => null);
  const signedInEmail = (refreshed?.email || options.currentUserEmail || '').trim() || undefined;
  const isVerified = Boolean(refreshed?.emailVerified ?? options.currentUserVerified);

  if (signedInEmail) {
    if (isVerified) {
      return {
        status: 'already_verified',
        title: 'Email Verified Successfully',
        message:
          'Your email address is verified and synchronized with your SAU Tayari account.',
        email: signedInEmail,
      };
    }
    return {
      status: 'pending',
      title: 'Email Verification Pending',
      message:
        'Please open the verification link sent to your inbox, then click "Refresh Status" below.',
      email: signedInEmail,
    };
  }

  if (params.returnedFromAction) {
    return {
      status: 'returned_signed_out',
      title: 'Verification Complete',
      message:
        'Thank you for confirming your email. Please sign in to continue to your SAU Tayari dashboard.',
    };
  }

  return {
    status: 'missing_code',
    title: 'Verification Link Incomplete',
    message:
      'No verification code was found in this link. Open the full link from your email inbox or sign in to request a new verification email.',
  };
}
