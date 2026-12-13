import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPatchDocumentCommitPayload,
  buildSubmitAttemptCommitPayload,
  buildUserCommitPayload,
  clearDirectPublicRestStalled,
  clearSdkWebChannelStalled,
  decodeRestDoc,
  fetchPublishedAnnouncementsViaRestOrServer,
  fetchSiteSettingsViaRestOrServer,
  fetchWithTimeout,
  getDocumentViaRest,
  isDirectPublicRestBypassed,
  isFirestoreOfflineOrUnavailableError,
  isSdkWebChannelBypassed,
  listCollectionViaRest,
  markDirectPublicRestStalled,
  markSdkWebChannelStalled,
  patchDocumentViaRest,
  probeFirestoreRestReachability,
  runAggregationCountViaRest,
  runAggregationMetricViaRest,
  runAggregationMetricsViaRest,
  runPublishedNotesQueryViaRest,
  runPublishedTestsQueryViaRest,
  runStructuredQueryViaRest,
  runStructuredQueryWithMetaViaRest,
  runStudentResultsQueryViaRest,
  slicePaginatedRestRows,
  submitTestAttemptViaRest,
  toRestValue,
  withFirestoreSdkTimeout,
} from './firestoreRestFallback';

test('isFirestoreOfflineOrUnavailableError detects offline/unavailable errors and never swallows permission denials', () => {
  assert.equal(
    isFirestoreOfflineOrUnavailableError(
      new Error('Failed to get document because the client is offline.'),
    ),
    true,
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError(
      new Error('Could not reach Cloud Firestore backend. Backend didn\'t respond within 10 seconds.'),
    ),
    true,
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError({
      code: 'unavailable',
      message: 'Service unavailable',
    }),
    true,
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError({
      code: 'permission-denied',
      message: 'Missing or insufficient permissions.',
    }),
    false,
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError(new Error('Missing or insufficient permissions.')),
    false,
  );
});

test('withFirestoreSdkTimeout resolves fast calls and rejects stalled calls as unavailable', async () => {
  const fast = await withFirestoreSdkTimeout(async () => 'ok', 200);
  assert.equal(fast, 'ok');

  await assert.rejects(
    () =>
      withFirestoreSdkTimeout(
        () => new Promise(() => {}),
        25,
      ),
    (err: unknown) =>
      isFirestoreOfflineOrUnavailableError(err) &&
      (err as { code?: string }).code === 'unavailable',
  );

  await assert.rejects(
    () =>
      withFirestoreSdkTimeout(async () => {
        const denied = new Error('Missing or insufficient permissions.') as Error & {
          code?: string;
        };
        denied.code = 'permission-denied';
        throw denied;
      }, 200),
    (err: unknown) =>
      !isFirestoreOfflineOrUnavailableError(err) &&
      (err as { code?: string }).code === 'permission-denied',
  );
});

test('WebChannel stall circuit-breaker tracks TTL and clears cleanly', () => {
  clearSdkWebChannelStalled();
  assert.equal(isSdkWebChannelBypassed(1_000), false);

  markSdkWebChannelStalled(60_000, 1_000);
  assert.equal(isSdkWebChannelBypassed(2_000), true);
  assert.equal(isSdkWebChannelBypassed(62_000), false);

  clearSdkWebChannelStalled();
  assert.equal(isSdkWebChannelBypassed(2_000), false);
});

test('decodeRestDoc decodes nested Firestore REST documents cleanly', () => {
  const decoded = decodeRestDoc({
    name: 'projects/p/databases/d/documents/websiteSettings/global',
    fields: {
      siteName: { stringValue: 'SAU TAYARI' },
      attemptsCount: { integerValue: '3' },
      isPublished: { booleanValue: true },
      officialLinks: {
        mapValue: {
          fields: {
            websiteUrl: { stringValue: 'https://www.sau.edu.pk/' },
          },
        },
      },
    },
  });

  assert.equal(decoded.siteName, 'SAU TAYARI');
  assert.equal(decoded.attemptsCount, 3);
  assert.equal(decoded.isPublished, true);
  assert.deepEqual(decoded.officialLinks, {
    websiteUrl: 'https://www.sau.edu.pk/',
  });
});

