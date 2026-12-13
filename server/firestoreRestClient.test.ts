import assert from 'node:assert/strict';
import test from 'node:test';
import { listCollectionRest } from './firestoreRestClient';

test('listCollectionRest uses POST :runQuery with __name__ cursor pagination and preserves rawFields and timestamps', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    calls.push({ url, method, body });

    if (calls.length === 1) {
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/nodal-quasar-n8f9p/databases/db/documents/notes/n1',
              fields: { title: { stringValue: 'Bio Note 1' } },
              createTime: '2026-12-01T00:00:00Z',
              updateTime: '2026-12-01T01:00:00Z',
            },
          },
          {
            document: {
              name: 'projects/nodal-quasar-n8f9p/databases/db/documents/notes/n2',
              fields: { title: { stringValue: 'Bio Note 2' } },
              createTime: '2026-12-01T02:00:00Z',
              updateTime: '2026-12-01T03:00:00Z',
            },
          },
        ]),
        { status: 200 },
      );
    }

    return new Response(
      JSON.stringify([
        {
          document: {
            name: 'projects/nodal-quasar-n8f9p/databases/db/documents/notes/n3',
            fields: { title: { stringValue: 'Bio Note 3' } },
            createTime: '2026-12-01T04:00:00Z',
            updateTime: '2026-12-01T05:00:00Z',
          },
        },
      ]),
      { status: 200 },
    );
  }) as typeof fetch;

  try {
    const items = await listCollectionRest('notes', 'admin-token', 2);
    assert.equal(items.length, 3);
    assert.deepEqual(
      items.map((item) => item.id),
      ['n1', 'n2', 'n3'],
    );
    assert.equal(items[0]?.data.title, 'Bio Note 1');
    assert.equal(items[0]?.rawFields.title && 'stringValue' in items[0].rawFields.title, true);
    assert.equal(items[0]?.createTime, '2026-12-01T00:00:00Z');
    assert.equal(items[2]?.updateTime, '2026-12-01T05:00:00Z');

    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.method, 'POST');
    assert.equal(calls[0]?.url.endsWith('/documents:runQuery'), true);
    const firstSq = calls[0]?.body.structuredQuery as {
      orderBy?: Array<{ field?: { fieldPath?: string }; direction?: string }>;
      startAt?: unknown;
      limit?: number;
    };
    assert.equal(firstSq.orderBy?.[0]?.field?.fieldPath, '__name__');
    assert.equal(firstSq.startAt, undefined);
    assert.equal(firstSq.limit, 2);

    const secondSq = calls[1]?.body.structuredQuery as {
      startAt?: { values?: Array<{ referenceValue?: string }>; before?: boolean };
    };
    assert.equal(
      secondSq.startAt?.values?.[0]?.referenceValue,
      'projects/nodal-quasar-n8f9p/databases/db/documents/notes/n2',
    );
    assert.equal(secondSq.startAt?.before, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('listCollectionRest supports nested subcollection paths via parent :runQuery endpoint', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedCollectionId = '';

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    const parsed = JSON.parse(String(init?.body || '{}')) as {
      structuredQuery?: { from?: Array<{ collectionId?: string }> };
    };
    capturedCollectionId = parsed.structuredQuery?.from?.[0]?.collectionId || '';
    return new Response(JSON.stringify([{ readTime: '2026-12-01T00:00:00Z' }]), { status: 200 });
  }) as typeof fetch;

  try {
    const items = await listCollectionRest('/mockTests/mock_1/content/', 'admin-token');
    assert.deepEqual(items, []);
    assert.equal(capturedUrl.endsWith('/documents/mockTests/mock_1:runQuery'), true);
    assert.equal(capturedCollectionId, 'content');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
