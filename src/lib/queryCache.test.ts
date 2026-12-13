import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearQueryCache,
  deduplicateInflight,
  getCachedValue,
  getOrFetchCached,
  invalidateCacheKey,
  invalidateCachePrefix,
  invalidateSessionQueryCaches,
  setCacheValue,
} from './queryCache.ts';

test('getOrFetchCached deduplicates concurrent in-flight calls and caches resolved values', async () => {
  clearQueryCache();
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return { items: [1, 2, 3], calls };
  };

  const [a, b] = await Promise.all([
    getOrFetchCached('tests:mock:first', 5000, fetcher),
    getOrFetchCached('tests:mock:first', 5000, fetcher),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(a, b);

  const c = await getOrFetchCached('tests:mock:first', 5000, fetcher);
  assert.equal(calls, 1);
  assert.equal(c.calls, 1);
});

test('invalidateCacheKey and invalidateCachePrefix force clean refetches', async () => {
  clearQueryCache();
  let version = 0;
  const load = (key: string) =>
    getOrFetchCached(key, 60_000, async () => {
      version += 1;
      return version;
    });

  assert.equal(await load('tests:mock:p1'), 1);
  assert.equal(await load('tests:mock:p2'), 2);
  assert.equal(await load('notes:u1'), 3);

  // Still cached
  assert.equal(await load('tests:mock:p1'), 1);

  invalidateCacheKey('tests:mock:p1');
  assert.equal(await load('tests:mock:p1'), 4);
  assert.equal(await load('tests:mock:p2'), 2);

  invalidateCachePrefix('tests:');
  assert.equal(await load('tests:mock:p2'), 5);
  assert.equal(await load('notes:u1'), 3);
});

test('getOrFetchCached does not cache rejected promises', async () => {
  clearQueryCache();
  let attempt = 0;
  const flaky = () =>
    getOrFetchCached('flaky:key', 5000, async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('Transient error');
      return 'ok';
    });

  await assert.rejects(flaky, /Transient error/);
  assert.equal(await flaky(), 'ok');
  assert.equal(attempt, 2);
});

test('setCacheValue and getCachedValue store, retrieve, and expire entries cleanly', async () => {
  clearQueryCache();
  setCacheValue('testSummary:t1:mock', 5000, { id: 't1', title: 'Mock 1' });
  assert.deepEqual(getCachedValue('testSummary:t1:mock'), { id: 't1', title: 'Mock 1' });

  setCacheValue('testSummary:t2:mock', 0, { id: 't2', title: 'Should not cache' });
  assert.equal(getCachedValue('testSummary:t2:mock'), undefined);

  setCacheValue('testSummary:expiring', 10, { ok: true });
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(getCachedValue('testSummary:expiring'), undefined);
});

test('deduplicateInflight shares concurrent calls without persisting values afterwards', async () => {
  clearQueryCache();
  let executions = 0;
  const run = () =>
    deduplicateInflight('authSync:u1', async () => {
      executions += 1;
      await new Promise((resolve) => setTimeout(resolve, 15));
      return `run-${executions}`;
    });

  const [r1, r2] = await Promise.all([run(), run()]);
  assert.equal(r1, 'run-1');
  assert.equal(r2, 'run-1');
  assert.equal(executions, 1);

  const r3 = await run();
  assert.equal(r3, 'run-2');
  assert.equal(executions, 2);
});

test('invalidateSessionQueryCaches clears admin and private session keys while preserving public caches', () => {
  clearQueryCache();

  // Session / admin caches that MUST be cleared on logout or account switch
  setCacheValue('authSync:u1::1', 60_000, { uid: 'u1' });
  setCacheValue('notificationState:u1', 60_000, { readIds: ['a1'] });
  setCacheValue('studentResults:u1:10:first', 60_000, { items: [], hasMore: false });
  setCacheValue('notes:user:u1', 60_000, { bookmarkedNoteIds: ['n1'] });
  setCacheValue('notes:admin:bundle', 60_000, { notes: [] });
  setCacheValue('admin:overview:v1', 60_000, { totalStudents: 5 });
  setCacheValue('mcqCategories:all', 60_000, ['Physics']);
  setCacheValue('catalogCounts:u1', 60_000, { resultsCount: 3 });

  // Global public caches that MUST be preserved
  setCacheValue('siteSettings:global', 60_000, { siteName: 'SAU Tayari' });
  setCacheValue('announcements:published:100', 60_000, [{ id: 'ann-1' }]);
  setCacheValue('notes:catalog:published', 60_000, { notes: [] });
  setCacheValue('notes:taxonomy:active', 60_000, { subjects: [], topics: [] });
  setCacheValue('notes:published:list', 60_000, [{ noteId: 'n1' }]);
  setCacheValue('tests:published:mock:25:first', 60_000, { items: [] });
  setCacheValue('testSummary:t1:mock', 60_000, { id: 't1' });
  setCacheValue('testQuestions:mock:t1', 60_000, [{ id: 'q1' }]);
  setCacheValue('catalogCounts:anon', 60_000, { mockTestsCount: 2 });

  invalidateSessionQueryCaches();

  assert.equal(getCachedValue('authSync:u1::1'), undefined);
  assert.equal(getCachedValue('notificationState:u1'), undefined);
  assert.equal(getCachedValue('studentResults:u1:10:first'), undefined);
  assert.equal(getCachedValue('notes:user:u1'), undefined);
  assert.equal(getCachedValue('notes:admin:bundle'), undefined);
  assert.equal(getCachedValue('admin:overview:v1'), undefined);
  assert.equal(getCachedValue('mcqCategories:all'), undefined);
  assert.equal(getCachedValue('catalogCounts:u1'), undefined);

  assert.deepEqual(getCachedValue('siteSettings:global'), { siteName: 'SAU Tayari' });
  assert.deepEqual(getCachedValue('announcements:published:100'), [{ id: 'ann-1' }]);
  assert.deepEqual(getCachedValue('notes:catalog:published'), { notes: [] });
  assert.deepEqual(getCachedValue('notes:taxonomy:active'), { subjects: [], topics: [] });
  assert.deepEqual(getCachedValue('notes:published:list'), [{ noteId: 'n1' }]);
  assert.deepEqual(getCachedValue('tests:published:mock:25:first'), { items: [] });
  assert.deepEqual(getCachedValue('testSummary:t1:mock'), { id: 't1' });
  assert.deepEqual(getCachedValue('testQuestions:mock:t1'), [{ id: 'q1' }]);
  assert.deepEqual(getCachedValue('catalogCounts:anon'), { mockTestsCount: 2 });
});
