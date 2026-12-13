export const AUTH_REDIRECT_STORAGE_KEY = 'sau_tayari_post_auth_redirect';
export const DEFAULT_STUDENT_POST_AUTH_PATH = '/dashboard';
export const DEFAULT_ADMIN_POST_AUTH_PATH = '/admin';

const NON_RETURNABLE_AUTH_PREFIXES = ['/login', '/register', '/verify-email', '/auth/action'];

export interface RedirectSanitizeOptions {
  allowAdmin?: boolean;
}

export interface StorageReader {
  getItem: (key: string) => string | null;
}

export interface StorageWriter extends StorageReader {
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getBrowserSessionStorage(): StorageWriter | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore storage access failures in restricted environments
  }
  return null;
}

function isNonReturnableAuthPath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return NON_RETURNABLE_AUTH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return normalized === '/admin' || normalized.startsWith('/admin/');
}

/**
 * Strictly validates that a post-login redirect target is an internal, same-origin
 * application path without protocol schemes, protocol-relative prefixes, backslashes,
 * control characters, auth redirect loops, or unauthorized admin targets.
 */
export function sanitizeInternalRedirectPath(
  rawPath: unknown,
  options: RedirectSanitizeOptions = {},
): string | null {
  if (typeof rawPath !== 'string') return null;

  const trimmed = rawPath.trim();
  if (!trimmed) return null;

  // Reject control characters, newlines, backslashes, and protocol-relative URLs
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;

  // Guard against scheme confusion or encoded slashes in authority position
  if (/^\/+[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null;
  if (/^\/%2f/i.test(trimmed) || /^\/%5c/i.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://sautayari.local');
  } catch {
    return null;
  }

  if (parsed.origin !== 'https://sautayari.local') {
    return null;
  }

  const normalizedPathname = parsed.pathname.startsWith('//') ? null : parsed.pathname;
  if (!normalizedPathname || !normalizedPathname.startsWith('/')) {
    return null;
  }

  if (isNonReturnableAuthPath(normalizedPathname)) {
    return null;
  }

  if (!options.allowAdmin && isAdminPath(normalizedPathname)) {
    return null;
  }

  return `${normalizedPathname}${parsed.search}${parsed.hash}`;
}

export function extractRedirectQueryParam(search: string | undefined | null): string | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    return params.get('redirect');
  } catch {
    return null;
  }
}

export function buildLoginRedirectUrl(targetPath?: unknown): string {
  const safeTarget = sanitizeInternalRedirectPath(targetPath, { allowAdmin: true });
  if (!safeTarget || safeTarget === '/') {
    return '/login';
  }
  return `/login?redirect=${encodeURIComponent(safeTarget)}`;
}

export function buildRegisterRedirectUrl(targetPath?: unknown): string {
  const safeTarget = sanitizeInternalRedirectPath(targetPath, { allowAdmin: true });
  if (!safeTarget || safeTarget === '/') {
    return '/register';
  }
  return `/register?redirect=${encodeURIComponent(safeTarget)}`;
}

export function extractStateFromPath(state: unknown): unknown {
  if (!state || typeof state !== 'object') return null;
  return (state as { from?: unknown }).from ?? null;
}

export function persistPendingAuthRedirect(
  targetPath: unknown,
  storage: StorageWriter | null = getBrowserSessionStorage(),
): string | null {
  const safe = sanitizeInternalRedirectPath(targetPath, { allowAdmin: true });
  if (!safe || safe === '/') {
    return null;
  }
  if (storage) {
    try {
      storage.setItem(AUTH_REDIRECT_STORAGE_KEY, safe);
    } catch {
      // Ignore quota / privacy mode failures
    }
  }
  return safe;
}

export function readPendingAuthRedirect(
  storage: StorageReader | null = getBrowserSessionStorage(),
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(AUTH_REDIRECT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearPendingAuthRedirect(
  storage: Pick<StorageWriter, 'removeItem'> | null = getBrowserSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface ResolvePostAuthParams {
  search?: string;
  stateFrom?: unknown;
  storage?: StorageReader | null;
  allowAdmin: boolean;
  defaultStudentPath?: string;
  defaultAdminPath?: string;
}

export function resolvePostAuthDestination({
  search,
  stateFrom,
  storage = getBrowserSessionStorage(),
  allowAdmin,
  defaultStudentPath = DEFAULT_STUDENT_POST_AUTH_PATH,
  defaultAdminPath = DEFAULT_ADMIN_POST_AUTH_PATH,
}: ResolvePostAuthParams): string {
  const candidates: unknown[] = [
    stateFrom,
    extractRedirectQueryParam(search),
    readPendingAuthRedirect(storage),
  ];

  for (const candidate of candidates) {
    const safe = sanitizeInternalRedirectPath(candidate, { allowAdmin });
    if (safe && safe !== '/') {
      return safe;
    }
  }

  return allowAdmin ? defaultAdminPath : defaultStudentPath;
}

export function consumePostAuthDestination(
  params: Omit<ResolvePostAuthParams, 'storage'> & { storage?: StorageWriter | null },
): string {
  const storage = params.storage === undefined ? getBrowserSessionStorage() : params.storage;
  const destination = resolvePostAuthDestination({ ...params, storage });
  clearPendingAuthRedirect(storage);
  return destination;
}