test('getDocumentViaRest returns exists=false on 404 and tags 403 as permission-denied', async () => {
  const missing = await getDocumentViaRest(
    'users/u1',
    'tok-1',
    (async () => new Response('', { status: 404 })) as unknown as typeof fetch,
  );
  assert.equal(missing.exists, false);

  await assert.rejects(
    () =>
      getDocumentViaRest(
        'users/u1',
        'tok-1',
        (async () => new Response('Permission denied', { status: 403 })) as unknown as typeof fetch,
      ),
    (err: unknown) => (err as { code?: string }).code === 'permission-denied',
  );
});

test('probeFirestoreRestReachability treats 200, 403, and 404 as reachable and network errors as unreachable', async () => {
  assert.equal(
    await probeFirestoreRestReachability((async () => new Response('', { status: 404 })) as unknown as typeof fetch),
    true,
  );
  assert.equal(
    await probeFirestoreRestReachability((async () => new Response('', { status: 503 })) as unknown as typeof fetch),
    false,
  );
  assert.equal(
    await probeFirestoreRestReachability((async () => {
      throw new Error('Failed to fetch');
    }) as unknown as typeof fetch),
    false,
  );
});

test('buildUserCommitPayload constructs atomic serverTimestamp transforms for create and update', () => {
  const createBody = buildUserCommitPayload({
    uid: 'user_123',
    fields: {
      uid: 'user_123',
      fullName: 'Aneel Kumar',
      email: 'aneelbheermani@gmail.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      attemptsCount: 0,
      createdAt: { sentinel: true },
      updatedAt: { sentinel: true },
    },
    serverTimestampFields: ['createdAt', 'updatedAt'],
    isCreate: true,
  });

  const createWrite = createBody.writes[0] as {
    currentDocument: { exists: boolean };
    updateTransforms: Array<{ fieldPath: string; setToServerValue: string }>;
    update: { fields: Record<string, unknown> };
  };
  assert.equal(createWrite.currentDocument.exists, false);
  assert.equal(createWrite.updateTransforms.length, 2);
  assert.equal('createdAt' in createWrite.update.fields, false);

  const updateBody = buildUserCommitPayload({
    uid: 'user_123',
    fields: {
      emailVerified: true,
      updatedAt: { sentinel: true },
    },
    serverTimestampFields: ['updatedAt'],
    isCreate: false,
  });
  const updateWrite = updateBody.writes[0] as {
    currentDocument: { exists: boolean };
    updateMask: { fieldPaths: string[] };
  };
  assert.equal(updateWrite.currentDocument.exists, true);
  assert.deepEqual(updateWrite.updateMask.fieldPaths, ['emailVerified']);
});

test('runPublishedTestsQueryViaRest, runStudentResultsQueryViaRest, and runAggregationCountViaRest decode REST responses cleanly', async () => {
  const tests = await runPublishedTestsQueryViaRest(
    'mockTests',
    25,
    'tok-1',
    (async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || '{}'));
      assert.equal(parsed.structuredQuery.from[0].collectionId, 'mockTests');
      assert.equal(parsed.structuredQuery.where.fieldFilter.field.fieldPath, 'isPublished');
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/p/databases/d/documents/mockTests/mock_1',
              fields: {
                title: { stringValue: 'SAU Full Mock Test 1' },
                isPublished: { booleanValue: true },
                mcqCount: { integerValue: '100' },
              },
            },
          },
        ]),
        { status: 200 },
      );
    }) as typeof fetch,
  );
  assert.equal(tests.length, 1);
  assert.equal(tests[0]?.id, 'mock_1');
  assert.equal(tests[0]?.data.mcqCount, 100);

  const attempts = await runStudentResultsQueryViaRest(
    'stu_1',
    25,
    'tok-1',
    (async () =>
      new Response(JSON.stringify([{ readTime: '2026-11-30T00:00:00Z' }]), {
        status: 200,
      })) as typeof fetch,
  );
  assert.deepEqual(attempts, []);

  const count = await runAggregationCountViaRest({
    collectionId: 'pastPapers',
    filters: [{ fieldPath: 'isPublished', value: true }],
    idToken: 'tok-1',
    fetchImpl: (async () =>
      new Response(
        JSON.stringify([{ result: { aggregateFields: { count: { integerValue: '5' } } } }]),
        { status: 200 },
      )) as typeof fetch,
  });
  assert.equal(count, 5);
});

