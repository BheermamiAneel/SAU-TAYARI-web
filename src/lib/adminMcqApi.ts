import { auth } from './firebase';
import type { UploadReport } from '../shared/mcqBatch';
import type { ParseMCQResult } from '../shared/mcqParser';
import type { MCQOptions, OptionKey, TestKind } from '../shared/types';

export interface ServerUploadMcqPayload {
  testId: string;
  testKind: TestKind;
  mode: 'append' | 'replace';
  publishNow: boolean;
  idempotencyKey?: string;
  mcqs:
    | string
    | Array<{
        question: string;
        options: MCQOptions;
        correctOption: OptionKey;
        explanation: string;
      }>;
}

export interface AiChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiGenerateMcqPayload {
  testId?: string;
  testKind?: TestKind;
  testTitle?: string;
  testCategory?: string;
  prompt: string;
  count: number;
  difficulty: 'easy' | 'medium' | 'hard';
  mode?: 'append' | 'replace';
  publishNow?: boolean;
  autoUpload?: boolean;
  idempotencyKey?: string;
  messages?: AiChatHistoryItem[];
}

export interface AiGenerateMcqResponse {
  assistantMessage: string;
  parsed: ParseMCQResult;
  uploadReport?: UploadReport;
  model: string;
}

async function getFreshAdminBearerToken(): Promise<string> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in as the verified administrator first.');
  }
  return current.getIdToken(true);
}

async function postAuthorizedJson<T>(url: string, body: unknown): Promise<T> {
  const idToken = await getFreshAdminBearerToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    const errMsg =
      typeof json.error === 'string' && json.error.trim()
        ? json.error
        : `Request failed with status ${res.status}.`;
    throw new Error(errMsg);
  }

  return json as unknown as T;
}

export async function uploadMcqsViaServerEndpoint(
  payload: ServerUploadMcqPayload,
): Promise<UploadReport> {
  return postAuthorizedJson<UploadReport>('/api/admin/mcqs/upload', payload);
}

export async function generateMcqsViaAiStudioServer(
  payload: AiGenerateMcqPayload,
): Promise<AiGenerateMcqResponse> {
  return postAuthorizedJson<AiGenerateMcqResponse>('/api/admin/mcqs/ai-generate', payload);
}

export async function fetchServerUploadCapabilities(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  projectId?: string;
  databaseId?: string;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { ok: false, geminiConfigured: false };
  }
  return (await res.json()) as {
    ok: boolean;
    geminiConfigured: boolean;
    projectId?: string;
    databaseId?: string;
  };
}
