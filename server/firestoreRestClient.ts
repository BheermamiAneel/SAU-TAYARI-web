import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import { resolveTestDurationMinutes } from '../src/shared/testRules';
import type { MCQItem, TestKind } from '../src/shared/types';

export interface FirestoreRestDocument {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
  createTime?: string;
  updateTime?: string;
}

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export interface LoadedTestBundle {
  colName: 'mockTests' | 'pastPapers' | 'expectedPapers';
  summaryDocPath: string;
  summaryUpdateTime?: string;
  summaryRawFields: Record<string, FirestoreRestValue>;
  summaryData: Record<string, unknown>;
  draftDocPath: string;
  draftUpdateTime?: string;
  draftMcqs: MCQItem[];
  draftMeta: {
    title: string;
    category: string;
    description: string;
    durationMinutes: number;
    displayOrder: number;
    year?: number;
  };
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

export function testCollectionName(kind: TestKind): 'mockTests' | 'pastPapers' | 'expectedPapers' {
  if (kind === 'past_paper') return 'pastPapers';
  if (kind === 'expected_paper') return 'expectedPapers';
  return 'mockTests';
}

export function toFirestoreValue(val: unknown): FirestoreRestValue {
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
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function toFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

export function fromFirestoreDoc(doc: FirestoreRestDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export async function getDocumentRest(
  relativePath: string,
  idToken: string,
): Promise<FirestoreRestDocument | null> {
  const url = `${getFirestoreBaseUrl()}/${relativePath}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(
      `Firestore read failed (${res.status}) for ${relativePath}: ${bodyText || res.statusText}`,
    );
  }
  return (await res.json()) as FirestoreRestDocument;
}

export async function listCollectionRest(
  collectionPath: string,
  idToken: string,
  pageSize = 200,
): Promise<Array<{ id: string; data: Record<string, unknown>; rawFields: Record<string, FirestoreRestValue>; createTime?: string; updateTime?: string }>> {
  const cleanCol = collectionPath.replace(/^\/+/, '').replace(/\/+$/, '');
  const segments = cleanCol.split('/').filter(Boolean);
  if (segments.length === 0) {
    return [];
  }
  const collectionId = segments[segments.length - 1];
  const parentSubpath = segments.slice(0, -1).join('/');
  const runQueryUrl = parentSubpath
    ? `${getFirestoreBaseUrl()}/${parentSubpath}:runQuery`
    : `${getFirestoreBaseUrl()}:runQuery`;

  const items: Array<{
    id: string;
    data: Record<string, unknown>;
    rawFields: Record<string, FirestoreRestValue>;
    createTime?: string;
    updateTime?: string;
  }> = [];
  let lastDocName = '';

  for (let page = 0; page < 10; page += 1) {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId }],
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: pageSize,
    };
    if (lastDocName) {
      structuredQuery.startAt = {
        values: [{ referenceValue: lastDocName }],
        before: false,
      };
    }

    const res = await fetch(runQueryUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new Error(
        `Firestore list failed (${res.status}) for ${cleanCol}: ${bodyText || res.statusText}`,
      );
    }

    const rows = (await res.json()) as Array<{ document?: FirestoreRestDocument }>;
    let pageDocCount = 0;
    let newestDocName = '';

    for (const row of rows) {
      const doc = row.document;
      if (!doc?.name) continue;
      pageDocCount += 1;
      newestDocName = doc.name;
      const id = doc.name.split('/').pop() || '';
      if (!id) continue;
      items.push({
        id,
        data: fromFirestoreDoc(doc),
        rawFields: doc.fields || {},
        createTime: doc.createTime,
        updateTime: doc.updateTime,
      });
    }

    if (pageDocCount < pageSize || !newestDocName) break;
    lastDocName = newestDocName;
  }

  return items;
}

const PUBLIC_REST_TIMEOUT_MS = 8000;
const PUBLIC_BOOTSTRAP_CACHE_TTL_MS = 15_000;

let cachedPublicBootstrap: {
  expiresAtMs: number;
  value: {
    isSeeded: boolean;
    settingsData: Record<string, unknown> | null;
    announcements: Array<{ id: string; data: Record<string, unknown> }>;
  };
} | null = null;
let inflightPublicBootstrap: Promise<{
  isSeeded: boolean;
  settingsData: Record<string, unknown> | null;
  announcements: Array<{ id: string; data: Record<string, unknown> }>;
}> | null = null;

export function clearPublicBootstrapCacheForTests(): void {
  cachedPublicBootstrap = null;
  inflightPublicBootstrap = null;
}

export async function getPublicDocumentRest(
  relativePath: string,
  timeoutMs = PUBLIC_REST_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch,
): Promise<FirestoreRestDocument | null> {
  const cleanPath = relativePath.replace(/^\/+/, '');
  const url = `${getFirestoreBaseUrl()}/${cleanPath}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      signal: controller.signal,
    });
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new Error(
        `Public Firestore read failed (${res.status}) for ${cleanPath}: ${bodyText || res.statusText}`,
      );
    }
    return (await res.json()) as FirestoreRestDocument;
  } finally {
    clearTimeout(timer);
  }
}

