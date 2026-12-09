'use strict';

require('ts-node/register/transpile-only');

const { test, describe, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

// In-memory mock for session storage driver with call history tracking
const store = new Map();
const lastCalls = [];

const secureStoreMock = {
  getItemAsync: async (key, options) => {
    lastCalls.push({ method: 'getItemAsync', key, options });
    return store.get(key) ?? null;
  },
  setItemAsync: async (key, value, options) => {
    lastCalls.push({ method: 'setItemAsync', key, value, options });
    store.set(key, String(value));
  },
  deleteItemAsync: async (key, options) => {
    lastCalls.push({ method: 'deleteItemAsync', key, options });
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
  KEYCHAIN_AFTER_FIRST_UNLOCK,
} = require('../../src/storage/auth/sessionStore.ts');

describe('LocalAuthSession Store', () => {
  beforeEach(() => {
    store.clear();
    lastCalls.length = 0;
    setSessionStorageDriver(secureStoreMock);
  });

  after(() => {
    setSessionStorageDriver(null);
  });

  test('returns null when no session is stored', async () => {
    const session = await getLocalSession();
    assert.equal(session, null);
  });

  test('passes keychainAccessible option to underlying driver on all operations', async () => {
    assert.equal(KEYCHAIN_AFTER_FIRST_UNLOCK, 1);

    await saveGuestSession();
    const setCall = lastCalls.find((c) => c.method === 'setItemAsync');
    assert.ok(setCall);
    assert.equal(setCall.options?.keychainAccessible, 1);

    await getLocalSession();
    const getCall = lastCalls.find((c) => c.method === 'getItemAsync');
    assert.ok(getCall);
    assert.equal(getCall.options?.keychainAccessible, 1);

    await clearLocalSession();
    const deleteCall = lastCalls.find((c) => c.method === 'deleteItemAsync');
    assert.ok(deleteCall);
    assert.equal(deleteCall.options?.keychainAccessible, 1);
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
    assert.equal(retrieved.username, 'janesmith');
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

  test('gracefully handles non-object JSON payloads in storage', async () => {
    // Array
    store.set(LOCAL_AUTH_SESSION_KEY, JSON.stringify([1, 2, 3]));
    assert.equal(await getLocalSession(), null);

    // Number
    store.set(LOCAL_AUTH_SESSION_KEY, JSON.stringify(12345));
    assert.equal(await getLocalSession(), null);

    // Null
    store.set(LOCAL_AUTH_SESSION_KEY, JSON.stringify(null));
    assert.equal(await getLocalSession(), null);

    // Boolean
    store.set(LOCAL_AUTH_SESSION_KEY, JSON.stringify(true));
    assert.equal(await getLocalSession(), null);
  });

  test('resilient against storage driver read and delete exceptions', async () => {
    const throwingDriver = {
      getItemAsync: async () => {
        throw new Error('KeyStore read failure: hardware crypto error');
      },
      setItemAsync: async () => {},
      deleteItemAsync: async () => {
        throw new Error('KeyStore delete failure: permission denied');
      },
    };

    setSessionStorageDriver(throwingDriver);

    // getLocalSession should catch and return null rather than throw
    const session = await getLocalSession();
    assert.equal(session, null);

    // The app needs to know when sign-out cleanup failed.
    await assert.rejects(clearLocalSession());
  });
});
