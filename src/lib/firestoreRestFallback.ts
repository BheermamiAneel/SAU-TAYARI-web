import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export const DEFAULT_FIRESTORE_SDK_TIMEOUT_MS = 6000;
export const DEFAULT_FIRESTORE_REST_TIMEOUT_MS = 10_000;
export const PUBLIC_DIRECT_REST_TIMEOUT_MS = 6000;
const SDK_WEBCHANNEL_BYPASS_TTL_MS = 120_000;

export type FirestoreClientRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { referenceValue: string }
  | { arrayValue: { values?: FirestoreClientRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreClientRestValue> } };

export interface FirestoreClientRestDoc {
  name: string;
  fields?: Record<string, FirestoreClientRestValue>;
  createTime?: string;
  updateTime?: string;
}

export interface RestStructuredFilter {
  fieldPath: string;
  op?:
    | 'EQUAL'
    | 'NOT_EQUAL'
    | 'GREATER_THAN'
    | 'GREATER_THAN_OR_EQUAL'
    | 'LESS_THAN'
    | 'LESS_THAN_OR_EQUAL';
  value: unknown;
}

export interface RestStructuredOrderBy {
  fieldPath: string;
  direction?: 'ASCENDING' | 'DESCENDING';
}

export interface RestStructuredCursor {
  values: FirestoreClientRestValue[];
  before?: boolean;
}

export interface RestStructuredRow {
  id: string;
  documentName: string;
  rawFields?: Record<string, FirestoreClientRestValue>;
  data: Record<string, unknown>;
}

let sdkWebChannelBypassedUntilMs = 0;
let directPublicRestBypassedUntilMs = 0;

export function isSdkWebChannelBypassed(nowMs = Date.now()): boolean {
  return sdkWebChannelBypassedUntilMs > nowMs;
}

export function markSdkWebChannelStalled(
  ttlMs = SDK_WEBCHANNEL_BYPASS_TTL_MS,
  nowMs = Date.now(),
): void {
  sdkWebChannelBypassedUntilMs = Math.max(sdkWebChannelBypassedUntilMs, nowMs + Math.max(1000, ttlMs));
}

export function clearSdkWebChannelStalled(): void {
  sdkWebChannelBypassedUntilMs = 0;
}

export function isDirectPublicRestBypassed(nowMs = Date.now()): boolean {
  return directPublicRestBypassedUntilMs > nowMs;
}

export function markDirectPublicRestStalled(
  ttlMs = SDK_WEBCHANNEL_BYPASS_TTL_MS,
  nowMs = Date.now(),
): void {
  directPublicRestBypassedUntilMs = Math.max(
    directPublicRestBypassedUntilMs,
    nowMs + Math.max(1000, ttlMs),
  );
}

export function clearDirectPublicRestStalled(): void {
  directPublicRestBypassedUntilMs = 0;
}

function getDatabaseRootPath(): string {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `projects/${projectId}/databases/${databaseId}/documents`;
}

function getFirestoreBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/${getDatabaseRootPath()}`;
}

function getFirestoreCommitUrl(): string {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:commit`;
}

export function createFirestoreUnavailableError(message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = 'unavailable';
  return err;
}

export async function withFirestoreSdkTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs = DEFAULT_FIRESTORE_SDK_TIMEOUT_MS,
): Promise<T> {
  const opPromise = Promise.resolve().then(operation);
  // Prevent late unhandled rejection warnings if the timeout wins first
  opPromise.catch(() => {});

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      opPromise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            createFirestoreUnavailableError(
              `Firestore backend did not respond within ${Math.round(timeoutMs / 1000)} seconds.`,
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const safeUrl = url.split('?')[0];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'AbortError' || error.message.toLowerCase().includes('abort'))
    ) {
      throw createFirestoreUnavailableError(`Firestore REST request timed out for ${safeUrl}`);
    }
    throw createFirestoreUnavailableError(
      error instanceof Error ? error.message : 'Network error calling Firestore REST API',
    );
  } finally {
    clearTimeout(timer);
  }
}

export function isFirestoreOfflineOrUnavailableError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return false;
  }
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  if (msg.includes('missing or insufficient permissions')) {
    return false;
  }
  if (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'firestore/deadline-exceeded'
  ) {
    return true;
  }
  return (
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('backend did not respond') ||
    msg.includes('backend didn\'t respond') ||
    msg.includes('network error') ||
    msg.includes('failed to fetch') ||
    msg.includes('timed out')
  );
}

