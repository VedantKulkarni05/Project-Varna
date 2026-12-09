'use strict';

require('ts-node/register/transpile-only');

const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { INITIAL_SCHEMA_SQL, MIGRATION_V3_SQL } = require('../../src/storage/db/migrations.ts');
const {
  createReminder,
  getReminderById,
  getReminderByScanId,
  listReminders,
  updateReminder,
  togglePauseReminder,
  deleteReminder,
  deleteRemindersByScanId,
  deleteAllRemindersByOwner,
} = require('../../src/storage/repositories/reminderRepository.ts');
const { mergeGuestScans } = require('../../src/storage/repositories/scanRepository.ts');

class SqliteCliDatabase {
  constructor(file) {
    this.file = file;
  }

  async withExclusiveTransactionAsync(work) { await work(this); }

  async execAsync(sql) {
    this.execute(sql);
  }

  async runAsync(sql, ...params) {
    return this.query(bindParams(sql, params) + ' ; SELECT changes() AS changes')[0];
  }

  async getFirstAsync(sql, ...params) {
    return this.query(bindParams(sql, params))[0] ?? null;
  }

  async getAllAsync(sql, ...params) {
    return this.query(bindParams(sql, params));
  }

  execute(sql) {
    execFileSync('sqlite3', ['-batch', this.file, sql], { stdio: 'pipe' });
  }

