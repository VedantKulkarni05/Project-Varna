'use strict';

require('ts-node/register/transpile-only');

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  isSessionExistsError,
  getAuthErrorMessage,
  generateFallbackUsername,
} = require('../../src/auth/authHelpers.ts');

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
    test('can explain an existing sign-in without claiming the user is authenticated', () => {
      assert.match(getAuthErrorMessage({ code: 'session_exists' }), /already in progress/);
    });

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

});