test('slicePaginatedRestRows returns requested pageSize and accurate hasMore flag', () => {
  const exact = slicePaginatedRestRows(['a', 'b', 'c'], 3);
  assert.deepEqual(exact.rows, ['a', 'b', 'c']);
  assert.equal(exact.hasMore, false);

  const smaller = slicePaginatedRestRows(['a', 'b'], 10);
  assert.deepEqual(smaller.rows, ['a', 'b']);
  assert.equal(smaller.hasMore, false);

  const overflow = slicePaginatedRestRows(
    Array.from({ length: 11 }, (_, idx) => `item-${idx}`),
    10,
  );
  assert.equal(overflow.rows.length, 10);
  assert.equal(overflow.hasMore, true);

  const clamped = slicePaginatedRestRows(['a', 'b'], 0);
  assert.deepEqual(clamped.rows, ['a']);
  assert.equal(clamped.hasMore, true);
});

test('buildSubmitAttemptCommitPayload and submitTestAttemptViaRest atomically create attempt and increment attemptsCount', async () => {
  const payload = buildSubmitAttemptCommitPayload({
    uid: 'stu_1',
    attemptId: 'att_1',
    attemptDoc: {
      id: 'att_1',
      studentId: 'stu_1',
      obtainedMarks: 42,
      percentage: 42.5,
      createdAt: { sentinel: true },
    },
  });

  assert.equal(payload.writes.length, 2);
  const createWrite = payload.writes[0] as {
    currentDocument: { exists: boolean };
    update: { name: string; fields: Record<string, unknown> };
    updateTransforms: Array<{ fieldPath: string; setToServerValue: string }>;
  };
  assert.equal(createWrite.currentDocument.exists, false);
  assert.equal(createWrite.update.name.endsWith('/testAttempts/att_1'), true);
  assert.equal('createdAt' in createWrite.update.fields, false);
  assert.equal(createWrite.updateTransforms[0]?.fieldPath, 'createdAt');

  const transformWrite = payload.writes[1] as {
    transform: { document: string; fieldTransforms: Array<Record<string, unknown>> };
  };
  assert.equal(transformWrite.transform.document.endsWith('/users/stu_1'), true);
  assert.equal(transformWrite.transform.fieldTransforms.length, 2);

  await submitTestAttemptViaRest({
    uid: 'stu_1',
    attemptId: 'att_1',
    attemptDoc: { id: 'att_1', studentId: 'stu_1' },
    idToken: 'tok-1',
    fetchImpl: (async () => new Response(JSON.stringify({ writeResults: [{}, {}] }), { status: 200 })) as typeof fetch,
  });
});

test('fetchWithTimeout strips query params such as API key from timeout error messages', async () => {
  await assert.rejects(
    () =>
      fetchWithTimeout(
        'https://firestore.googleapis.com/v1/projects/p/databases/d/documents/websiteSettings/global?key=SECRET_KEY',
        {},
        15,
        ((_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const err = new Error('The operation was aborted');
              err.name = 'AbortError';
              reject(err);
            });
          })) as typeof fetch,
      ),
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      return msg.includes('Firestore REST request timed out') && !msg.includes('SECRET_KEY');
    },
  );
});

test('fetchSiteSettingsViaRestOrServer and fetchPublishedAnnouncementsViaRestOrServer fall back to /api/public/site-data when direct Firestore REST times out', async () => {
  clearDirectPublicRestStalled();
  const seenUrls: string[] = [];

  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seenUrls.push(url);
    if (url.startsWith('https://firestore.googleapis.com/')) {
      throw new Error('Failed to fetch');
    }
    if (url === '/api/public/site-data') {
      return new Response(
        JSON.stringify({
          isSeeded: true,
          settingsData: { siteName: 'SAU TAYARI', tagline: 'Server Fallback OK' },
          announcements: [{ id: 'ann-1', data: { title: 'Admissions Open', isPublished: true } }],
        }),
        { status: 200 },
      );
    }
    return new Response('Not found', { status: 404 });
  }) as unknown as typeof fetch;

  const settings = await fetchSiteSettingsViaRestOrServer(mockFetch);
  assert.equal(settings.exists, true);
  assert.equal(settings.data.siteName, 'SAU TAYARI');
  assert.equal(isDirectPublicRestBypassed(), true);

  // Second call immediately uses /api/public/site-data while direct public REST is bypassed
  const anns = await fetchPublishedAnnouncementsViaRestOrServer(50, mockFetch);
  assert.equal(anns.length, 1);
  assert.equal(anns[0]?.id, 'ann-1');
  assert.equal(seenUrls.filter((u) => u.startsWith('https://firestore.googleapis.com/')).length, 1);

  clearDirectPublicRestStalled();
});

