interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const valueCache = new Map<string, CacheEntry<unknown>>();
const inflightCache = new Map<string, Promise<unknown>>();

export function getCachedValue<T>(key: string): T | undefined {
  const cached = valueCache.get(key) as CacheEntry<T> | undefined;
  if (!cached) return undefined;
  if (cached.expiresAt <= Date.now()) {
    valueCache.delete(key);
    return undefined;
  }
  return cached.value;
}

export function setCacheValue<T>(key: string, ttlMs: number, value: T): void {
  if (ttlMs <= 0) return;
  valueCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export async function deduplicateInflight<T>(
  key: string,
  runner: () => Promise<T>,
): Promise<T> {
  const inflight = inflightCache.get(key) as Promise<T> | undefined;
  if (inflight) {
    return inflight;
  }
  const promise = runner().finally(() => {
    inflightCache.delete(key);
  });
  inflightCache.set(key, promise);
  return promise;
}

export async function getOrFetchCached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const cachedValue = getCachedValue<T>(key);
  if (cachedValue !== undefined) {
    return cachedValue;
  }

  const inflight = inflightCache.get(key) as Promise<T> | undefined;
  if (inflight) {
    return inflight;
  }

  const promise = fetcher()
    .then((result) => {
      if (ttlMs > 0) {
        valueCache.set(key, {
          value: result,
          expiresAt: Date.now() + ttlMs,
        });
      }
      return result;
    })
    .finally(() => {
      inflightCache.delete(key);
    });

  inflightCache.set(key, promise);
  return promise;
}

export function invalidateCacheKey(key: string): void {
  valueCache.delete(key);
  inflightCache.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of valueCache.keys()) {
    if (key.startsWith(prefix)) {
      valueCache.delete(key);
    }
  }
  for (const key of inflightCache.keys()) {
    if (key.startsWith(prefix)) {
      inflightCache.delete(key);
    }
  }
}

export function invalidateSessionQueryCaches(): void {
  invalidateCachePrefix('authSync:');
  invalidateCachePrefix('notificationState:');
  invalidateCachePrefix('studentResults:');
  invalidateCachePrefix('notes:user:');
  invalidateCachePrefix('notes:admin:');
  invalidateCachePrefix('admin:');
  invalidateCachePrefix('mcqCategories:');

  for (const key of Array.from(valueCache.keys())) {
    if (key.startsWith('catalogCounts:') && key !== 'catalogCounts:anon') {
      valueCache.delete(key);
    }
  }
  for (const key of Array.from(inflightCache.keys())) {
    if (key.startsWith('catalogCounts:') && key !== 'catalogCounts:anon') {
      inflightCache.delete(key);
    }
  }
}

export function clearQueryCache(): void {
  valueCache.clear();
  inflightCache.clear();
}
