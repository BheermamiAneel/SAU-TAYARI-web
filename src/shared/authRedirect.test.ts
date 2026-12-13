import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_REDIRECT_STORAGE_KEY,
  buildLoginRedirectUrl,
  buildRegisterRedirectUrl,
  clearPendingAuthRedirect,
  consumePostAuthDestination,
  persistPendingAuthRedirect,
  resolvePostAuthDestination,
  sanitizeInternalRedirectPath,
  type StorageWriter,
} from './authRedirect';

function createMemoryStorage(initial: Record<string, string> = {}): StorageWriter {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('sanitizeInternalRedirectPath allows valid internal paths with query and hash', () => {
  assert.equal(sanitizeInternalRedirectPath('/dashboard'), '/dashboard');
  assert.equal(
    sanitizeInternalRedirectPath('/admission-guidance?section=cpn'),
    '/admission-guidance?section=cpn',
  );
  assert.equal(
    sanitizeInternalRedirectPath('/notes/biology/genetics#chapter-2'),
    '/notes/biology/genetics#chapter-2',
  );
  assert.equal(sanitizeInternalRedirectPath('/aggregate-calculator'), '/aggregate-calculator');
});

test('sanitizeInternalRedirectPath rejects external, protocol-relative, backslash, and script URLs', () => {
  const attacks = [
    'https://evil.com/phish',
    'http://evil.com',
    '//evil.com',
    '//evil.com/dashboard',
    '/\\evil.com',
    '\\evil.com',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/%2f/evil.com',
    '/%5cevil.com',
    '/dashboard\r\nLocation: https://evil.com',
    '   ',
    '',
    null,
    undefined,
  ];
  for (const raw of attacks) {
    assert.equal(sanitizeInternalRedirectPath(raw, { allowAdmin: true }), null);
  }
});

test('sanitizeInternalRedirectPath prevents auth redirect loops', () => {
  assert.equal(sanitizeInternalRedirectPath('/login'), null);
  assert.equal(sanitizeInternalRedirectPath('/login?redirect=/dashboard'), null);
  assert.equal(sanitizeInternalRedirectPath('/register'), null);
  assert.equal(sanitizeInternalRedirectPath('/verify-email'), null);
  assert.equal(sanitizeInternalRedirectPath('/auth/action'), null);
});

test('sanitizeInternalRedirectPath enforces admin boundary for students', () => {
  assert.equal(sanitizeInternalRedirectPath('/admin', { allowAdmin: false }), null);
  assert.equal(sanitizeInternalRedirectPath('/admin/mcq-upload', { allowAdmin: false }), null);
  assert.equal(sanitizeInternalRedirectPath('/admin/mcq-upload', { allowAdmin: true }), '/admin/mcq-upload');
});

test('buildLoginRedirectUrl and buildRegisterRedirectUrl preserve valid destinations and sanitize invalid ones', () => {
  assert.equal(
    buildLoginRedirectUrl('/admission-guidance?section=dates'),
    '/login?redirect=%2Fadmission-guidance%3Fsection%3Ddates',
  );
  assert.equal(buildLoginRedirectUrl('https://evil.com'), '/login');
  assert.equal(buildLoginRedirectUrl('//evil.com'), '/login');
  assert.equal(buildLoginRedirectUrl('/login'), '/login');
  assert.equal(
    buildRegisterRedirectUrl('/mock-tests'),
    '/register?redirect=%2Fmock-tests',
  );
});

test('resolvePostAuthDestination honors stateFrom, then query redirect, then sessionStorage, with safe fallbacks', () => {
  const storage = createMemoryStorage({
    [AUTH_REDIRECT_STORAGE_KEY]: '/notes',
  });

  assert.equal(
    resolvePostAuthDestination({
      stateFrom: '/admission-guidance?section=fees',
      search: '?redirect=%2Fmock-tests',
      storage,
      allowAdmin: false,
    }),
    '/admission-guidance?section=fees',
  );

  assert.equal(
    resolvePostAuthDestination({
      stateFrom: 'https://evil.com',
      search: '?redirect=%2Fmock-tests%3Ftab%3Dall',
      storage,
      allowAdmin: false,
    }),
    '/mock-tests?tab=all',
  );

  assert.equal(
    resolvePostAuthDestination({
      stateFrom: null,
      search: '?redirect=//evil.com',
      storage,
      allowAdmin: false,
    }),
    '/notes',
  );

  assert.equal(
    resolvePostAuthDestination({
      stateFrom: '/admin/notes',
      search: '?redirect=/admin',
      storage: createMemoryStorage(),
      allowAdmin: false,
    }),
    '/dashboard',
  );

  assert.equal(
    resolvePostAuthDestination({
      stateFrom: null,
      search: '',
      storage: createMemoryStorage(),
      allowAdmin: true,
    }),
    '/admin',
  );
});

test('consumePostAuthDestination clears stored redirect target after consumption', () => {
  const storage = createMemoryStorage();
  persistPendingAuthRedirect('/admission-guidance?section=cpn', storage);
  assert.equal(storage.getItem(AUTH_REDIRECT_STORAGE_KEY), '/admission-guidance?section=cpn');

  const first = consumePostAuthDestination({
    search: '',
    stateFrom: null,
    storage,
    allowAdmin: false,
  });
  assert.equal(first, '/admission-guidance?section=cpn');
  assert.equal(storage.getItem(AUTH_REDIRECT_STORAGE_KEY), null);

  // Subsequent login without explicit target falls back cleanly to /dashboard
  const second = consumePostAuthDestination({
    search: '',
    stateFrom: null,
    storage,
    allowAdmin: false,
  });
  assert.equal(second, '/dashboard');

  persistPendingAuthRedirect('/past-papers', storage);
  clearPendingAuthRedirect(storage);
  assert.equal(storage.getItem(AUTH_REDIRECT_STORAGE_KEY), null);
});
