'use strict';

require('ts-node/register/transpile-only');

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  DATABASE_VERSION,
  INITIAL_SCHEMA_SQL,
} = require('../../src/storage/db/migrations.ts');


describe('Phase 2.1 storage schema', () => {
  test('starts at schema version one', () => {
    assert.equal(DATABASE_VERSION, 1);
  });

  test('creates the scan and settings tables', () => {
    assert.match(INITIAL_SCHEMA_SQL, /CREATE TABLE IF NOT EXISTS scans/);
    assert.match(INITIAL_SCHEMA_SQL, /CREATE TABLE IF NOT EXISTS settings/);
    assert.match(INITIAL_SCHEMA_SQL, /modelVersion TEXT NOT NULL/);
    assert.match(INITIAL_SCHEMA_SQL, /allProbabilities TEXT NOT NULL/);
    assert.match(INITIAL_SCHEMA_SQL, /syncState IN \('local-only', 'pending', 'synced'\)/);
  });

  test('creates indexes for local scan queries', () => {
    assert.match(INITIAL_SCHEMA_SQL, /scans_created_at_idx/);
    assert.match(INITIAL_SCHEMA_SQL, /scans_owner_id_idx/);
    assert.match(INITIAL_SCHEMA_SQL, /scans_risk_level_idx/);
  });
});
