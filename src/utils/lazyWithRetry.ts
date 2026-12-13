import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export const CHUNK_RELOAD_STORAGE_KEY = 'sau_tayari_chunk_reload_at';
export const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const DYNAMIC_IMPORT_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'loading chunk',
  'loading css chunk',
  'chunkloaderror',
  'dynamically imported module',
];

export function isDynamicImportError(error: unknown): boolean {
  if (!error) return false;
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const message =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error);

  const combined = `${name} ${message}`.toLowerCase();
  if (DYNAMIC_IMPORT_PATTERNS.some((pattern) => combined.includes(pattern))) {
    return true;
  }

  return name === 'TypeError' && combined.includes('failed to fetch');
}

const STALE_HOOK_MISMATCH_PATTERNS = [
  'invalid hook call',
  "reading 'usecontext'",
  "reading 'usestate'",
  "reading 'useeffect'",
  "reading 'useref'",
  "reading 'usememo'",
  "reading 'usecallback'",
  "reading 'usereducer'",
  'cannot read properties of null (reading \'use',
];

export function isStaleModuleMismatchError(error: unknown): boolean {
  if (!error) return false;
  if (isDynamicImportError(error)) return true;

  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const message =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error);

  const combined = `${name} ${message}`.toLowerCase();
  return STALE_HOOK_MISMATCH_PATTERNS.some((pattern) => combined.includes(pattern));
}

export function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return null;
}

export function shouldAutoReloadForChunkError(
  storage: Storage | null = getSafeSessionStorage(),
  now: number = Date.now(),
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    if (!raw) return true;
    const previous = Number(raw);
    if (!Number.isFinite(previous) || previous <= 0) return true;
    return now - previous > CHUNK_RELOAD_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function markChunkReloadAttempt(
  storage: Storage | null = getSafeSessionStorage(),
  now: number = Date.now(),
): void {
  if (!storage) return;
  try {
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Ignore storage write errors
  }
}

export function clearChunkReloadAttempt(
  storage: Storage | null = getSafeSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface LoadWithRetryOptions {
  retries?: number;
  delaysMs?: number[];
  sleep?: (ms: number) => Promise<void>;
  storage?: Storage | null;
  now?: () => number;
  reloadPage?: () => void;
  canReload?: boolean;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function defaultReloadPage(): void {
  if (typeof window !== 'undefined' && window.location) {
    window.location.reload();
  }
}

export async function loadWithRetry<T>(
  loader: () => Promise<T>,
  options: LoadWithRetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 2;
  const delaysMs = options.delaysMs ?? [150, 450];
  const sleep = options.sleep ?? defaultSleep;
  const storage = options.storage !== undefined ? options.storage : getSafeSessionStorage();
  const nowFn = options.now ?? (() => Date.now());
  const reloadPage = options.reloadPage ?? defaultReloadPage;
  const canReload = options.canReload ?? typeof window !== 'undefined';

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const mod = await loader();
      if (attempt > 0) {
        clearChunkReloadAttempt(storage);
      }
      return mod;
    } catch (err) {
      lastError = err;
      if (!isDynamicImportError(err)) {
        throw err;
      }
      if (attempt < retries) {
        const delay = delaysMs[attempt] ?? delaysMs[delaysMs.length - 1] ?? 300;
        if (delay > 0) {
          await sleep(delay);
        }
      }
    }
  }

  const currentNow = nowFn();
  if (
    isDynamicImportError(lastError) &&
    canReload &&
    shouldAutoReloadForChunkError(storage, currentNow)
  ) {
    markChunkReloadAttempt(storage, currentNow);
    reloadPage();
    // Keep Suspense fallback mounted while browser reloads rather than flashing an error screen.
    return new Promise<T>(() => {});
  }

  throw lastError;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() => loadWithRetry(importer));
}