export async function runPublicStructuredQueryRest(params: {
  collectionId: string;
  filters?: Array<{ fieldPath: string; op?: string; value: unknown }>;
  limitCount?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const {
    collectionId,
    filters = [],
    limitCount = 100,
    timeoutMs = PUBLIC_REST_TIMEOUT_MS,
    fetchImpl = fetch,
  } = params;
  const url = `${getFirestoreBaseUrl()}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit: limitCount,
  };
  if (filters.length === 1) {
    const f = filters[0];
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: f.fieldPath },
        op: f.op || 'EQUAL',
        value: toFirestoreValue(f.value),
      },
    };
  } else if (filters.length > 1) {
    structuredQuery.where = {
      compositeFilter: {
        op: 'AND',
        filters: filters.map((f) => ({
          fieldFilter: {
            field: { fieldPath: f.fieldPath },
            op: f.op || 'EQUAL',
            value: toFirestoreValue(f.value),
          },
        })),
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new Error(
        `Public Firestore query failed (${res.status}) for ${collectionId}: ${bodyText || res.statusText}`,
      );
    }
    const rows = (await res.json()) as Array<{ document?: FirestoreRestDocument }>;
    const out: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const row of rows) {
      if (!row.document?.name) continue;
      const id = row.document.name.split('/').pop() || '';
      if (!id) continue;
      out.push({
        id,
        data: fromFirestoreDoc(row.document),
      });
    }
    return out;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicSiteBootstrapViaRest(options?: {
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  isSeeded: boolean;
  settingsData: Record<string, unknown> | null;
  announcements: Array<{ id: string; data: Record<string, unknown> }>;
}> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const fetchImpl = options?.fetchImpl || fetch;
  const now = Date.now();
  if (!forceRefresh && cachedPublicBootstrap && cachedPublicBootstrap.expiresAtMs > now) {
    return cachedPublicBootstrap.value;
  }
  if (!forceRefresh && inflightPublicBootstrap) {
    return inflightPublicBootstrap;
  }

  const run = (async () => {
    const [settingsDoc, announcements] = await Promise.all([
      getPublicDocumentRest('websiteSettings/global', PUBLIC_REST_TIMEOUT_MS, fetchImpl),
      runPublicStructuredQueryRest({
        collectionId: 'announcements',
        filters: [
          { fieldPath: 'isPublished', value: true },
          { fieldPath: 'isArchived', value: false },
        ],
        limitCount: 100,
        timeoutMs: PUBLIC_REST_TIMEOUT_MS,
        fetchImpl,
      }),
    ]);

    const value = {
      isSeeded: Boolean(settingsDoc),
      settingsData: settingsDoc ? fromFirestoreDoc(settingsDoc) : null,
      announcements,
    };
    cachedPublicBootstrap = {
      expiresAtMs: Date.now() + PUBLIC_BOOTSTRAP_CACHE_TTL_MS,
      value,
    };
    return value;
  })().finally(() => {
    inflightPublicBootstrap = null;
  });

  if (!forceRefresh) {
    inflightPublicBootstrap = run;
  }
  return run;
}

export async function upsertDocumentRest(params: {
  relativePath: string;
  fields: Record<string, unknown>;
  idToken: string;
  serverTimestampFields?: string[];
  preserveCreatedAtFrom?: Record<string, FirestoreRestValue>;
}): Promise<{ updateTime?: string }> {
  const {
    relativePath,
    fields,
    idToken,
    serverTimestampFields = ['updatedAt'],
    preserveCreatedAtFrom,
  } = params;
  const rootPath = getDatabaseRootPath();
  const restFields = toFirestoreFields(fields);

  for (const tsField of serverTimestampFields) {
    delete restFields[tsField];
  }
  if (preserveCreatedAtFrom?.createdAt) {
    restFields.createdAt = preserveCreatedAtFrom.createdAt;
  }

  const transforms = serverTimestampFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));

  const res = await fetch(getFirestoreCommitUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${rootPath}/${relativePath}`,
            fields: restFields,
          },
          ...(transforms.length > 0 ? { updateTransforms: transforms } : {}),
        },
      ],
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(
      `Firestore write failed (${res.status}) for ${relativePath}: ${bodyText || res.statusText}`,
    );
  }

  const json = (await res.json()) as { writeResults?: Array<{ updateTime?: string }> };
  return { updateTime: json.writeResults?.[0]?.updateTime };
}

