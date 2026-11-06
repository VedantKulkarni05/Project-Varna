'use strict';

require('ts-node/register/transpile-only');

const { test, describe, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

// In-memory mock for session storage driver
const store = new Map();
const secureStoreMock = {
  getItemAsync: async (key) => store.get(key) ?? null,
  setItemAsync: async (key, value) => {
    store.set(key, String(value));
  },
  deleteItemAsync: async (key) => {
    store.delete(key);
  },
};

const {
  getLocalSession,
  saveSignedInSession,
  saveGuestSession,
  clearLocalSession,
  setSessionStorageDriver,
  LOCAL_AUTH_SESSION_KEY,
} = require('../../src/storage/auth/sessionStore.ts');

describe('LocalAuthSession Store', () => {
  beforeEach(() => {
    store.clear();
    setSessionStorageDriver(secureStoreMock);
  });

  after(() => {
    setSessionStorageDriver(null);
  });

  test('returns null when no session is stored', async () => {
    const session = await getLocalSession();
    assert.equal(session, null);
  });

  test('saves and retrieves an offline guest session', async () => {
    const saved = await saveGuestSession();
    assert.equal(saved.role, 'guest');
    assert.equal(saved.userId, '');
    assert.equal(saved.email, null);
    assert.ok(saved.lastSyncAt);

    const retrieved = await getLocalSession();
    assert.notEqual(retrieved, null);
    assert.equal(retrieved.role, 'guest');
    assert.equal(retrieved.userId, '');
  });

  test('saves and retrieves a signed-in session with full user metadata', async () => {
    const saved = await saveSignedInSession({
      id: 'user_clinical_test_123',
      email: 'doctor@hospital.org',
      fullName: 'Dr. Jane Smith',
      username: 'janesmith',
    });

    assert.equal(saved.role, 'signed_in');
    assert.equal(saved.userId, 'user_clinical_test_123');
    assert.equal(saved.email, 'doctor@hospital.org');
    assert.equal(saved.fullName, 'Dr. Jane Smith');
    assert.equal(saved.username, 'janesmith');

    const retrieved = await getLocalSession();
    assert.notEqual(retrieved, null);
    assert.equal(retrieved.role, 'signed_in');
    assert.equal(retrieved.userId, 'user_clinical_test_123');
    assert.equal(retrieved.email, 'doctor@hospital.org');
    assert.equal(retrieved.fullName, 'Dr. Jane Smith');
  });

  test('clears session upon explicit sign out', async () => {
    await saveSignedInSession({ id: 'user_456' });
    let session = await getLocalSession();
    assert.notEqual(session, null);

    await clearLocalSession();
    session = await getLocalSession();
    assert.equal(session, null);
  });

  test('gracefully handles corrupted or invalid JSON in storage', async () => {
    store.set(LOCAL_AUTH_SESSION_KEY, 'corrupted{json');
    const session = await getLocalSession();
    assert.equal(session, null);
  });

  test('gracefully handles missing or invalid role field', async () => {
    store.set(
      LOCAL_AUTH_SESSION_KEY,
      JSON.stringify({ role: 'unknown_role', userId: '123' }),
    );
    const session = await getLocalSession();
    assert.equal(session, null);
  });
});
