import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHUNK_RELOAD_COOLDOWN_MS,
  CHUNK_RELOAD_STORAGE_KEY,
  clearChunkReloadAttempt,
  isDynamicImportError,
  isStaleModuleMismatchError,
  loadWithRetry,
  markChunkReloadAttempt,
  shouldAutoReloadForChunkError,
} from './lazyWithRetry';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('isDynamicImportError detects Vite/browser module fetch errors only', () => {
  assert.equal(
    isDynamicImportError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://example.run.app/src/pages/AdmissionGuidancePage.tsx',
      ),
    ),
    true,
  );
  assert.equal(
    isDynamicImportError(new Error('Importing a module script failed.')),
    true,
  );
  assert.equal(
    isDynamicImportError(new Error('Loading chunk 42 failed.')),
    true,
  );
  assert.equal(
    isDynamicImportError(new TypeError('Failed to fetch')),
    true,
  );

  assert.equal(
    isDynamicImportError(new TypeError("Cannot read properties of undefined (reading 'title')")),
    false,
  );
  assert.equal(
    isDynamicImportError(new Error('Missing or insufficient permissions.')),
    false,
  );
  assert.equal(isDynamicImportError(null), false);
});

test('isStaleModuleMismatchError detects split-React hook errors and dynamic import errors', () => {
  assert.equal(
    isStaleModuleMismatchError(
      new TypeError("Cannot read properties of null (reading 'useContext')"),
    ),
    true,
  );
  assert.equal(
    isStaleModuleMismatchError(new Error('Invalid hook call. Hooks can only be called inside a function component.')),
    true,
  );
  assert.equal(
    isStaleModuleMismatchError(
      new TypeError('Failed to fetch dynamically imported module: https://example.run.app/src/pages/AdminDashboardPage.tsx'),
    ),
    true,
  );
  assert.equal(
    isStaleModuleMismatchError(new TypeError("Cannot read properties of null (reading 'title')")),
    false,
  );
  assert.equal(
    isStaleModuleMismatchError(new Error('Missing or insufficient permissions.')),
    false,
  );
});

test('loadWithRetry returns immediately when first attempt succeeds', async () => {
  let calls = 0;
  const result = await loadWithRetry(
    async () => {
      calls += 1;
      return { default: 'ok' };
    },
    {
      sleep: async () => {},
      storage: createMemoryStorage(),
    },
  );
  assert.deepEqual(result, { default: 'ok' });
  assert.equal(calls, 1);
});

test('loadWithRetry retries transient dynamic import errors and succeeds', async () => {
  let calls = 0;
  const sleeps: number[] = [];
  const storage = createMemoryStorage();
  markChunkReloadAttempt(storage, 1000);

  const result = await loadWithRetry(
    async () => {
      calls += 1;
      if (calls < 3) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: https://example.run.app/src/pages/AdmissionGuidancePage.tsx',
        );
      }
      return { default: 'recovered' };
    },
    {
      retries: 2,
      delaysMs: [100, 300],
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      storage,
    },
  );

  assert.deepEqual(result, { default: 'recovered' });
  assert.equal(calls, 3);
  assert.deepEqual(sleeps, [100, 300]);
  assert.equal(storage.getItem(CHUNK_RELOAD_STORAGE_KEY), null);
});

test('loadWithRetry does not retry non-fetch runtime errors', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      loadWithRetry(
        async () => {
          calls += 1;
          throw new Error('Syntax or component invariant error');
        },
        {
          retries: 2,
          sleep: async () => {},
          storage: createMemoryStorage(),
        },
      ),
    /Syntax or component invariant error/,
  );
  assert.equal(calls, 1);
});

test('cooldown prevents repeated auto-reloads inside cooldown window', () => {
  const storage = createMemoryStorage();
  assert.equal(shouldAutoReloadForChunkError(storage, 10_000), true);

  markChunkReloadAttempt(storage, 10_000);
  assert.equal(shouldAutoReloadForChunkError(storage, 15_000), false);
  assert.equal(
    shouldAutoReloadForChunkError(storage, 10_000 + CHUNK_RELOAD_COOLDOWN_MS + 1),
    true,
  );

  clearChunkReloadAttempt(storage);
  assert.equal(shouldAutoReloadForChunkError(storage, 15_000), true);
});

test('loadWithRetry triggers reload once outside cooldown and rejects cleanly inside cooldown', async () => {
  const storage = createMemoryStorage();
  let reloads = 0;

  const firstAttempt = loadWithRetry(
    async () => {
      throw new TypeError('Failed to fetch dynamically imported module: /src/pages/AdmissionGuidancePage.tsx');
    },
    {
      retries: 1,
      delaysMs: [0],
      sleep: async () => {},
      storage,
      now: () => 50_000,
      canReload: true,
      reloadPage: () => {
        reloads += 1;
      },
    },
  );

  // Allow microtasks to execute so reloadPage fires.
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(reloads, 1);
  assert.equal(storage.getItem(CHUNK_RELOAD_STORAGE_KEY), '50000');
  void firstAttempt;

  // Inside cooldown window, throws instead of looping reload.
  await assert.rejects(
    () =>
      loadWithRetry(
        async () => {
          throw new TypeError('Failed to fetch dynamically imported module: /src/pages/AdmissionGuidancePage.tsx');
        },
        {
          retries: 1,
          delaysMs: [0],
          sleep: async () => {},
          storage,
          now: () => 52_000,
          canReload: true,
          reloadPage: () => {
            reloads += 1;
          },
        },
      ),
    /Failed to fetch dynamically imported module/,
  );
  assert.equal(reloads, 1);
});