export function fromRestValue(val: FirestoreClientRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('referenceValue' in val) return val.referenceValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromRestValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromRestValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeRestDoc(doc: FirestoreClientRestDoc): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromRestValue(v);
  }
  return out;
}

export function toRestValue(val: unknown): FirestoreClientRestValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toRestValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreClientRestValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function buildRestError(status: number, bodyText: string, path: string): Error {
  const err = new Error(
    `Firestore REST failed (${status}) for ${path}: ${bodyText || 'Request failed'}`,
  ) as Error & { code?: string };
  if (status === 401 || status === 403) {
    err.code = 'permission-denied';
  } else if (status >= 500 || status === 429) {
    err.code = 'unavailable';
  }
  return err;
}

function buildRestWhereClause(filters: RestStructuredFilter[]): Record<string, unknown> | undefined {
  if (filters.length === 0) return undefined;
  const fieldFilters = filters.map((filter) => ({
    fieldFilter: {
      field: { fieldPath: filter.fieldPath },
      op: filter.op || 'EQUAL',
      value: toRestValue(filter.value),
    },
  }));
  if (fieldFilters.length === 1) {
    return fieldFilters[0];
  }
  return {
    compositeFilter: {
      op: 'AND',
      filters: fieldFilters,
    },
  };
}

export async function probeFirestoreRestReachability(
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const url = `${getFirestoreBaseUrl()}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'announcements' }],
            where: buildRestWhereClause([
              { fieldPath: 'isPublished', value: true },
              { fieldPath: 'isArchived', value: false },
            ]),
            limit: 1,
          },
        }),
      },
      6000,
      fetchImpl,
    );
    return res.status === 200 || res.status === 404 || res.status === 403;
  } catch {
    return false;
  }
}

export async function getDocumentViaRest(
  relativePath: string,
  idToken?: string | null,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
): Promise<{ exists: boolean; data: Record<string, unknown> }> {
  const cleanPath = relativePath.replace(/^\/+/, '');
  const query = `?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const url = `${getFirestoreBaseUrl()}/${cleanPath}${query}`;
  const headers: Record<string, string> = {};
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      headers,
    },
    timeoutMs,
    fetchImpl,
  );

  if (res.status === 404) {
    return { exists: false, data: {} };
  }
  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, cleanPath);
  }

  const json = (await res.json()) as FirestoreClientRestDoc;
  return {
    exists: true,
    data: decodeRestDoc(json),
  };
}

