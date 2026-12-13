import type { UserPublic, UserRole } from './types';

/**
 * Authorized administrator email allowlist.
 * Initial single-admin restriction; future server-verified custom claims
 * or role assignments can be integrated alongside this check.
 */
export const AUTHORIZED_ADMIN_EMAIL = 'aneelbheermani@gmail.com';

export interface FirebaseAuthIdentity {
  email?: string | null;
  emailVerified?: boolean;
}

export function normalizeAuthEmail(email: string | null | undefined): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  const normalized = normalizeAuthEmail(email);
  return normalized.length > 0 && normalized === AUTHORIZED_ADMIN_EMAIL;
}

export function resolveAccountRole(
  email: string | null | undefined,
  emailVerified = false,
): UserRole {
  return emailVerified && isAuthorizedAdminEmail(email) ? 'admin' : 'student';
}

/**
 * Checks directly against the authenticated Firebase Auth user object
 * (`auth.currentUser` / `firebaseUser`). Never trusts client forms or Firestore alone.
 */
export function isVerifiedAdminAuthUser(
  authUser: FirebaseAuthIdentity | null | undefined,
): boolean {
  if (!authUser) return false;
  return authUser.emailVerified === true && isAuthorizedAdminEmail(authUser.email);
}

/**
 * Single consistent admin authorization check across routes, context, and UI.
 * When `authUser` (`auth.currentUser`) is supplied, it enforces the verified
 * Firebase Auth email token claim directly instead of trusting Firestore `role` fields,
 * while still honoring account suspension (`status === 'suspended'`).
 */
export function hasAdminAccess(
  user: Pick<UserPublic, 'email' | 'role' | 'status' | 'emailVerified'> | null | undefined,
  authUser?: FirebaseAuthIdentity | null,
): boolean {
  if (authUser !== undefined) {
    if (!isVerifiedAdminAuthUser(authUser)) return false;
    if (user && user.status !== 'active') return false;
    if (user && !isAuthorizedAdminEmail(user.email)) return false;
    return true;
  }

  if (!user) return false;
  if (user.status !== 'active') return false;
  if (user.emailVerified !== true) return false;
  return user.role === 'admin' && isAuthorizedAdminEmail(user.email);
}