test('fetchSiteSettingsViaRestOrServer never swallows permission-denied errors', async () => {
  clearDirectPublicRestStalled();
  await assert.rejects(
    () =>
      fetchSiteSettingsViaRestOrServer(
        (async () => new Response('Permission denied', { status: 403 })) as unknown as typeof fetch,
      ),
    (err: unknown) => (err as { code?: string }).code === 'permission-denied',
  );
});

test('listCollectionViaRest uses POST :runQuery for top-level and subcollection paths and tags 403 errors', async () => {
  const seenRequests: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
  const items = await listCollectionViaRest('mcqCategories', 'tok-1', 25, (async (url, init) => {
    seenRequests.push({
      url: String(url),
      method: init?.method || 'GET',
      body: JSON.parse(String(init?.body || '{}')) as Record<string, unknown>,
    });
    return new Response(
      JSON.stringify([
        {
          document: {
            name: 'projects/p/databases/d/documents/mcqCategories/cat_bio',
            fields: { name: { stringValue: 'Biology' } },
          },
        },
      ]),
      { status: 200 },
    );
  }) as typeof fetch);

  assert.equal(items.length, 1);
  assert.equal(items[0]?.id, 'cat_bio');
  assert.equal(items[0]?.data.name, 'Biology');
  assert.equal(seenRequests[0]?.method, 'POST');
  assert.equal(seenRequests[0]?.url.includes('/documents:runQuery'), true);
  assert.deepEqual(
    (seenRequests[0]?.body.structuredQuery as { from?: Array<{ collectionId?: string }> })?.from,
    [{ collectionId: 'mcqCategories' }],
  );

  let subUrl = '';
  let subColId = '';
  await listCollectionViaRest('/mockTests/m1/content/', 'tok-1', 10, (async (url, init) => {
    subUrl = String(url);
    const parsed = JSON.parse(String(init?.body || '{}')) as {
      structuredQuery?: { from?: Array<{ collectionId?: string }> };
    };
    subColId = parsed.structuredQuery?.from?.[0]?.collectionId || '';
    return new Response(JSON.stringify([{ readTime: '2026-12-01T00:00:00Z' }]), { status: 200 });
  }) as typeof fetch);
  assert.equal(subUrl.includes('/documents/mockTests/m1:runQuery'), true);
  assert.equal(subColId, 'content');

  await assert.rejects(
    () =>
      listCollectionViaRest(
        'mockTests',
        'tok-1',
        10,
        (async () => new Response('Missing or insufficient permissions.', { status: 403 })) as typeof fetch,
      ),
    (err: unknown) => (err as { code?: string }).code === 'permission-denied',
  );
});

test('runStructuredQueryViaRest encodes Date values as timestampValue and passes orderBy/GREATER_THAN_OR_EQUAL', async () => {
  const sampleDate = new Date('2026-12-03T00:00:00.000Z');
  assert.deepEqual(toRestValue(sampleDate), { timestampValue: '2026-12-03T00:00:00.000Z' });

  let capturedBody: Record<string, unknown> = {};
  const rows = await runStructuredQueryViaRest({
    collectionId: 'testAttempts',
    filters: [{ fieldPath: 'createdAt', op: 'GREATER_THAN_OR_EQUAL', value: sampleDate }],
    orderBy: [{ fieldPath: 'createdAt', direction: 'DESCENDING' }],
    limitCount: 10,
    idToken: 'tok-1',
    fetchImpl: (async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify([{ readTime: '2026-12-03T00:00:00Z' }]), { status: 200 });
    }) as typeof fetch,
  });

  assert.deepEqual(rows, []);
  const sq = capturedBody.structuredQuery as {
    where?: { fieldFilter?: { op?: string; value?: { timestampValue?: string } } };
    orderBy?: Array<{ field?: { fieldPath?: string }; direction?: string }>;
    limit?: number;
  };
  assert.equal(sq.where?.fieldFilter?.op, 'GREATER_THAN_OR_EQUAL');
  assert.equal(sq.where?.fieldFilter?.value?.timestampValue, '2026-12-03T00:00:00.000Z');
  assert.deepEqual(sq.orderBy, [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }]);
  assert.equal(sq.limit, 10);
});

