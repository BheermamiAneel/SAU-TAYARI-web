import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHORIZED_ADMIN_EMAIL,
  hasAdminAccess,
  isAuthorizedAdminEmail,
  isVerifiedAdminAuthUser,
  resolveAccountRole,
} from './adminAuth';

test('matches authorized admin email case-insensitively', () => {
  assert.equal(isAuthorizedAdminEmail(AUTHORIZED_ADMIN_EMAIL), true);
  assert.equal(isAuthorizedAdminEmail('AneelBheermani@Gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('  ANEELBHEERMANI@GMAIL.COM  '), true);
});

test('rejects unauthorized or empty emails', () => {
  assert.equal(isAuthorizedAdminEmail('student@example.com'), false);
  assert.equal(isAuthorizedAdminEmail('admin@sautayari.pk'), false);
  assert.equal(isAuthorizedAdminEmail('aneelbheermani+test@gmail.com'), false);
  assert.equal(isAuthorizedAdminEmail(''), false);
  assert.equal(isAuthorizedAdminEmail(null), false);
  assert.equal(isAuthorizedAdminEmail(undefined), false);
});

test('resolves account role strictly from verified email', () => {
  assert.equal(resolveAccountRole('aneelbheermani@gmail.com', true), 'admin');
  assert.equal(resolveAccountRole('ANEELBHEERMANI@gmail.com', true), 'admin');
  assert.equal(resolveAccountRole('aneelbheermani@gmail.com', false), 'student');
  assert.equal(resolveAccountRole('student@example.com', true), 'student');
});

test('hasAdminAccess requires active verified session, admin role, and authorized email', () => {
  assert.equal(
    hasAdminAccess({
      email: 'AneelBheermani@gmail.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
    }),
    true,
  );
  assert.equal(
    hasAdminAccess({
      email: 'aneelbheermani@gmail.com',
      role: 'admin',
      status: 'active',
      emailVerified: false,
    }),
    false,
  );
  assert.equal(
    hasAdminAccess({
      email: 'student@gmail.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
    }),
    false,
  );
  assert.equal(
    hasAdminAccess({
      email: 'aneelbheermani@gmail.com',
      role: 'student',
      status: 'active',
      emailVerified: true,
    }),
    false,
  );
  assert.equal(
    hasAdminAccess({
      email: 'aneelbheermani@gmail.com',
      role: 'admin',
      status: 'suspended',
      emailVerified: true,
    }),
    false,
  );
  assert.equal(hasAdminAccess(null), false);
});

test('isVerifiedAdminAuthUser and hasAdminAccess with authUser ignore tampered Firestore roles', () => {
  // Tampered Firestore profile role cannot grant admin to a student auth session
  assert.equal(
    hasAdminAccess(
      {
        email: 'student@gmail.com',
        role: 'admin',
        status: 'active',
        emailVerified: true,
      },
      { email: 'student@gmail.com', emailVerified: true },
    ),
    false,
  );

  // Verified admin Firebase Auth user is authorized even if Firestore profile role lags as student
  assert.equal(
    hasAdminAccess(
      {
        email: 'aneelbheermani@gmail.com',
        role: 'student',
        status: 'active',
        emailVerified: true,
      },
      { email: 'AneelBheermani@gmail.com', emailVerified: true },
    ),
    true,
  );

  // Unverified Firebase Auth user cannot access admin even if Firestore fields claim admin/verified
  assert.equal(
    hasAdminAccess(
      {
        email: 'aneelbheermani@gmail.com',
        role: 'admin',
        status: 'active',
        emailVerified: true,
      },
      { email: 'aneelbheermani@gmail.com', emailVerified: false },
    ),
    false,
  );

  // Suspended admin account stays blocked
  assert.equal(
    hasAdminAccess(
      {
        email: 'aneelbheermani@gmail.com',
        role: 'admin',
        status: 'suspended',
        emailVerified: true,
      },
      { email: 'aneelbheermani@gmail.com', emailVerified: true },
    ),
    false,
  );

  // Null Firebase Auth user denies admin access
  assert.equal(isVerifiedAdminAuthUser(null), false);
  assert.equal(
    hasAdminAccess(
      {
        email: 'aneelbheermani@gmail.com',
        role: 'admin',
        status: 'active',
        emailVerified: true,
      },
      null,
    ),
    false,
  );
});
