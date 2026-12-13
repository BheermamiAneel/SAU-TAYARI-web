import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  disableNetwork,
  enableNetwork,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  clearDirectPublicRestStalled,
  clearSdkWebChannelStalled,
  DEFAULT_FIRESTORE_SDK_TIMEOUT_MS,
  isFirestoreOfflineOrUnavailableError,
  isSdkWebChannelBypassed,
  markSdkWebChannelStalled,
  withFirestoreSdkTimeout,
} from './firestoreRestFallback';

const app: FirebaseApp = getApps().some((existing) => existing.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback safely if browser storage is restricted
});

function createFirestoreClient(): Firestore {
  if (typeof window !== 'undefined') {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 15 },
        },
        firebaseConfig.firestoreDatabaseId,
      );
    } catch {
      // Fallback to existing Firestore instance if already initialized
    }
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db: Firestore = createFirestoreClient();

let networkDisabledForBypass = false;

export function pauseSdkWebChannelForRestFallback(): void {
  markSdkWebChannelStalled();
  if (typeof window !== 'undefined' && !networkDisabledForBypass) {
    networkDisabledForBypass = true;
    // Stops any hanging Listen/Write stream immediately before Firestore's 10s backend timeout logs an error
    void disableNetwork(db).catch(() => {});
  }
}

export function resumeSdkWebChannel(): void {
  clearSdkWebChannelStalled();
  clearDirectPublicRestStalled();
  if (typeof window !== 'undefined' && networkDisabledForBypass) {
    networkDisabledForBypass = false;
    void enableNetwork(db).catch(() => {});
  }
}

export async function runFirestoreSdkOp<T>(
  sdkOp: () => Promise<T>,
  restFallback?: () => Promise<T>,
  timeoutMs = DEFAULT_FIRESTORE_SDK_TIMEOUT_MS,
): Promise<T> {
  if (restFallback && isSdkWebChannelBypassed()) {
    return restFallback();
  }
  try {
    return await withFirestoreSdkTimeout(sdkOp, timeoutMs);
  } catch (error) {
    if (restFallback && isFirestoreOfflineOrUnavailableError(error)) {
      pauseSdkWebChannelForRestFallback();
      return restFallback();
    }
    throw error;
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  return code === 'permission-denied' || code === 'firestore/permission-denied';
}

export async function runRestWithFreshToken<T>(
  op: (idToken: string) => Promise<T>,
): Promise<T> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Authentication required for this Firestore operation.');
  }
  const token = await current.getIdToken();
  try {
    return await op(token);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const refreshedToken = await current.getIdToken(true);
      if (refreshedToken && refreshedToken !== token) {
        return op(refreshedToken);
      }
    }
    throw error;
  }
}

export async function runOptionalAuthRestWithFreshToken<T>(
  op: (idToken: string | null) => Promise<T>,
): Promise<T> {
  const current = auth.currentUser;
  if (!current) {
    return op(null);
  }
  const token = await current.getIdToken().catch(() => null);
  try {
    return await op(token);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const refreshedToken = await current.getIdToken(true).catch(() => null);
      if (refreshedToken && refreshedToken !== token) {
        return op(refreshedToken);
      }
    }
    throw error;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    resumeSdkWebChannel();
  });
}

