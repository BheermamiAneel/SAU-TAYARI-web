import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildAttemptSharePayload,
  buildResultChallengeWhatsAppMessage,
  buildShareableTestUrl,
  buildTestInviteWhatsAppMessage,
  buildWhatsAppShareHref,
  DEFAULT_SAU_TAYARI_ORIGIN,
  INVITE_FRIENDS_CTA_LABEL,
  SHARE_RESULT_CTA_LABEL,
} from './whatsappResultShare';

test('buildShareableTestUrl creates exact test instructions URL and omits private result IDs', () => {
  const url = buildShareableTestUrl({
    testId: 'mock-bio-01',
    testKind: 'mock',
    origin: 'https://sautayari.example.com/',
  });

  assert.equal(url, 'https://sautayari.example.com/test/mock-bio-01/instructions?kind=mock');
  assert.equal(url.includes('/results/'), false);
  assert.equal(url.includes('/live'), false);
});

test('buildShareableTestUrl gracefully falls back to category catalog when testId is missing', () => {
  assert.equal(
    buildShareableTestUrl({ testId: '', testKind: 'past_paper', origin: 'https://sau-tayari.ai.studio' }),
    'https://sau-tayari.ai.studio/past-papers',
  );
  assert.equal(
    buildShareableTestUrl({ testId: null, testKind: 'expected_paper' }),
    `${DEFAULT_SAU_TAYARI_ORIGIN}/expected-papers`,
  );
  assert.equal(
    buildShareableTestUrl({ testId: undefined, testKind: 'mock' }),
    `${DEFAULT_SAU_TAYARI_ORIGIN}/mock-tests`,
  );
});

test('Option A challenge message contains actual score, test title, test link, and zero PII', () => {
  const payload = buildAttemptSharePayload(
    {
      testId: 'sau-mock-2026-01',
      testKind: 'mock',
      testTitle: 'SAU Full Mock Test #1 — Science & English',
      obtainedMarks: 78,
      totalQuestions: 100,
    },
    'https://sau-tayari.ai.studio',
  );

  assert.equal(
    payload.challengeMessage.includes('📚 Test: SAU Full Mock Test #1 — Science & English'),
    true,
  );
  assert.equal(payload.challengeMessage.includes('📝 My Score: 78/100'), true);
  assert.equal(
    payload.challengeMessage.includes('https://sau-tayari.ai.studio/test/sau-mock-2026-01/instructions?kind=mock'),
    true,
  );
  assert.equal(payload.challengeMessage.includes('🚀 CHALLENGE FOR YOU!'), true);
  assert.equal(payload.challengeMessage.includes('Free Entry Test Preparation Platform.'), true);

  // Verify zero PII or undefined values leak into message
  assert.equal(payload.challengeMessage.includes('undefined'), false);
  assert.equal(payload.challengeMessage.includes('NaN'), false);
});

test('Option B friend invitation message contains test title & URL without exposing any score', () => {
  const payload = buildAttemptSharePayload(
    {
      testId: 'past-2024',
      testKind: 'past_paper',
      testTitle: 'SAU Past Paper 2024',
      obtainedMarks: 64,
      totalQuestions: 100,
    },
    'https://sau-tayari.ai.studio',
  );

  assert.equal(payload.inviteMessage.includes('🎯 Prepare for Your SAU Entry Test!'), true);
  assert.equal(payload.inviteMessage.includes('📚 Test: SAU Past Paper 2024'), true);
  assert.equal(
    payload.inviteMessage.includes('https://sau-tayari.ai.studio/test/past-2024/instructions?kind=past_paper'),
    true,
  );
  assert.equal(payload.inviteMessage.includes('My Score'), false);
  assert.equal(payload.inviteMessage.includes('64/100'), false);
  assert.equal(payload.inviteMessage.includes('64%'), false);
});

test('WhatsApp URL encoding preserves special characters, ampersands, hashes, and emojis round-trip', () => {
  const title = 'Biology & Chemistry: Unit #1 + 100% Focus?';
  const testUrl = buildShareableTestUrl({
    testId: 'bio chem#1&2',
    testKind: 'expected_paper',
    origin: 'https://sau-tayari.ai.studio',
  });
  const message = buildResultChallengeWhatsAppMessage({
    testTitle: title,
    obtainedMarks: 45,
    totalMarks: 50,
    testUrl,
  });
  const href = buildWhatsAppShareHref(message);

  assert.equal(href.startsWith('https://wa.me/?text='), true);
  const decoded = decodeURIComponent(href.slice('https://wa.me/?text='.length));
  assert.equal(decoded, message);
  assert.equal(decoded.includes(title), true);
  assert.equal(
    decoded.includes('https://sau-tayari.ai.studio/test/bio%20chem%231%262/instructions?kind=expected_paper'),
    true,
  );
});

test('Fallback formatting handles empty title and non-finite numeric scores cleanly', () => {
  const challenge = buildResultChallengeWhatsAppMessage({
    testTitle: '   ',
    obtainedMarks: Number.NaN,
    totalMarks: -5,
    testUrl: '',
  });
  assert.equal(challenge.includes('📚 Test: SAU Tayari Practice Test'), true);
  assert.equal(challenge.includes('📝 My Score: 0/0'), true);
  assert.equal(challenge.includes('undefined'), false);
  assert.equal(challenge.includes('NaN'), false);

  const invite = buildTestInviteWhatsAppMessage({
    testTitle: null,
    testUrl: '',
  });
  assert.equal(invite.includes('📚 Test: SAU Tayari Practice Test'), true);
});

test('CTA button labels match exact user specification and feature adds zero Firebase imports', () => {
  assert.equal(SHARE_RESULT_CTA_LABEL, 'Share My Result & Challenge Friends');
  assert.equal(INVITE_FRIENDS_CTA_LABEL, 'Invite Friends to Attempt This Test');

  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'src/shared/whatsappResultShare.ts'),
    'utf8',
  );
  assert.equal(source.includes('firebase'), false);
  assert.equal(source.includes('firestore'), false);
});