export async function runStructuredQueryWithMetaViaRest(params: {
  collectionId: string;
  parentPath?: string;
  filters?: RestStructuredFilter[];
  orderBy?: RestStructuredOrderBy[];
  startAt?: RestStructuredCursor;
  limitCount?: number;
  idToken?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<RestStructuredRow[]> {
  const {
    collectionId,
    parentPath = '',
    filters = [],
    orderBy = [],
    startAt,
    limitCount,
    idToken,
    fetchImpl = fetch,
    timeoutMs = DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
  } = params;

  const cleanParent = parentPath.replace(/^\/+|\/+$/g, '');
  const baseEndpoint = cleanParent
    ? `${getFirestoreBaseUrl()}/${cleanParent}:runQuery`
    : `${getFirestoreBaseUrl()}:runQuery`;
  const url = `${baseEndpoint}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
  };
  const whereClause = buildRestWhereClause(filters);
  if (whereClause) {
    structuredQuery.where = whereClause;
  }
  if (orderBy.length > 0) {
    structuredQuery.orderBy = orderBy.map((o) => ({
      field: { fieldPath: o.fieldPath },
      direction: o.direction || 'ASCENDING',
    }));
  }
  if (startAt && startAt.values.length > 0) {
    structuredQuery.startAt = {
      values: startAt.values,
      before: Boolean(startAt.before),
    };
  }
  if (typeof limitCount === 'number' && limitCount > 0) {
    structuredQuery.limit = limitCount;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ structuredQuery }),
    },
    timeoutMs,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    const errorPath = cleanParent ? `${cleanParent}/${collectionId}` : collectionId;
    throw buildRestError(res.status, bodyText, errorPath);
  }

  const rows = (await res.json()) as Array<{ document?: FirestoreClientRestDoc }>;
  const results: RestStructuredRow[] = [];
  for (const row of rows) {
    if (!row.document?.name) continue;
    const id = row.document.name.split('/').pop() || '';
    if (!id) continue;
    results.push({
      id,
      documentName: row.document.name,
      rawFields: row.document.fields,
      data: decodeRestDoc(row.document),
    });
  }
  return results;
}

export async function runStructuredQueryViaRest(params: {
  collectionId: string;
  parentPath?: string;
  filters?: RestStructuredFilter[];
  orderBy?: RestStructuredOrderBy[];
  startAt?: RestStructuredCursor;
  limitCount?: number;
  idToken?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const rows = await runStructuredQueryWithMetaViaRest(params);
  return rows.map((row) => ({ id: row.id, data: row.data }));
}

export interface RestAggregationSpec {
  alias: string;
  metric: 'count' | 'sum' | 'avg';
  fieldPath?: string;
}

export async function runAggregationMetricsViaRest(params: {
  collectionId: string;
  aggregations: RestAggregationSpec[];
  filters?: RestStructuredFilter[];
  idToken?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<Record<string, number | null>> {
  const {
    collectionId,
    aggregations,
    filters = [],
    idToken,
    fetchImpl = fetch,
  } = params;
  const url = `${getFirestoreBaseUrl()}:runAggregationQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
  };
  const whereClause = buildRestWhereClause(filters);
  if (whereClause) {
    structuredQuery.where = whereClause;
  }

  const aggregationDefs = aggregations.map((agg) =>
    agg.metric === 'count'
      ? { alias: agg.alias, count: {} }
      : agg.metric === 'sum'
        ? { alias: agg.alias, sum: { field: { fieldPath: agg.fieldPath || '' } } }
        : { alias: agg.alias, avg: { field: { fieldPath: agg.fieldPath || '' } } },
  );

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery,
          aggregations: aggregationDefs,
        },
      }),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(
      res.status,
      bodyText,
      `${collectionId}:${aggregations.map((a) => a.alias).join(',')}`,
    );
  }

  const rows = (await res.json()) as Array<{
    result?: { aggregateFields?: Record<string, FirestoreClientRestValue> };
  }>;
  const fields = rows[0]?.result?.aggregateFields || {};
  const output: Record<string, number | null> = {};
  for (const agg of aggregations) {
    const rawVal = fromRestValue(fields[agg.alias]);
    if (rawVal === null || rawVal === undefined) {
      output[agg.alias] = agg.metric === 'avg' ? null : 0;
      continue;
    }
    const parsed = Number(rawVal);
    output[agg.alias] = Number.isFinite(parsed) ? parsed : agg.metric === 'avg' ? null : 0;
  }
  return output;
}

