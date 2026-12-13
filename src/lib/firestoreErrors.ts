import { auth } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errMessage = error instanceof Error ? error.message : String(error);
  const currentUser = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(mapFirebaseErrorMessage(error));
}

export function handleStartupFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  isOfflineOrUnavailable: boolean,
): never {
  if (isOfflineOrUnavailable) {
    const errMessage = error instanceof Error ? error.message : String(error);
    console.warn(`Firestore startup operation unavailable (${operationType} ${path || ''}): ${errMessage}`);
    throw new Error(mapFirebaseErrorMessage(error));
  }
  handleFirestoreError(error, operationType, path);
}

export function mapFirebaseErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a moment before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email and password sign-in is currently unavailable. Please contact support.';
    case 'auth/requires-recent-login':
      return 'For your security, please confirm your current password or sign in again before updating your password.';
    case 'auth/expired-action-code':
      return 'This link has expired. Please request a new verification or password reset email.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used. Please request a new link if needed.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return 'Verification links are temporarily unavailable on this domain. Please try again later.';
    case 'auth/network-request-failed':
      return 'Unable to connect right now. Please check your internet connection and try again.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'You do not have permission to perform this action.';
    case 'unavailable':
    case 'firestore/unavailable':
      return 'The service is temporarily unavailable. Please check your connection and try again.';
    case 'resource-exhausted':
    case 'firestore/resource-exhausted':
      return 'Service is temporarily busy due to high traffic. Please try again shortly.';
    default:
      if (rawMessage.toLowerCase().includes('client is offline')) {
        return 'Unable to connect right now. Please check your internet connection and try again.';
      }
      return rawMessage || 'An unexpected error occurred. Please try again.';
  }
}