test('runAggregationMetricViaRest handles sum and avg metrics including null avg', async () => {
  const sumVal = await runAggregationMetricViaRest({
    collectionId: 'mockTests',
    metric: 'sum',
    fieldPath: 'mcqCount',
    idToken: 'tok-1',
    fetchImpl: (async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || '{}')) as {
        structuredAggregationQuery?: {
          aggregations?: Array<{ alias?: string; sum?: { field?: { fieldPath?: string } } }>;
        };
      };
      assert.equal(parsed.structuredAggregationQuery?.aggregations?.[0]?.sum?.field?.fieldPath, 'mcqCount');
      return new Response(
        JSON.stringify([{ result: { aggregateFields: { sum: { integerValue: '240' } } } }]),
        { status: 200 },
      );
    }) as typeof fetch,
  });
  assert.equal(sumVal, 240);

  const avgVal = await runAggregationMetricViaRest({
    collectionId: 'testAttempts',
    metric: 'avg',
    fieldPath: 'percentage',
    idToken: 'tok-1',
    fetchImpl: (async () =>
      new Response(
        JSON.stringify([{ result: { aggregateFields: { avg: { doubleValue: 74.5 } } } }]),
        { status: 200 },
      )) as typeof fetch,
  });
  assert.equal(avgVal, 74.5);

  const emptyAvg = await runAggregationMetricViaRest({
    collectionId: 'testAttempts',
    metric: 'avg',
    fieldPath: 'percentage',
    idToken: 'tok-1',
    fetchImpl: (async () =>
      new Response(JSON.stringify([{ result: { aggregateFields: { avg: { nullValue: null } } } }]), {
        status: 200,
      })) as typeof fetch,
  });
  assert.equal(emptyAvg, null);
});

test('runPublishedNotesQueryViaRest requests maxCount + 1 and reports accurate hasMore cap state', async () => {
  let requestedLimit = 0;
  const pageResult = await runPublishedNotesQueryViaRest(
    'tok-notes',
    (async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || '{}')) as {
        structuredQuery?: { limit?: number };
      };
      requestedLimit = parsed.structuredQuery?.limit ?? 0;
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/p/databases/d/documents/notes/n1',
              fields: { title: { stringValue: 'Note 1' }, status: { stringValue: 'published' } },
            },
          },
          {
            document: {
              name: 'projects/p/databases/d/documents/notes/n2',
              fields: { title: { stringValue: 'Note 2' }, status: { stringValue: 'published' } },
            },
          },
          {
            document: {
              name: 'projects/p/databases/d/documents/notes/n3',
              fields: { title: { stringValue: 'Note 3' }, status: { stringValue: 'published' } },
            },
          },
        ]),
        { status: 200 },
      );
    }) as typeof fetch,
    2,
  );

  assert.equal(requestedLimit, 3);
  assert.equal(pageResult.rows.length, 2);
  assert.equal(pageResult.hasMore, true);
  assert.deepEqual(
    pageResult.rows.map((r) => r.id),
    ['n1', 'n2'],
  );
});

test('runStructuredQueryWithMetaViaRest passes startAt referenceValue cursors and returns documentName', async () => {
  const cursorName = 'projects/p/databases/d/documents/mockTests/m_prev';
  let sentStartAt: unknown = null;

  const rows = await runStructuredQueryWithMetaViaRest({
    collectionId: 'mockTests',
    orderBy: [{ fieldPath: '__name__', direction: 'ASCENDING' }],
    startAt: { values: [{ referenceValue: cursorName }], before: false },
    limitCount: 11,
    idToken: 'tok-admin',
    fetchImpl: (async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || '{}')) as {
        structuredQuery?: { startAt?: unknown };
      };
      sentStartAt = parsed.structuredQuery?.startAt;
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/p/databases/d/documents/mockTests/m_next',
              fields: { title: { stringValue: 'Next Mock' } },
            },
          },
        ]),
        { status: 200 },
      );
    }) as typeof fetch,
  });

  assert.deepEqual(sentStartAt, {
    values: [{ referenceValue: cursorName }],
    before: false,
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.documentName, 'projects/p/databases/d/documents/mockTests/m_next');
});