export async function patchDocumentRest(params: {
  relativePath: string;
  updates: Record<string, unknown>;
  idToken: string;
  serverTimestampFields?: string[];
}): Promise<{ updateTime?: string }> {
  const {
    relativePath,
    updates,
    idToken,
    serverTimestampFields = ['updatedAt'],
  } = params;
  const rootPath = getDatabaseRootPath();
  const restFields = toFirestoreFields(updates);
  for (const tsField of serverTimestampFields) {
    delete restFields[tsField];
  }
  const fieldPaths = Object.keys(restFields);

  const transforms = serverTimestampFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));

  const res = await fetch(getFirestoreCommitUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${rootPath}/${relativePath}`,
            fields: restFields,
          },
          updateMask: {
            fieldPaths,
          },
          ...(transforms.length > 0 ? { updateTransforms: transforms } : {}),
        },
      ],
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(
      `Firestore patch failed (${res.status}) for ${relativePath}: ${bodyText || res.statusText}`,
    );
  }

  const json = (await res.json()) as { writeResults?: Array<{ updateTime?: string }> };
  return { updateTime: json.writeResults?.[0]?.updateTime };
}

export async function loadTestBundleViaRest(params: {
  testId: string;
  testKind: TestKind;
  idToken: string;
}): Promise<LoadedTestBundle | null> {
  const { testId, testKind, idToken } = params;
  const colName = testCollectionName(testKind);
  const summaryDocPath = `${colName}/${testId}`;
  const draftDocPath = `${colName}/${testId}/content/draft`;

  const [summaryDoc, draftDoc] = await Promise.all([
    getDocumentRest(summaryDocPath, idToken),
    getDocumentRest(draftDocPath, idToken),
  ]);

  if (!summaryDoc) {
    return null;
  }

  const summaryRawFields = summaryDoc.fields || {};
  const summaryData = fromFirestoreDoc(summaryDoc);
  const draftData = draftDoc ? fromFirestoreDoc(draftDoc) : {};

  const rawTitle = String(draftData.title || summaryData.title || 'SAU Practice Test').trim();
  const safeTitle = rawTitle.length >= 2 ? rawTitle.slice(0, 200) : 'SAU Practice Test';
  const rawCategory = String(draftData.category || summaryData.category || 'General Science').trim();
  const safeCategory = rawCategory.length >= 1 ? rawCategory.slice(0, 120) : 'General Science';
  const safeDescription = String(draftData.description ?? summaryData.description ?? '').slice(0, 1500);
  const rawDuration = Number(draftData.durationMinutes || summaryData.durationMinutes || 20);
  const safeDuration = resolveTestDurationMinutes(testKind, rawDuration);
  const rawOrder = Number(draftData.displayOrder ?? summaryData.displayOrder ?? 1);
  const safeOrder = Math.max(0, Math.min(10000, Math.round(Number.isFinite(rawOrder) ? rawOrder : 1)));

  const yearVal =
    testKind === 'past_paper'
      ? Math.max(
          1990,
          Math.min(2100, Math.round(Number(draftData.year || summaryData.year || 2025))),
        )
      : undefined;

  const rawMcqs = Array.isArray(draftData.mcqs) ? (draftData.mcqs as MCQItem[]) : [];
  const draftMcqs = [...rawMcqs].sort((a, b) => (a.order || 0) - (b.order || 0));

  return {
    colName,
    summaryDocPath,
    summaryUpdateTime: summaryDoc.updateTime,
    summaryRawFields,
    summaryData,
    draftDocPath,
    draftUpdateTime: draftDoc?.updateTime,
    draftMcqs,
    draftMeta: {
      title: safeTitle,
      category: safeCategory,
      description: safeDescription,
      durationMinutes: safeDuration,
      displayOrder: safeOrder,
      ...(typeof yearVal === 'number' ? { year: yearVal } : {}),
    },
  };
}

export async function commitMcqBatchViaRest(params: {
  bundle: LoadedTestBundle;
  testKind: TestKind;
  mcqs: MCQItem[];
  publishNow: boolean;
  idToken: string;
}): Promise<{ updateTime?: string }> {
  const { bundle, testKind, mcqs, publishNow, idToken } = params;
  const rootPath = getDatabaseRootPath();
  const wasPublished = Boolean(bundle.summaryData.isPublished);
  const nextPublishedState = publishNow ? true : wasPublished;
  const nextHasUnpublishedDraft = publishNow ? false : true;
  const nextSummaryMcqCount =
    publishNow || !wasPublished ? mcqs.length : Number(bundle.summaryData.mcqCount || 0);

  const safeDuration = resolveTestDurationMinutes(testKind, bundle.draftMeta.durationMinutes);
  const contentFieldsObj: Record<string, unknown> = {
    title: bundle.draftMeta.title,
    category: bundle.draftMeta.category,
    description: bundle.draftMeta.description,
    durationMinutes: safeDuration,
    displayOrder: bundle.draftMeta.displayOrder,
    mcqs,
  };
  if (testKind === 'past_paper' && typeof bundle.draftMeta.year === 'number') {
    contentFieldsObj.year = bundle.draftMeta.year;
  }
  const contentFields = toFirestoreFields(contentFieldsObj);

  // Preserve exact createdAt timestampValue & immutable fields from existing summary document
  const summaryFields: Record<string, FirestoreRestValue> = {
    ...bundle.summaryRawFields,
    title: toFirestoreValue(publishNow ? bundle.draftMeta.title : String(bundle.summaryData.title || bundle.draftMeta.title)),
    category: toFirestoreValue(publishNow ? bundle.draftMeta.category : String(bundle.summaryData.category || bundle.draftMeta.category)),
    description: toFirestoreValue(publishNow ? bundle.draftMeta.description : String(bundle.summaryData.description ?? bundle.draftMeta.description)),
    durationMinutes: toFirestoreValue(
      testKind === 'mock'
        ? safeDuration
        : publishNow
          ? safeDuration
          : Number(bundle.summaryData.durationMinutes || safeDuration),
    ),
    displayOrder: toFirestoreValue(publishNow ? bundle.draftMeta.displayOrder : Number(bundle.summaryData.displayOrder ?? bundle.draftMeta.displayOrder)),
    mcqCount: toFirestoreValue(nextSummaryMcqCount),
    isPublished: toFirestoreValue(nextPublishedState),
    ...(publishNow ? { isArchived: toFirestoreValue(false) } : {}),
    hasUnpublishedDraft: toFirestoreValue(nextHasUnpublishedDraft),
  };
  if (testKind === 'past_paper' && typeof bundle.draftMeta.year === 'number') {
    summaryFields.year = toFirestoreValue(
      publishNow ? bundle.draftMeta.year : Number(bundle.summaryData.year || bundle.draftMeta.year),
    );
  }
  delete summaryFields.updatedAt;

  const writes: Array<Record<string, unknown>> = [
    {
      update: {
        name: `${rootPath}/${bundle.draftDocPath}`,
        fields: contentFields,
      },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    },
  ];

  if (publishNow) {
    const publishedDocPath = bundle.draftDocPath.replace(/\/content\/draft$/, '/content/published');
    writes.push({
      update: {
        name: `${rootPath}/${publishedDocPath}`,
        fields: contentFields,
      },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    });
  }

  writes.push({
    update: {
      name: `${rootPath}/${bundle.summaryDocPath}`,
      fields: summaryFields,
    },
    ...(bundle.summaryUpdateTime
      ? { currentDocument: { updateTime: bundle.summaryUpdateTime } }
      : {}),
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
  });

  const res = await fetch(getFirestoreCommitUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ writes }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(
      `Firestore batch commit failed (${res.status}): ${bodyText || res.statusText}`,
    );
  }

  const json = (await res.json()) as { writeResults?: Array<{ updateTime?: string }> };
  const lastResult = json.writeResults?.[json.writeResults.length - 1];
  return { updateTime: lastResult?.updateTime };
}
