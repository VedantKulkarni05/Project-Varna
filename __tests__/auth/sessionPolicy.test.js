'use strict';

require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getActiveAccount, selectLocalSession, getStartupRoute } = require('../../src/auth/sessionPolicy.ts');

const ownerA = { role: 'signed_in', userId: 'user_a' };
const ownerB = { role: 'signed_in', userId: 'user_b' };
const guest = { role: 'guest', userId: '' };
const active = {
  isLoaded: true, isSignedIn: true, status: 'active',
  userId: ownerB.userId, sessionId: 'session_b', resourceSessionId: 'session_b', resourceUserId: ownerB.userId,
};

test('a stored signed-in profile never grants account access on its own', () => {
  assert.equal(selectLocalSession(false, false, null, ownerA, false), null);
  assert.equal(getActiveAccount({ ...active, isLoaded: false }), null);
  assert.equal(getActiveAccount({ ...active, isSignedIn: false }), null);
  assert.equal(getActiveAccount({ ...active, status: 'pending' }), null);
  assert.equal(getActiveAccount({ ...active, sessionId: null }), null);
});

test('a matching active Clerk resource can restore an account from cache or change owners', () => {
  assert.deepEqual(getActiveAccount(active), { userId: ownerB.userId, sessionId: 'session_b' });
  assert.equal(getActiveAccount({ ...active, resourceUserId: ownerA.userId }), null);
  assert.equal(getActiveAccount({ ...active, resourceSessionId: 'session_a' }), null);
  assert.equal(selectLocalSession(false, false, ownerB, ownerA, false), ownerB);
  assert.equal(selectLocalSession(true, false, ownerB, guest, false), null);
  assert.equal(selectLocalSession(false, true, ownerB, guest, false), null);
});

test('guest access survives late Clerk restoration and allows an intentional switch to the account', () => {
  assert.equal(selectLocalSession(false, false, null, guest, true), guest);
  assert.equal(selectLocalSession(false, false, ownerB, null, true), null);
  assert.equal(selectLocalSession(false, false, ownerB, guest, true), guest);
  assert.equal(selectLocalSession(false, false, ownerB, guest, false), ownerB);
});

test('slow Clerk startup leaves guest mode available and can resume after Welcome', () => {
  const loading = { isSignedIn: false, isGuest: false, hasPendingSignIn: false, isClerkLoaded: false };
  assert.equal(getStartupRoute({ ...loading, showWelcomeWhileLoading: false }), null);
  const welcome = { ...loading, showWelcomeWhileLoading: true };
  assert.equal(getStartupRoute(welcome), '/onboarding');
  assert.equal(getStartupRoute({ ...welcome, isClerkLoaded: true, hasPendingSignIn: true }), '/(auth)/login');
  assert.equal(getStartupRoute({ ...welcome, isClerkLoaded: true, isSignedIn: true }), '/(tabs)');
  assert.equal(getStartupRoute({ ...loading, isGuest: true, showWelcomeWhileLoading: false }), '/(tabs)');
  assert.equal(getStartupRoute({ ...welcome, isClerkLoaded: true, hasPendingSignIn: true, isGuest: true }), '/(tabs)');
});
