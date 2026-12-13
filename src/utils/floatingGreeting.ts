export const FLOATING_GREETING_DURATION_MS = 5000;

/**
 * Normalizes a route pathname so query params, hashes, or trailing slashes
 * on the same page do not restart the temporary greeting label timer.
 */
export function normalizeGreetingRouteKey(pathname: string): string {
  const trimmed = (pathname || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '') || '/';
}

/**
 * Returns true when navigating to a genuinely different page pathname
 * (or on initial mount when previousKey is null).
 */
export function shouldTriggerFloatingGreeting(
  previousRouteKey: string | null,
  nextPathname: string,
): boolean {
  const nextKey = normalizeGreetingRouteKey(nextPathname);
  return previousRouteKey === null || previousRouteKey !== nextKey;
}

export interface GreetingTimerScheduler {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

/**
 * Framework-agnostic synchronized timer coordinator for temporary floating labels.
 * Guarantees that both labels appear immediately on initial load or page change,
 * hide cleanly after `durationMs` (default 5000 ms), and never restart on
 * unrelated re-renders or same-page search/hash changes.
 */
export function createFloatingGreetingCoordinator(
  onVisibilityChange: (visible: boolean) => void,
  durationMs = FLOATING_GREETING_DURATION_MS,
  scheduler: GreetingTimerScheduler = {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
) {
  let activeRouteKey: string | null = null;
  let timerHandle: unknown = null;
  let visible = false;

  const clearActiveTimer = () => {
    if (timerHandle !== null) {
      scheduler.clearTimeout(timerHandle);
      timerHandle = null;
    }
  };

  return {
    visitPathname(pathname: string): boolean {
      const nextKey = normalizeGreetingRouteKey(pathname);
      if (activeRouteKey === nextKey) {
        return false;
      }

      activeRouteKey = nextKey;
      clearActiveTimer();
      visible = true;
      onVisibilityChange(true);

      timerHandle = scheduler.setTimeout(() => {
        timerHandle = null;
        visible = false;
        onVisibilityChange(false);
      }, durationMs);

      return true;
    },
    isVisible(): boolean {
      return visible;
    },
    getActiveRouteKey(): string | null {
      return activeRouteKey;
    },
    dispose(): void {
      clearActiveTimer();
    },
  };
}
