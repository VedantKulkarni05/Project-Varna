'use strict';

require('ts-node/register/transpile-only');

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  isSessionExistsError,
  getAuthErrorMessage,
  generateFallbackUsername,
  completeAuthAndNavigate,
} = require('../app/(auth)/_authHelpers.ts');

describe('Auth Helpers Module', () => {
  describe('isSessionExistsError', () => {
    test('identifies session_exists Clerk code', () => {
      assert.equal(isSessionExistsError({ code: 'session_exists' }), true);
      assert.equal(isSessionExistsError({ code: 'session_exists', message: 'Something' }), true);
    });

    test('identifies "already signed in" phrasing in error message', () => {
      assert.equal(isSessionExistsError({ message: 'User is already signed in.' }), true);
      assert.equal(isSessionExistsError({ message: 'already  signed  in' }), true);
      assert.equal(isSessionExistsError({ message: 'ALREADY SIGNED IN' }), true);
    });

    test('returns false for unrelated errors, null, and non-objects', () => {
      assert.equal(isSessionExistsError({ code: 'form_password_incorrect' }), false);
      assert.equal(isSessionExistsError({ message: 'Network connection failed' }), false);
      assert.equal(isSessionExistsError(null), false);
      assert.equal(isSessionExistsError(undefined), false);
      assert.equal(isSessionExistsError('session_exists'), false);
      assert.equal(isSessionExistsError(123), false);
      assert.equal(isSessionExistsError({}), false);
    });
  });

  describe('getAuthErrorMessage', () => {
    test('extracts message from Error instances', () => {
      assert.equal(getAuthErrorMessage(new Error('Password is too short')), 'Password is too short');
    });

    test('extracts message from plain objects', () => {
      assert.equal(getAuthErrorMessage({ message: 'Invalid verification code' }), 'Invalid verification code');
    });

    test('returns fallback string for null, undefined, or missing message', () => {
      assert.equal(getAuthErrorMessage(null), 'An unexpected error occurred. Please try again.');
      assert.equal(getAuthErrorMessage(undefined), 'An unexpected error occurred. Please try again.');
      assert.equal(getAuthErrorMessage({}), 'An unexpected error occurred. Please try again.');
      assert.equal(getAuthErrorMessage({ message: 123 }), 'An unexpected error occurred. Please try again.');
    });

    test('honors custom fallback string', () => {
      assert.equal(getAuthErrorMessage(null, 'Custom fallback error'), 'Custom fallback error');
    });
  });

  describe('generateFallbackUsername', () => {
    test('sanitizes and formats valid names into usernames with 4-digit suffix', () => {
      const username = generateFallbackUsername('Jane Doe', 'jane@example.com');
      assert.match(username, /^janedoe_\d{4}$/);
      const suffix = Number(username.split('_')[1]);
      assert.ok(suffix >= 1000 && suffix <= 9999);
    });

    test('falls back to email prefix when full name has fewer than 3 alphanumeric chars', () => {
      const username = generateFallbackUsername('!!', 'dr_smith@hospital.org');
      assert.match(username, /^dr_smith_\d{4}$/);
    });

    test('falls back to "user" when both name and email are too short or empty', () => {
      const username = generateFallbackUsername('', 'x@y');
      assert.match(username, /^user_\d{4}$/);
    });

    test('truncates base username length to 15 characters before suffix', () => {
      const longName = 'BartholomewAlexanderTheGreat';
      const username = generateFallbackUsername(longName, 'long@domain.com');
      const base = username.slice(0, username.lastIndexOf('_'));
      assert.ok(base.length <= 15);
      assert.match(username, /^[a-z0-9_]{1,15}_\d{4}$/);
    });
  });

  describe('completeAuthAndNavigate', () => {
    test('prioritizes targetUserId and persists session with profile metadata', async () => {
      let savedSession = null;
      let mergedUser = null;
      let replacedRoute = null;

      const mockDb = {};
      const mockRouter = {
        replace: (route) => {
          replacedRoute = route;
        },
      };

      await completeAuthAndNavigate({
        db: mockDb,
        router: mockRouter,
        setSignedInSession: async (session) => {
          savedSession = session;
        },
        mergeGuestScans: async (_db, ownerId) => {
          mergedUser = ownerId;
        },
        targetUserId: 'user_target_explicit',
        userId: 'user_fallback',
        emailAddress: 'test@varna.org',
        fullName: 'Test User',
        username: 'testuser',
      });

      assert.ok(savedSession);
      assert.equal(savedSession.id, 'user_target_explicit');
      assert.equal(savedSession.email, 'test@varna.org');
      assert.equal(savedSession.fullName, 'Test User');
      assert.equal(savedSession.username, 'testuser');
      assert.equal(mergedUser, 'user_target_explicit');
      assert.equal(replacedRoute, '/(tabs)');
    });

    test('falls back through userId, user.id, and session.user.id', async () => {
      let savedId = null;
      const mockRouter = { replace: () => {} };

      await completeAuthAndNavigate({
        db: {},
        router: mockRouter,
        setSignedInSession: async (session) => {
          savedId = session.id;
        },
        mergeGuestScans: async () => {},
        user: { id: 'clerk_user_id_456', fullName: 'Clerk Name' },
      });

      assert.equal(savedId, 'clerk_user_id_456');
    });

    test('resilient against guest scan merge exceptions', async () => {
      let replacedRoute = null;
      const mockRouter = {
        replace: (route) => {
          replacedRoute = route;
        },
      };

      // mergeGuestScans throws an error — navigation must still complete cleanly
      await completeAuthAndNavigate({
        db: {},
        router: mockRouter,
        setSignedInSession: async () => {},
        mergeGuestScans: async () => {
          throw new Error('Database locked during merge');
        },
        targetUserId: 'user_123',
      });

      assert.equal(replacedRoute, '/(tabs)');
    });
  });
});

