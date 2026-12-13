import type { TestAttempt, TestKind } from './types';

export const DEFAULT_SAU_TAYARI_ORIGIN = 'https://sau-tayari.ai.studio';

export const SHARE_RESULT_CTA_LABEL = 'Share My Result & Challenge Friends';
export const INVITE_FRIENDS_CTA_LABEL = 'Invite Friends to Attempt This Test';

export interface ShareableTestUrlInput {
  testId?: string | null;
  testKind?: TestKind | string | null;
  origin?: string | null;
}

export interface ResultChallengeMessageInput {
  testTitle?: string | null;
  obtainedMarks?: number | null;
  totalMarks?: number | null;
  testUrl: string;
}

export interface TestInviteMessageInput {
  testTitle?: string | null;
  testUrl: string;
}

export interface AttemptSharePayload {
  testUrl: string;
  challengeMessage: string;
  challengeShareHref: string;
  inviteMessage: string;
  inviteShareHref: string;
}

function getFallbackCatalogPath(testKind?: TestKind | string | null): string {
  switch (testKind) {
    case 'past_paper':
      return '/past-papers';
    case 'expected_paper':
      return '/expected-papers';
    case 'mock':
    default:
      return '/mock-tests';
  }
}

export function resolvePublicOrigin(explicitOrigin?: string | null): string {
  if (typeof explicitOrigin === 'string' && explicitOrigin.trim()) {
    return explicitOrigin.trim().replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }

  const envUrl = (import.meta as { env?: Record<string, string | undefined> })?.env
    ?.VITE_PUBLIC_APP_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return DEFAULT_SAU_TAYARI_ORIGIN;
}

export function normalizeTestTitle(title?: string | null): string {
  if (typeof title !== 'string') {
    return 'SAU Tayari Practice Test';
  }
  const normalized = title.replace(/\s+/g, ' ').trim();
  return normalized || 'SAU Tayari Practice Test';
}

export function formatScoreValue(value?: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return '0';
  }
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function buildShareableTestUrl(input: ShareableTestUrlInput): string {
  const baseOrigin = resolvePublicOrigin(input.origin);
  const cleanTestId = typeof input.testId === 'string' ? input.testId.trim() : '';
  const normalizedKind: TestKind | null =
    input.testKind === 'mock' ||
    input.testKind === 'past_paper' ||
    input.testKind === 'expected_paper'
      ? input.testKind
      : null;

  if (!cleanTestId) {
    return `${baseOrigin}${getFallbackCatalogPath(normalizedKind)}`;
  }

  const encodedId = encodeURIComponent(cleanTestId);
  const query = normalizedKind ? `?kind=${encodeURIComponent(normalizedKind)}` : '';
  return `${baseOrigin}/test/${encodedId}/instructions${query}`;
}

export function buildResultChallengeWhatsAppMessage(
  input: ResultChallengeMessageInput,
): string {
  const testTitle = normalizeTestTitle(input.testTitle);
  const obtainedMarks = formatScoreValue(input.obtainedMarks);
  const totalMarks = formatScoreValue(input.totalMarks);
  const testUrl =
    typeof input.testUrl === 'string' && input.testUrl.trim()
      ? input.testUrl.trim()
      : `${DEFAULT_SAU_TAYARI_ORIGIN}/mock-tests`;

  return [
    '🎯 I just completed a test on SAU Tayari!',
    '',
    'Hey friends! 👋',
    '',
    'I have just attempted a highly focused practice test on SAU Tayari.',
    '',
    `📚 Test: ${testTitle}`,
    '',
    `📝 My Score: ${obtainedMarks}/${totalMarks}`,
    '',
    '🔥 Why should you attempt it?',
    '',
    '✅ Exam-oriented MCQs',
    '✅ SAU entry test preparation',
    '✅ Important concepts and focused questions',
    '✅ Exam-like practice experience',
    '✅ Check your preparation and identify weak areas',
    '',
    '🚀 CHALLENGE FOR YOU!',
    '',
    'Can you attempt this test and check your preparation too?',
    '',
    '🔗 Attempt the Test:',
    testUrl,
    '',
    '📖 SAU Tayari',
    'Prepare Smart. Achieve More.',
    '',
    'Free Entry Test Preparation Platform.',
  ].join('\n');
}

export function buildTestInviteWhatsAppMessage(input: TestInviteMessageInput): string {
  const testTitle = normalizeTestTitle(input.testTitle);
  const testUrl =
    typeof input.testUrl === 'string' && input.testUrl.trim()
      ? input.testUrl.trim()
      : `${DEFAULT_SAU_TAYARI_ORIGIN}/mock-tests`;

  return [
    '🎯 Prepare for Your SAU Entry Test!',
    '',
    'Hey! 👋',
    '',
    'I found a useful practice test on SAU Tayari and thought you might want to attempt it too.',
    '',
    `📚 Test: ${testTitle}`,
    '',
    '🔥 What makes it useful?',
    '',
    '✅ Exam-oriented MCQs',
    '✅ Focused entry test practice',
    '✅ Important concepts',
    '✅ Test yourself in an exam-like environment',
    '',
    "🚀 Don't just prepare — test your preparation!",
    '',
    '🔗 Attempt Here:',
    testUrl,
    '',
    '📖 SAU Tayari',
    'Prepare Smart. Achieve More.',
    '',
    'Free Entry Test Preparation Platform.',
  ].join('\n');
}

export function buildWhatsAppShareHref(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildAttemptSharePayload(
  attempt: Pick<
    TestAttempt,
    'testId' | 'testKind' | 'testTitle' | 'obtainedMarks' | 'totalQuestions'
  >,
  origin?: string | null,
): AttemptSharePayload {
  const testUrl = buildShareableTestUrl({
    testId: attempt.testId,
    testKind: attempt.testKind,
    origin,
  });

  const challengeMessage = buildResultChallengeWhatsAppMessage({
    testTitle: attempt.testTitle,
    obtainedMarks: attempt.obtainedMarks,
    totalMarks: attempt.totalQuestions,
    testUrl,
  });

  const inviteMessage = buildTestInviteWhatsAppMessage({
    testTitle: attempt.testTitle,
    testUrl,
  });

  return {
    testUrl,
    challengeMessage,
    challengeShareHref: buildWhatsAppShareHref(challengeMessage),
    inviteMessage,
    inviteShareHref: buildWhatsAppShareHref(inviteMessage),
  };
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback below.
  }

  if (typeof document === 'undefined') {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';

  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
