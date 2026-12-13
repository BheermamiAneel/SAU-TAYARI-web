export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'sau_tayari_theme';
export const DEFAULT_THEME: ThemeMode = 'light';

export function resolveInitialTheme(storedValue?: string | null): ThemeMode {
  return storedValue === 'dark' ? 'dark' : DEFAULT_THEME;
}

export function loadStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    return resolveInitialTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(
  theme: ThemeMode,
  storage: Pick<Storage, 'setItem'> | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function applyThemeToDocument(
  theme: ThemeMode,
  rootEl: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!rootEl) return;
  if (theme === 'dark') {
    rootEl.classList.add('dark');
  } else {
    rootEl.classList.remove('dark');
  }
  rootEl.setAttribute('data-theme', theme);
  rootEl.style.colorScheme = theme;
}

export function toggleThemeValue(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function applyThemeInstant(
  theme: ThemeMode,
  rootEl: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!rootEl) return;
  rootEl.classList.add('theme-switching');
  applyThemeToDocument(theme, rootEl);
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        rootEl.classList.remove('theme-switching');
      });
    });
  } else {
    rootEl.classList.remove('theme-switching');
  }
}
