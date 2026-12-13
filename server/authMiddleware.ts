import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import { isVerifiedAdminAuthUser, normalizeAuthEmail } from '../src/shared/adminAuth';

export interface VerifiedAdminContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

export class HttpAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type TokenVerifier = (idToken: string) => Promise<Pick<DecodedIdToken, 'uid' | 'email' | 'email_verified'>>;

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

async function defaultVerifyToken(
  idToken: string,
): Promise<Pick<DecodedIdToken, 'uid' | 'email' | 'email_verified'>> {
  const app = getAdminApp();
  return getAuth(app).verifyIdToken(idToken);
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

/**
 * Server-side Firebase ID token verification & admin authorization policy.
 * Enforces the exact same verified admin identity rule as the client & Firestore rules:
 * valid Firebase ID token + verified email + exact match with aneelbheermani@gmail.com.
 */
export async function verifyAdminRequest(
  authHeader: string | undefined,
  verifier: TokenVerifier = defaultVerifyToken,
): Promise<VerifiedAdminContext> {
  const idToken = extractBearerToken(authHeader);
  if (!idToken) {
    throw new HttpAuthError(401, 'Missing Authorization Bearer token. Please sign in as the administrator.');
  }

  let decoded: Pick<DecodedIdToken, 'uid' | 'email' | 'email_verified'>;
  try {
    decoded = await verifier(idToken);
  } catch {
    throw new HttpAuthError(401, 'Invalid or expired Firebase ID token. Please refresh your session and retry.');
  }

  const email = normalizeAuthEmail(decoded.email);
  const emailVerified = decoded.email_verified === true;

  if (!isVerifiedAdminAuthUser({ email, emailVerified })) {
    throw new HttpAuthError(
      403,
      'Administrator access requires a verified aneelbheermani@gmail.com Firebase Authentication session.',
    );
  }

  return {
    uid: decoded.uid,
    email,
    emailVerified,
    idToken,
  };
}

export interface VerifiedStudentContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  idToken: string;
}

export type UserProfileStatusFetcher = (
  uid: string,
  idToken: string,
) => Promise<{ status?: string } | null>;

async function defaultFetchUserProfile(
  uid: string,
  idToken: string,
): Promise<{ status?: string } | null> {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/users/${encodeURIComponent(uid)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new HttpAuthError(403, 'Unable to verify student account status.');
  }
  const doc = (await res.json()) as {
    fields?: { status?: { stringValue?: string } };
  };
  return {
    status: doc.fields?.status?.stringValue,
  };
}

/**
 * Verifies any active authenticated SAU Tayari user (student or admin).
 * Blocks suspended accounts and unauthenticated requests before serving private study notes.
 */
export async function verifyStudentRequest(
  authHeader: string | undefined,
  verifier: TokenVerifier = defaultVerifyToken,
  fetchProfile: UserProfileStatusFetcher = defaultFetchUserProfile,
): Promise<VerifiedStudentContext> {
  const idToken = extractBearerToken(authHeader);
  if (!idToken) {
    throw new HttpAuthError(401, 'Please sign in to access SAU Tayari study materials.');
  }

  let decoded: Pick<DecodedIdToken, 'uid' | 'email' | 'email_verified'>;
  try {
    decoded = await verifier(idToken);
  } catch {
    throw new HttpAuthError(401, 'Your session has expired. Please sign in again.');
  }

  const email = normalizeAuthEmail(decoded.email);
  const emailVerified = decoded.email_verified === true;
  const isAdmin = isVerifiedAdminAuthUser({ email, emailVerified });

  const profile = await fetchProfile(decoded.uid, idToken);
  if (profile && profile.status === 'suspended') {
    throw new HttpAuthError(403, 'Your SAU Tayari account has been suspended.');
  }
  if (!profile && !isAdmin) {
    throw new HttpAuthError(403, 'Active student profile not found.');
  }

  return {
    uid: decoded.uid,
    email,
    emailVerified,
    isAdmin,
    idToken,
  };
}
