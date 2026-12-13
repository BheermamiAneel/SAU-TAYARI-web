import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVerificationActionCodeSettings,
  classifyVerificationActionError,
  getVerificationDashboardTarget,
  isContinueUriConfigError,
  parseAuthActionParams,
  processEmailVerificationAction,
  resolveVerificationRedirectUrl,
  sanitizeInternalContinuePath,
  sendVerificationEmailWithSettings,
} from './emailVerification';

test('resolveVerificationRedirectUrl prefers explicit public URL and otherwise uses active origin', () => {
  assert.equal(
    resolveVerificationRedirectUrl({
      configuredPublicUrl: 'https://sautayari.example.com/custom',
      currentOrigin: 'http://localhost:3000',
    }),
    'https://sautayari.example.com/verify-email?from=firebase-action',
  );

  assert.equal(
    resolveVerificationRedirectUrl({
      configuredPublicUrl: '',
      currentOrigin: 'https://ais-pre-example.run.app',
    }),
    'https://ais-pre-example.run.app/verify-email?from=firebase-action',
  );

  assert.equal(
    resolveVerificationRedirectUrl({
      configuredPublicUrl: 'javascript:alert(1)',
      currentOrigin: 'null',
    }),
    null,
  );
});

test('buildVerificationActionCodeSettings returns valid ActionCodeSettings or undefined', () => {
  const settings = buildVerificationActionCodeSettings({
    currentOrigin: 'https://sautayari.example.com',
  });
  assert.deepEqual(settings, {
    url: 'https://sautayari.example.com/verify-email?from=firebase-action',
    handleCodeInApp: false,
  });

  assert.equal(
    buildVerificationActionCodeSettings({ configuredPublicUrl: '', currentOrigin: '' }),
    undefined,
  );
});

test('sendVerificationEmailWithSettings uses ActionCodeSettings and falls back only on continue-uri errors', async () => {
  const calls: Array<string | undefined> = [];
  const res = await sendVerificationEmailWithSettings({
    user: { uid: 'u1' },
    actionCodeSettings: {
      url: 'https://sautayari.example.com/verify-email?from=firebase-action',
      handleCodeInApp: false,
    },
    sendWithSettings: async (_user, settings) => {
      calls.push(settings?.url);
    },
  });

  assert.equal(res.usedActionCodeSettings, true);
  assert.equal(res.fallbackUsed, false);
  assert.deepEqual(calls, ['https://sautayari.example.com/verify-email?from=firebase-action']);

  const fallbackCalls: Array<string | undefined> = [];
  const fallbackRes = await sendVerificationEmailWithSettings({
    user: { uid: 'u1' },
    actionCodeSettings: {
      url: 'https://unlisted-dev.example.com/verify-email?from=firebase-action',
      handleCodeInApp: false,
    },
    sendWithSettings: async (_user, settings) => {
      fallbackCalls.push(settings?.url);
      if (settings) {
        const err = new Error('Domain not whitelisted') as Error & { code: string };
        err.code = 'auth/unauthorized-continue-uri';
        throw err;
      }
    },
  });

  assert.equal(fallbackRes.usedActionCodeSettings, false);
  assert.equal(fallbackRes.fallbackUsed, true);
  assert.deepEqual(fallbackCalls, [
    'https://unlisted-dev.example.com/verify-email?from=firebase-action',
    undefined,
  ]);

  await assert.rejects(
    () =>
      sendVerificationEmailWithSettings({
        user: { uid: 'u1' },
        actionCodeSettings: {
          url: 'https://sautayari.example.com/verify-email?from=firebase-action',
          handleCodeInApp: false,
        },
        sendWithSettings: async () => {
          const err = new Error('Too many requests') as Error & { code: string };
          err.code = 'auth/too-many-requests';
          throw err;
        },
      }),
    /Too many requests/,
  );
});

test('isContinueUriConfigError detects Firebase continue URI configuration errors', () => {
  assert.equal(isContinueUriConfigError({ code: 'auth/unauthorized-continue-uri' }), true);
  assert.equal(isContinueUriConfigError({ code: 'auth/invalid-continue-uri' }), true);
  assert.equal(isContinueUriConfigError({ code: 'auth/too-many-requests' }), false);
});