  query(sql) {
    const output = execFileSync('sqlite3', ['-json', this.file, sql], {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    return output.length === 0 ? [] : JSON.parse(output);
  }
}

function bindParams(sql, params) {
  let paramIndex = 0;
  return sql.replace(/\?/g, () => {
    if (paramIndex >= params.length) {
      throw new Error('Too few parameters supplied for query');
    }
    const val = params[paramIndex++];
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return String(val);
    if (typeof val === 'boolean') return val ? '1' : '0';
    return `'${String(val).replace(/'/g, "''")}'`;
  });
}

describe('reminder repository integration', () => {
  let tempDir;
  let db;

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'varna-reminders-test-'));
    db = new SqliteCliDatabase(join(tempDir, 'test.db'));
    await db.execAsync(INITIAL_SCHEMA_SQL + MIGRATION_V3_SQL);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test('creates, reads, lists, and isolates reminders across owners', async () => {
    const r1 = await createReminder(db, {
      scanId: 'scan-1',
      ownerId: 'owner-A',
      frequency: 'weekly',
      scheduledAt: '2026-11-13T10:00:00.000Z',
      bodySite: 'Left Forearm',
      lesionClass: 'Melanoma',
      notificationId: 'notif-1',
    });

    assert.ok(r1.id.startsWith('rem_'));
    assert.equal(r1.ownerId, 'owner-A');
    assert.equal(r1.scanId, 'scan-1');
    assert.equal(r1.frequency, 'weekly');
    assert.equal(r1.isPaused, false);
    assert.equal(r1.privacyMode, false);

    // Read by scanId
    const found = await getReminderByScanId(db, 'scan-1', 'owner-A');
    assert.ok(found);
    assert.equal(found.id, r1.id);

    // Multi-account isolation: owner-B cannot see owner-A's reminder
    const isolated = await getReminderByScanId(db, 'scan-1', 'owner-B');
    assert.equal(isolated, null);

    // List reminders for owner-A
    const listA = await listReminders(db, { ownerId: 'owner-A' });
    assert.equal(listA.length, 1);
    assert.equal(listA[0].id, r1.id);

    // List reminders for owner-B
    const listB = await listReminders(db, { ownerId: 'owner-B' });
    assert.equal(listB.length, 0);
  });

  test('toggles pause and resume on a reminder', async () => {
    const rem = await createReminder(db, {
      scanId: 'scan-2',
      ownerId: 'owner-A',
      frequency: 'daily',
      scheduledAt: '2026-11-07T10:00:00.000Z',
    });

    assert.equal(rem.isPaused, false);

    // Pause
    const pausedState = await togglePauseReminder(db, rem.id, 'owner-A');
    assert.equal(pausedState, true);

    const checkPaused = await getReminderById(db, rem.id, 'owner-A');
    assert.equal(checkPaused.isPaused, true);

    // Resume
    const resumedState = await togglePauseReminder(db, rem.id, 'owner-A');
    assert.equal(resumedState, false);

    const checkResumed = await getReminderById(db, rem.id, 'owner-A');
    assert.equal(checkResumed.isPaused, false);
  });

  test('updates reminder frequency and privacy mode', async () => {
    const rem = await createReminder(db, {
      scanId: 'scan-3',
      ownerId: 'owner-A',
      frequency: 'hourly',
      scheduledAt: '2026-11-06T15:00:00.000Z',
      privacyMode: false,
    });

    await updateReminder(db, rem.id, 'owner-A', {
      frequency: 'monthly',
      privacyMode: true,
      scheduledAt: '2026-12-06T15:00:00.000Z',
    });

    const updated = await getReminderById(db, rem.id, 'owner-A');
    assert.equal(updated.frequency, 'monthly');
    assert.equal(updated.privacyMode, true);
    assert.equal(updated.scheduledAt, '2026-12-06T15:00:00.000Z');
  });

  test('deletes reminder by id and by scanId', async () => {
    const rem1 = await createReminder(db, {
      scanId: 'scan-4',
      ownerId: 'owner-A',
      frequency: 'weekly',
      scheduledAt: '2026-11-13T10:00:00.000Z',
    });

    await deleteReminder(db, rem1.id, 'owner-A');
    const afterDelete = await getReminderById(db, rem1.id, 'owner-A');
    assert.equal(afterDelete, null);

    const rem2 = await createReminder(db, {
      scanId: 'scan-5',
      ownerId: 'owner-A',
      frequency: 'daily',
      scheduledAt: '2026-11-07T10:00:00.000Z',
    });
    assert.ok(rem2.id);

    await deleteRemindersByScanId(db, 'scan-5', 'owner-A');
    const afterScanDelete = await getReminderByScanId(db, 'scan-5', 'owner-A');
    assert.equal(afterScanDelete, null);
  });

  test('deleteAllRemindersByOwner removes all reminders for specific owner only', async () => {
    await createReminder(db, {
      scanId: 'scan-bulk-1',
      ownerId: 'owner-purge',
      frequency: 'weekly',
      scheduledAt: '2026-11-20T10:00:00.000Z',
    });
    await createReminder(db, {
      scanId: 'scan-bulk-2',
      ownerId: 'owner-purge',
      frequency: 'monthly',
      scheduledAt: '2026-12-20T10:00:00.000Z',
    });
    const keeper = await createReminder(db, {
      scanId: 'scan-bulk-keep',
      ownerId: 'owner-keep',
      frequency: 'daily',
      scheduledAt: '2026-11-15T10:00:00.000Z',
    });

    await deleteAllRemindersByOwner(db, 'owner-purge');

    const purgedList = await listReminders(db, { ownerId: 'owner-purge', includePaused: true });
    assert.equal(purgedList.length, 0);

    const kept = await getReminderById(db, keeper.id, 'owner-keep');
    assert.ok(kept);
    assert.equal(kept.scanId, 'scan-bulk-keep');
  });

  test('mergeGuestScans migrates reminders created under guest ownership', async () => {
    await db.execAsync(`
      INSERT INTO scans (id, createdAt, updatedAt, ownerId, modelVersion, imagePath, thumbnailPath, riskLevel, topClass, malignantProbability, allProbabilities)
      VALUES ('scan-guest-1', '2026-01-01', '2026-01-01', '', 'fixture', 'photo', 'thumb', 'low', 'fixture', 0.0, '[]');
    `);
    const guestRem = await createReminder(db, {
      scanId: 'scan-guest-1',
      ownerId: '',
      frequency: 'monthly',
      scheduledAt: '2026-12-06T10:00:00.000Z',
    });

    await mergeGuestScans(db, 'user_target_clerk');

    const migrated = await getReminderById(db, guestRem.id, 'user_target_clerk');
    assert.ok(migrated);
    assert.equal(migrated.ownerId, 'user_target_clerk');

    const guestSearch = await getReminderById(db, guestRem.id, '');
    assert.equal(guestSearch, null);
  });
});
