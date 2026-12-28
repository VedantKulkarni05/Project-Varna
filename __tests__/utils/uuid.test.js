'use strict';

require('ts-node/register/transpile-only');

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { generateSecureUuid, generateReminderId } = require('../../src/utils/uuid.ts');

describe('Cryptographic UUID & Reminder ID Generator', () => {
  test('generates valid RFC 4122 v4 UUID format', () => {
    const uuid = generateSecureUuid();
    assert.match(
      uuid,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  test('generates 1000 unique UUIDs with zero collisions', () => {
    const set = new Set();
    const count = 1000;
    for (let i = 0; i < count; i++) {
      const id = generateSecureUuid();
      set.add(id);
    }
    assert.equal(set.size, count);
  });

  test('generateReminderId produces rem_ prefixed identifier', () => {
    const reminderId = generateReminderId();
    assert.ok(reminderId.startsWith('rem_'));
    assert.match(reminderId, /^rem_[0-9a-f]{32}$/i);
  });
});