export async function runAggregationMetricViaRest(params: {
  collectionId: string;
  metric: 'count' | 'sum' | 'avg';
  fieldPath?: string;
  filters?: RestStructuredFilter[];
  idToken?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<number | null> {
  const {
    collectionId,
    metric,
    fieldPath,
    filters = [],
    idToken,
    fetchImpl = fetch,
  } = params;
  const url = `${getFirestoreBaseUrl()}:runAggregationQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
  };
  const whereClause = buildRestWhereClause(filters);
  if (whereClause) {
    structuredQuery.where = whereClause;
  }

  const alias = metric;
  const aggregationDef =
    metric === 'count'
      ? { alias, count: {} }
      : metric === 'sum'
        ? { alias, sum: { field: { fieldPath: fieldPath || '' } } }
        : { alias, avg: { field: { fieldPath: fieldPath || '' } } };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery,
          aggregations: [aggregationDef],
        },
      }),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, `${collectionId}:${metric}`);
  }

  const rows = (await res.json()) as Array<{
    result?: { aggregateFields?: Record<string, FirestoreClientRestValue> };
  }>;
  const rawVal = fromRestValue(rows[0]?.result?.aggregateFields?.[alias]);
  if (rawVal === null || rawVal === undefined) {
    return metric === 'avg' ? null : 0;
  }
  const parsed = Number(rawVal);
  return Number.isFinite(parsed) ? parsed : metric === 'avg' ? null : 0;
}

export async function runAggregationCountViaRest(params: {
  collectionId: string;
  filters?: RestStructuredFilter[];
  idToken?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<number> {
  const count = await runAggregationMetricViaRest({
    collectionId: params.collectionId,
    metric: 'count',
    filters: params.filters,
    idToken: params.idToken,
    fetchImpl: params.fetchImpl,
  });
  return count ?? 0;
}

export async function runPublishedAnnouncementsQueryViaRest(
  maxCount: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  return runStructuredQueryViaRest({
    collectionId: 'announcements',
    filters: [
      { fieldPath: 'isPublished', value: true },
      { fieldPath: 'isArchived', value: false },
    ],
    limitCount: maxCount,
    fetchImpl,
    timeoutMs,
  });
}

export interface PublicSiteBootstrapPayload {
  isSeeded: boolean;
  settingsData: Record<string, unknown> | null;
  announcements: Array<{ id: string; data: Record<string, unknown> }>;
}

let inflightServerSiteBootstrap: Promise<PublicSiteBootstrapPayload> | null = null;

export async function fetchPublicSiteBootstrapViaServerApi(
  fetchImpl: typeof fetch = fetch,
  forceRefresh = false,
): Promise<PublicSiteBootstrapPayload> {
  if (!forceRefresh && fetchImpl === fetch && inflightServerSiteBootstrap) {
    return inflightServerSiteBootstrap;
  }
  const url = forceRefresh ? '/api/public/site-data?fresh=1' : '/api/public/site-data';
  const run = (async () => {
    const res = await fetchWithTimeout(
      url,
      { method: 'GET' },
      8000,
      fetchImpl,
    );
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw buildRestError(res.status, bodyText, 'api/public/site-data');
    }
    return (await res.json()) as PublicSiteBootstrapPayload;
  })().finally(() => {
    if (!forceRefresh && fetchImpl === fetch) {
      inflightServerSiteBootstrap = null;
    }
  });

  if (!forceRefresh && fetchImpl === fetch) {
    inflightServerSiteBootstrap = run;
  }
  return run;
}

export async function fetchSiteSettingsViaRestOrServer(
  fetchImpl: typeof fetch = fetch,
  forceRefresh = false,
): Promise<{ exists: boolean; data: Record<string, unknown> }> {
  if (forceRefresh || !isDirectPublicRestBypassed()) {
    try {
      return await getDocumentViaRest(
        'websiteSettings/global',
        undefined,
        fetchImpl,
        PUBLIC_DIRECT_REST_TIMEOUT_MS,
      );
    } catch (error) {
      if (!isFirestoreOfflineOrUnavailableError(error)) {
        throw error;
      }
      markDirectPublicRestStalled();
    }
  }

  const bootstrap = await fetchPublicSiteBootstrapViaServerApi(fetchImpl, forceRefresh);
  if (!bootstrap.isSeeded || !bootstrap.settingsData) {
    return { exists: false, data: {} };
  }
  return { exists: true, data: bootstrap.settingsData };
}

export async function fetchPublishedAnnouncementsViaRestOrServer(
  maxCount: number,
  fetchImpl: typeof fetch = fetch,
  forceRefresh = false,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  if (forceRefresh || !isDirectPublicRestBypassed()) {
    try {
      return await runPublishedAnnouncementsQueryViaRest(
        maxCount,
        fetchImpl,
        PUBLIC_DIRECT_REST_TIMEOUT_MS,
      );
    } catch (error) {
      if (!isFirestoreOfflineOrUnavailableError(error)) {
        throw error;
      }
      markDirectPublicRestStalled();
    }
  }

  const bootstrap = await fetchPublicSiteBootstrapViaServerApi(fetchImpl, forceRefresh);
  return Array.isArray(bootstrap.announcements)
    ? bootstrap.announcements.slice(0, maxCount)
    : [];
}

export async function runPublishedTestsQueryViaRest(
  collectionId: 'mockTests' | 'pastPapers' | 'expectedPapers',
  maxCount: number,
  idToken?: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  return runStructuredQueryViaRest({
    collectionId,
    filters: [{ fieldPath: 'isPublished', value: true }],
    limitCount: maxCount,
    idToken,
    fetchImpl,
  });
}

export async function runStudentResultsQueryViaRest(
  uid: string,
  maxCount: number,
  idToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  return runStructuredQueryViaRest({
    collectionId: 'testAttempts',
    filters: [{ fieldPath: 'studentId', value: uid }],
    limitCount: maxCount,
    idToken,
    fetchImpl,
  });
}

export function slicePaginatedRestRows<T>(
  rows: T[],
  requestedPageSize: number,
): { rows: T[]; hasMore: boolean } {
  const safePageSize = Math.max(1, Math.floor(requestedPageSize));
  const hasMore = rows.length > safePageSize;
  return {
    rows: hasMore ? rows.slice(0, safePageSize) : rows,
    hasMore,
  };
}

export async function listCollectionViaRest(
  collectionPath: string,
  idToken?: string | null,
  pageSize = 300,
  fetchImpl: typeof fetch = fetch,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const cleanCol = collectionPath.replace(/^\/+|\/+$/g, '');
  const segments = cleanCol.split('/').filter(Boolean);
  if (segments.length === 0) {
    return [];
  }
  const collectionId = segments[segments.length - 1];
  const parentPath = segments.slice(0, -1).join('/');
  return runStructuredQueryViaRest({
    collectionId,
    parentPath,
    limitCount: pageSize,
    idToken,
    fetchImpl,
  });
}

export async function runPublishedNotesQueryViaRest(
  idToken: string,
  fetchImpl: typeof fetch = fetch,
  maxCount = 500,
): Promise<{ rows: Array<{ id: string; data: Record<string, unknown> }>; hasMore: boolean }> {
  const safeMax = Math.max(1, Math.floor(maxCount));
  const rawRows = await runStructuredQueryViaRest({
    collectionId: 'notes',
    filters: [
      { fieldPath: 'status', value: 'published' },
      { fieldPath: 'isArchived', value: false },
    ],
    limitCount: safeMax + 1,
    idToken,
    fetchImpl,
  });
  return slicePaginatedRestRows(rawRows, safeMax);
}

export function buildUserCommitPayload(params: {
  uid: string;
  fields: Record<string, unknown>;
  serverTimestampFields: string[];
  isCreate: boolean;
}): {
  writes: Array<Record<string, unknown>>;
} {
  const rootPath = getDatabaseRootPath();
  const restFields: Record<string, FirestoreClientRestValue> = {};
  for (const [k, v] of Object.entries(params.fields)) {
    if (v === undefined || params.serverTimestampFields.includes(k)) continue;
    restFields[k] = toRestValue(v);
  }

  const fieldPaths = Object.keys(restFields);
  const updateTransforms = params.serverTimestampFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));

  const write: Record<string, unknown> = {
    update: {
      name: `${rootPath}/users/${params.uid}`,
      fields: restFields,
    },
    currentDocument: { exists: !params.isCreate },
    ...(updateTransforms.length > 0 ? { updateTransforms } : {}),
  };

  if (!params.isCreate && fieldPaths.length > 0) {
    write.updateMask = { fieldPaths };
  }

  return { writes: [write] };
}

export async function createUserDocViaRest(
  uid: string,
  payload: Record<string, unknown>,
  idToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = buildUserCommitPayload({
    uid,
    fields: payload,
    serverTimestampFields: ['createdAt', 'updatedAt'],
    isCreate: true,
  });

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, `users/${uid}`);
  }
}

export async function updateUserDocViaRest(
  uid: string,
  updates: Record<string, unknown>,
  idToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = buildUserCommitPayload({
    uid,
    fields: updates,
    serverTimestampFields: ['updatedAt'],
    isCreate: false,
  });

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, `users/${uid}`);
  }
}

export async function upsertDocumentViaRest(params: {
  relativePath: string;
  fields: Record<string, unknown>;
  serverTimestampFields?: string[];
  idToken: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const {
    relativePath,
    fields,
    serverTimestampFields = [],
    idToken,
    fetchImpl = fetch,
  } = params;
  const cleanPath = relativePath.replace(/^\/+/, '');
  const rootPath = getDatabaseRootPath();
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;

  const restFields: Record<string, FirestoreClientRestValue> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || serverTimestampFields.includes(k)) continue;
    restFields[k] = toRestValue(v);
  }

  const write: Record<string, unknown> = {
    update: {
      name: `${rootPath}/${cleanPath}`,
      fields: restFields,
    },
  };
  if (serverTimestampFields.length > 0) {
    write.updateTransforms = serverTimestampFields.map((fieldPath) => ({
      fieldPath,
      setToServerValue: 'REQUEST_TIME',
    }));
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ writes: [write] }),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, cleanPath);
  }
}

export function buildPatchDocumentCommitPayload(params: {
  relativePath: string;
  updates: Record<string, unknown>;
  serverTimestampFields?: string[];
}): { writes: Array<Record<string, unknown>> } {
  const cleanPath = params.relativePath.replace(/^\/+/, '');
  const rootPath = getDatabaseRootPath();
  const tsFields = params.serverTimestampFields || [];
  const restFields: Record<string, FirestoreClientRestValue> = {};
  for (const [k, v] of Object.entries(params.updates)) {
    if (v === undefined || tsFields.includes(k)) continue;
    restFields[k] = toRestValue(v);
  }
  const fieldPaths = Object.keys(restFields);
  const write: Record<string, unknown> = {
    update: {
      name: `${rootPath}/${cleanPath}`,
      fields: restFields,
    },
    currentDocument: { exists: true },
  };
  if (fieldPaths.length > 0) {
    write.updateMask = { fieldPaths };
  }
  if (tsFields.length > 0) {
    write.updateTransforms = tsFields.map((fieldPath) => ({
      fieldPath,
      setToServerValue: 'REQUEST_TIME',
    }));
  }
  return { writes: [write] };
}

export async function patchDocumentViaRest(params: {
  relativePath: string;
  updates: Record<string, unknown>;
  serverTimestampFields?: string[];
  idToken: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const {
    relativePath,
    updates,
    serverTimestampFields = ['updatedAt'],
    idToken,
    fetchImpl = fetch,
  } = params;
  const cleanPath = relativePath.replace(/^\/+/, '');
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = buildPatchDocumentCommitPayload({
    relativePath: cleanPath,
    updates,
    serverTimestampFields,
  });

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, cleanPath);
  }
}

export async function deleteDocumentViaRest(
  relativePath: string,
  idToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const cleanPath = relativePath.replace(/^\/+/, '');
  const url = `${getFirestoreBaseUrl()}/${cleanPath}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );
  if (!res.ok && res.status !== 404) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, cleanPath);
  }
}