test('parseAuthActionParams and sanitizeInternalContinuePath parse and restrict URLs safely', () => {
  const parsed = parseAuthActionParams(
    '?mode=verifyEmail&oobCode=abc123&continueUrl=https%3A%2F%2Fsautayari.example.com%2Fdashboard',
  );
  assert.equal(parsed.mode, 'verifyEmail');
  assert.equal(parsed.oobCode, 'abc123');
  assert.equal(
    sanitizeInternalContinuePath(parsed.continueUrl, 'https://sautayari.example.com'),
    '/dashboard',
  );
  assert.equal(
    sanitizeInternalContinuePath('https://evil.example.com/phish', 'https://sautayari.example.com'),
    null,
  );
  assert.equal(sanitizeInternalContinuePath('//evil.com', 'https://sautayari.example.com'), null);
});

test('classifyVerificationActionError distinguishes expired, invalid, and network errors', () => {
  assert.equal(classifyVerificationActionError({ code: 'auth/expired-action-code' }).status, 'expired');
  assert.equal(classifyVerificationActionError({ code: 'auth/invalid-action-code' }).status, 'invalid');
  assert.equal(
    classifyVerificationActionError({ code: 'auth/network-request-failed' }).status,
    'network',
  );
});

test('processEmailVerificationAction handles valid, expired, invalid, already-verified, and missing-code flows', async () => {
  let refreshedCalled = 0;
  const ok = await processEmailVerificationAction({
    params: parseAuthActionParams('?mode=verifyEmail&oobCode=good-code'),
    checkCode: async () => ({ data: { email: 'student@sau.edu.pk' } }),
    applyCode: async () => {},
    refreshProfile: async () => {
      refreshedCalled += 1;
      return {
        id: 'u1',
        fullName: 'Student',
        email: 'student@sau.edu.pk',
        role: 'student',
        status: 'active',
        emailVerified: true,
        attemptsCount: 0,
        createdAt: '2026-11-26T00:00:00.000Z',
      };
    },
  });
  assert.equal(ok.status, 'success');
  assert.equal(ok.email, 'student@sau.edu.pk');
  assert.equal(refreshedCalled, 1);

  const expired = await processEmailVerificationAction({
    params: parseAuthActionParams('?mode=verifyEmail&oobCode=expired-code'),
    checkCode: async () => {
      throw Object.assign(new Error('Expired'), { code: 'auth/expired-action-code' });
    },
    applyCode: async () => {},
    refreshProfile: async () => null,
  });
  assert.equal(expired.status, 'expired');

  const invalid = await processEmailVerificationAction({
    params: parseAuthActionParams('?mode=verifyEmail&oobCode=bad-code'),
    checkCode: async () => {
      throw Object.assign(new Error('Invalid'), { code: 'auth/invalid-action-code' });
    },
    applyCode: async () => {},
    refreshProfile: async () => null,
  });
  assert.equal(invalid.status, 'invalid');

  const alreadyVerifiedAfterReclick = await processEmailVerificationAction({
    params: parseAuthActionParams('?mode=verifyEmail&oobCode=used-code'),
    checkCode: async () => {
      throw Object.assign(new Error('Invalid'), { code: 'auth/invalid-action-code' });
    },
    applyCode: async () => {},
    refreshProfile: async () => ({
      id: 'u1',
      fullName: 'Student',
      email: 'student@sau.edu.pk',
      role: 'student',
      status: 'active',
      emailVerified: true,
      attemptsCount: 0,
      createdAt: '2026-11-26T00:00:00.000Z',
    }),
  });
  assert.equal(alreadyVerifiedAfterReclick.status, 'already_verified');

  const missingSignedOut = await processEmailVerificationAction({
    params: parseAuthActionParams(''),
    checkCode: async () => ({}),
    applyCode: async () => {},
    refreshProfile: async () => null,
  });
  assert.equal(missingSignedOut.status, 'missing_code');

  const returnedSignedOut = await processEmailVerificationAction({
    params: parseAuthActionParams('?from=firebase-action'),
    checkCode: async () => ({}),
    applyCode: async () => {},
    refreshProfile: async () => null,
  });
  assert.equal(returnedSignedOut.status, 'returned_signed_out');
});

test('getVerificationDashboardTarget routes verified admin to /admin and student to /dashboard', () => {
  assert.deepEqual(
    getVerificationDashboardTarget({ isSignedIn: true, isAdmin: true }),
    { to: '/admin', label: 'Continue to Admin Dashboard' },
  );
  assert.deepEqual(
    getVerificationDashboardTarget({ isSignedIn: true, isAdmin: false }),
    { to: '/dashboard', label: 'Continue to Student Dashboard' },
  );
  assert.deepEqual(
    getVerificationDashboardTarget({ isSignedIn: false, isAdmin: false }),
    { to: '/login', label: 'Continue to Login' },
  );
});
