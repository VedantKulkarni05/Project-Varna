'use strict';

require('ts-node/register/transpile-only');

const { SqliteCliDatabase } = require('./sqliteCli.js');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  DATABASE_VERSION,
  INITIAL_SCHEMA_SQL,
  MIGRATION_V3_SQL,
  migrateDbIfNeeded,
} = require('../../src/storage/db/migrations.ts');

describe('Storage Schema & Migrations Engine', () => {
  let tempDir;
  let db;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'varna-schema-test-'));
    db = new SqliteCliDatabase(join(tempDir, 'schema_test.db'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test('declares current target database version as 4', () => {
    assert.equal(DATABASE_VERSION, 4);
  });

  test('migrates fresh database from v0 to target version', async () => {
    const initialVersion = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(initialVersion.user_version, 0);

    await migrateDbIfNeeded(db);

    const migratedVersion = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(migratedVersion.user_version, DATABASE_VERSION);

    // Verify all primary tables exist
    const tables = (
      await db.getAllAsync("SELECT name FROM sqlite_master WHERE type='table'")
    ).map((t) => t.name);
    assert.ok(tables.includes('scans'), 'scans table should exist');
    assert.ok(tables.includes('settings'), 'settings table should exist');
    assert.ok(tables.includes('reminders'), 'reminders table should exist');

    // Verify default settings row was seeded
    const settings = await db.getFirstAsync('SELECT * FROM settings WHERE id = 1');
    assert.ok(settings);
    assert.equal(settings.syncEnabled, 0);

    // Verify indexes exist
    const indexes = (
      await db.getAllAsync("SELECT name FROM sqlite_master WHERE type='index'")
    ).map((i) => i.name);
    assert.ok(indexes.includes('scans_created_at_idx'));
    assert.ok(indexes.includes('scans_owner_id_idx'));
    assert.ok(indexes.includes('scans_risk_level_idx'));
    assert.ok(indexes.includes('reminders_owner_id_idx'));
    assert.ok(indexes.includes('reminders_scan_id_idx'));
    assert.ok(indexes.includes('reminders_scheduled_at_idx'));
  });

  test('migrates legacy v1 database to v4 by adding reminders table', async () => {
    // Simulate v1 schema (scans and settings only, user_version = 1)
    await db.execAsync(`
      CREATE TABLE scans (
        id TEXT PRIMARY KEY NOT NULL,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        deletedAt TEXT,
        syncState TEXT NOT NULL DEFAULT 'local-only',
        ownerId TEXT NOT NULL DEFAULT '',
        modelVersion TEXT NOT NULL,
        imagePath TEXT NOT NULL,
        thumbnailPath TEXT NOT NULL,
        riskLevel TEXT NOT NULL,
        topClass TEXT NOT NULL,
        malignantProbability REAL NOT NULL,
        allProbabilities TEXT NOT NULL,
        bodySite TEXT,
        symptomNotes TEXT,
        lesionId TEXT
      );
      CREATE TABLE settings (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        syncEnabled INTEGER NOT NULL DEFAULT 0,
        consentAt TEXT,
        consentVersion TEXT
      );
      PRAGMA user_version = 1;
    `);

    const before = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(before.user_version, 1);

    await migrateDbIfNeeded(db);

    const after = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(after.user_version, 4);

    const tables = (
      await db.getAllAsync("SELECT name FROM sqlite_master WHERE type='table'")
    ).map((t) => t.name);
    assert.ok(tables.includes('reminders'));
  });

  test('upgrades a v2 reminder without enabling recurrence', async () => {
    await db.execAsync(INITIAL_SCHEMA_SQL + `
      INSERT INTO reminders (id, scanId, frequency, scheduledAt, createdAt, updatedAt)
      VALUES ('legacy', 'scan', 'weekly', '2030-01-01', '2026-01-01', '2026-01-01');
      PRAGMA user_version = 2;
    `);
    await migrateDbIfNeeded(db);
    assert.deepEqual(await db.getFirstAsync('SELECT frequency, repeats FROM reminders'), { frequency: 'weekly', repeats: 0 });
  });

  test('upgrades v3 without transferring device consent or queuing existing records', async () => {
    await db.execAsync(INITIAL_SCHEMA_SQL + MIGRATION_V3_SQL + `
      UPDATE settings SET syncEnabled = 1;
      INSERT INTO scans (id, ownerId, createdAt, updatedAt, modelVersion, imagePath, thumbnailPath,
                         riskLevel, topClass, malignantProbability, allProbabilities)
      VALUES ('old', 'user', 'today', 'today', 'old', 'path', 'thumb', 'low', 'test', 0, '[]');
      PRAGMA user_version = 3;
    `);
    await migrateDbIfNeeded(db);
    assert.deepEqual(await db.getFirstAsync('SELECT ownerId, imagePath, seedEligible, syncState FROM scans'),
      { ownerId: 'user', imagePath: 'path', seedEligible: 0, syncState: 'local-only' });
    assert.deepEqual(await db.getAllAsync('SELECT * FROM sync_accounts'), []);
    assert.deepEqual(await db.getAllAsync('SELECT * FROM sync_queue'), []);
  });

  test('no-op when database is already up to date at version 4', async () => {
    await migrateDbIfNeeded(db);
    const version1 = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(version1.user_version, 4);

    // Running again should be an immediate no-op
    await migrateDbIfNeeded(db);
    const version2 = await db.getFirstAsync('PRAGMA user_version');
    assert.equal(version2.user_version, 4);
  });

  test('rejects database with newer unsupported version', async () => {
    await db.execAsync('PRAGMA user_version = 99;');
    await assert.rejects(
      async () => {
        await migrateDbIfNeeded(db);
      },
      /Database version 99 is newer than supported version 4/,
    );
  });

  describe('Database CHECK Constraints & Schema Invariants', () => {
    beforeEach(async () => {
      await migrateDbIfNeeded(db);
    });

    test('enforces syncState CHECK constraint on scans table', async () => {
      // Valid syncState values: 'local-only', 'pending', 'synced'
      await db.runAsync(
        `INSERT INTO scans (id, createdAt, updatedAt, syncState, modelVersion, imagePath, thumbnailPath, riskLevel, topClass, malignantProbability, allProbabilities)
         VALUES ('s-valid', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z', 'pending', 'v1', 'img.jpg', 'thumb.jpg', 'low', 'Nevus', 0.1, '[]')`,
      );

      // Invalid syncState must fail
      assert.throws(() => {
        db.execute(
          `INSERT INTO scans (id, createdAt, updatedAt, syncState, modelVersion, imagePath, thumbnailPath, riskLevel, topClass, malignantProbability, allProbabilities)
           VALUES ('s-invalid', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z', 'cloud-sync', 'v1', 'img.jpg', 'thumb.jpg', 'low', 'Nevus', 0.1, '[]')`,
        );
      });
    });

    test('enforces riskLevel CHECK constraint on scans table', async () => {
      // Valid riskLevel: 'low', 'high', 'uncertain'
      await db.runAsync(
        `INSERT INTO scans (id, createdAt, updatedAt, modelVersion, imagePath, thumbnailPath, riskLevel, topClass, malignantProbability, allProbabilities)
         VALUES ('s-valid-risk', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z', 'v1', 'img.jpg', 'thumb.jpg', 'high', 'Melanoma', 0.9, '[]')`,
      );

      // Invalid riskLevel 'moderate' must fail
      assert.throws(() => {
        db.execute(
          `INSERT INTO scans (id, createdAt, updatedAt, modelVersion, imagePath, thumbnailPath, riskLevel, topClass, malignantProbability, allProbabilities)
           VALUES ('s-invalid-risk', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z', 'v1', 'img.jpg', 'thumb.jpg', 'moderate', 'Melanoma', 0.5, '[]')`,
        );
      });
    });

    test('enforces singleton constraint on settings table (id = 1 only)', async () => {
      // Attempting to insert a row with id = 2 must fail CHECK (id = 1)
      assert.throws(() => {
        db.execute('INSERT INTO settings (id, syncEnabled) VALUES (2, 0)');
      });
    });

    test('enforces reminders frequency CHECK constraint', async () => {
      // Allowed: 'hourly', 'daily', 'weekly', 'monthly', 'custom'
      await db.runAsync(
        `INSERT INTO reminders (id, scanId, frequency, scheduledAt, createdAt, updatedAt)
         VALUES ('r-valid', 'scan-1', 'weekly', '2026-11-20T10:00:00Z', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z')`,
      );

      // Invalid frequency 'biweekly' must fail
      assert.throws(() => {
        db.execute(
          `INSERT INTO reminders (id, scanId, frequency, scheduledAt, createdAt, updatedAt)
           VALUES ('r-invalid', 'scan-1', 'biweekly', '2026-11-20T10:00:00Z', '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z')`,
        );
      });
    });

    test('enforces boolean integer CHECK constraints on reminders flags', async () => {
      // isPaused must be in (0, 1)
      assert.throws(() => {
        db.execute(
          `INSERT INTO reminders (id, scanId, frequency, scheduledAt, isPaused, createdAt, updatedAt)
           VALUES ('r-flag-fail', 'scan-1', 'daily', '2026-11-20T10:00:00Z', 5, '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z')`,
        );
      });

      // privacyMode must be in (0, 1)
      assert.throws(() => {
        db.execute(
          `INSERT INTO reminders (id, scanId, frequency, scheduledAt, privacyMode, createdAt, updatedAt)
           VALUES ('r-flag-fail-2', 'scan-1', 'daily', '2026-11-20T10:00:00Z', 2, '2026-11-14T00:00:00Z', '2026-11-14T00:00:00Z')`,
        );
      });
    });
  });
});