export function buildSubmitAttemptCommitPayload(params: {
  uid: string;
  attemptId: string;
  attemptDoc: Record<string, unknown>;
}): { writes: Array<Record<string, unknown>> } {
  const rootPath = getDatabaseRootPath();
  const restFields: Record<string, FirestoreClientRestValue> = {};
  for (const [k, v] of Object.entries(params.attemptDoc)) {
    if (v === undefined || k === 'createdAt') continue;
    restFields[k] = toRestValue(v);
  }

  return {
    writes: [
      {
        update: {
          name: `${rootPath}/testAttempts/${params.attemptId}`,
          fields: restFields,
        },
        currentDocument: { exists: false },
        updateTransforms: [
          {
            fieldPath: 'createdAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      },
      {
        transform: {
          document: `${rootPath}/users/${params.uid}`,
          fieldTransforms: [
            {
              fieldPath: 'attemptsCount',
              increment: { integerValue: '1' },
            },
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      },
    ],
  };
}

export async function submitTestAttemptViaRest(params: {
  uid: string;
  attemptId: string;
  attemptDoc: Record<string, unknown>;
  idToken: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const { uid, attemptId, attemptDoc, idToken, fetchImpl = fetch } = params;
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = buildSubmitAttemptCommitPayload({ uid, attemptId, attemptDoc });

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, `testAttempts/${attemptId}`);
  }
}

export async function saveStudentNotificationStateViaRest(
  uid: string,
  payload: {
    uid: string;
    readIds: string[];
    readAllBeforeMs: number;
  },
  idToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const rootPath = getDatabaseRootPath();
  const url = `${getFirestoreCommitUrl()}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = {
    writes: [
      {
        update: {
          name: `${rootPath}/users/${uid}/notificationState/default`,
          fields: {
            uid: toRestValue(payload.uid),
            readIds: toRestValue(payload.readIds),
            readAllBeforeMs: toRestValue(payload.readAllBeforeMs),
          },
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      },
    ],
  };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    },
    DEFAULT_FIRESTORE_REST_TIMEOUT_MS,
    fetchImpl,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw buildRestError(res.status, bodyText, `users/${uid}/notificationState/default`);
  }
}