test('runAggregationMetricsViaRest decodes multi-field avg and sum aggregates safely', async () => {
  const metrics = await runAggregationMetricsViaRest({
    collectionId: 'testAttempts',
    aggregations: [
      { alias: 'avgPct', metric: 'avg', fieldPath: 'percentage' },
      { alias: 'sumCorrect', metric: 'sum', fieldPath: 'correctCount' },
      { alias: 'sumObtained', metric: 'sum', fieldPath: 'obtainedMarks' },
    ],
    idToken: 'tok-admin',
    fetchImpl: (async () =>
      new Response(
        JSON.stringify([
          {
            result: {
              aggregateFields: {
                avgPct: { doubleValue: 72.4 },
                sumCorrect: { integerValue: '450' },
                sumObtained: { integerValue: '450' },
              },
            },
          },
        ]),
        { status: 200 },
      )) as typeof fetch,
  });

  assert.deepEqual(metrics, {
    avgPct: 72.4,
    sumCorrect: 450,
    sumObtained: 450,
  });
});

test('buildPatchDocumentCommitPayload and patchDocumentViaRest update only specified fields with REQUEST_TIME', async () => {
  const payload = buildPatchDocumentCommitPayload({
    relativePath: 'websiteSettings/global',
    updates: {
      celebrations: {
        welcomeEnabled: true,
        newYearEnabled: true,
        newYearCampaignName: 'New Year 2027',
        newYearCampaignId: 'new-year-2027',
        newYearRevision: 2,
      },
    },
    serverTimestampFields: ['updatedAt'],
  });

  const write = payload.writes[0] as {
    currentDocument: { exists: boolean };
    updateMask: { fieldPaths: string[] };
    updateTransforms: Array<{ fieldPath: string; setToServerValue: string }>;
    update: { name: string; fields: Record<string, unknown> };
  };
  assert.equal(write.currentDocument.exists, true);
  assert.deepEqual(write.updateMask.fieldPaths, ['celebrations']);
  assert.deepEqual(write.updateTransforms, [
    { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
  ]);
  assert.equal(write.update.name.endsWith('/websiteSettings/global'), true);
  assert.equal('celebrations' in write.update.fields, true);

  let sentMethod = '';
  let sentAuth = '';
  await patchDocumentViaRest({
    relativePath: 'websiteSettings/global',
    updates: { celebrations: { welcomeEnabled: true, newYearEnabled: true } },
    idToken: 'admin-tok',
    fetchImpl: (async (_url, init) => {
      sentMethod = init?.method || '';
      sentAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
      return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
    }) as typeof fetch,
  });
  assert.equal(sentMethod, 'POST');
  assert.equal(sentAuth, 'Bearer admin-tok');

  await assert.rejects(
    () =>
      patchDocumentViaRest({
        relativePath: 'websiteSettings/global',
        updates: { celebrations: { welcomeEnabled: true, newYearEnabled: true } },
        idToken: 'student-tok',
        fetchImpl: (async () => new Response('Missing or insufficient permissions.', { status: 403 })) as typeof fetch,
      }),
    (err: unknown) => (err as { code?: string }).code === 'permission-denied',
  );
});

test('fetchSiteSettingsViaRestOrServer with forceRefresh attempts direct REST and passes ?fresh=1 on server fallback', async () => {
  clearDirectPublicRestStalled();
  markDirectPublicRestStalled(60_000);
  const seenUrls: string[] = [];

  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seenUrls.push(url);
    if (url.startsWith('https://firestore.googleapis.com/')) {
      throw new Error('Failed to fetch');
    }
    if (url === '/api/public/site-data?fresh=1') {
      return new Response(
        JSON.stringify({
          isSeeded: true,
          settingsData: {
            siteName: 'SAU TAYARI',
            celebrations: {
              welcomeEnabled: true,
              newYearEnabled: true,
              newYearCampaignName: 'New Year 2027',
              newYearCampaignId: 'new-year-2027',
              newYearRevision: 1,
            },
          },
          announcements: [],
        }),
        { status: 200 },
      );
    }
    return new Response('Unexpected URL: ' + url, { status: 404 });
  }) as unknown as typeof fetch;

  const res = await fetchSiteSettingsViaRestOrServer(mockFetch, true);
  assert.equal(res.exists, true);
  assert.equal(
    seenUrls.some((u) => u.startsWith('https://firestore.googleapis.com/')),
    true,
  );
  assert.equal(seenUrls.includes('/api/public/site-data?fresh=1'), true);
  clearDirectPublicRestStalled();
});
