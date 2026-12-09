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
  createScan,
  calculateScanStreak,
  deleteAllScans,
  deleteScan,
  getDashboardStats,
  getScanById,
  listScanIds,
  listScans,
  mergeGuestScans,
  updateScanNotes,
} = require('../../src/storage/repositories/scanRepository.ts');
const {
  getSettings,
  updateSettings,
} = require('../../src/storage/repositories/settingsRepository.ts');
const { saveScanResultCore } = require('../../src/storage/saveScanResultCore.ts');
const { deleteOwnerScans, retryPrivacyCleanup } = require('../../src/storage/privacyCleanup.ts');
const { createReminder, listReminders } = require('../../src/storage/repositories/reminderRepository.ts');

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
    const flat = Array.isArray(params[0]) ? params[0] : params;
    return this.query(bindParams(sql, flat));
  }

  execute(sql) {
    execFileSync('sqlite3', ['-batch', this.file, sql], { stdio: 'pipe' });
  }

  query(sql) {
    const output = execFileSync('sqlite3', ['-json', this.file, sql], {
      encoding: 'utf8',
    }).trim();
    return output ? JSON.parse(output) : [];
  }
}

function bindParams(sql, params) {
  let index = 0;
  return sql.replace(/\?/g, () => toSqlLiteral(params[index++]));
}

function toSqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

function scanInput(id, ownerId = '') {
  return {
    id,
    createdAt: '2026-10-30T10:00:00.000Z',
    updatedAt: '2026-10-30T10:00:00.000Z',
    ownerId,
    imagePath: `scans/${id}/image.jpg`,
    thumbnailPath: `scans/${id}/thumbnail.jpg`,
    riskLevel: 'low',
    topClass: 'Melanocytic Nevi',
    malignantProbability: 0.1,
    allProbabilities: [0.1, 0.1, 0.1, 0.1, 0.15, 0.15, 0.15, 0.15],
  };
}

function assessment() {
  return {
    success: true,
    gatekeeper: { passed: true },
    modelOutput: {
      logits: [1, 0, 0, 0, 0, 0, 0, 0],
      probabilities: [0.5, 0.1, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05],
      topClass: 'Melanoma',
      topConfidence: 0.5,
      malignantProbability: 0.8,
    },
    riskAssessment: {
      riskLevel: 'high',
      message: 'Consult a doctor',
      recommendConsultation: true,
    },
  };
}

let directory;
let db;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'project-varna-'));
  db = new SqliteCliDatabase(join(directory, 'test.db'));
  db.execAsync(INITIAL_SCHEMA_SQL + MIGRATION_V3_SQL);
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe('scan repository integration', () => {
  test('creates, lists, reads, and calculates dashboard stats', async () => {
    await createScan(db, scanInput('scan-1'));
    await createScan(db, { ...scanInput('scan-2'), createdAt: '2026-10-29T10:00:00.000Z' });

    assert.equal((await listScans(db)).map((scan) => scan.id).join(','), 'scan-1,scan-2');
    const stored = await getScanById(db, 'scan-1');
    assert.equal(stored.topClass, 'Melanocytic Nevi');
    assert.equal(stored.thumbnailPath, 'scans/scan-1/thumbnail.jpg');
    assert.deepEqual(JSON.parse(stored.allProbabilities), scanInput('scan-1').allProbabilities);
    assert.deepEqual(await getDashboardStats(db, '', new Date('2026-10-30T10:00:00.000Z')), {
      totalScans: 2,
      lastScanAt: '2026-10-30T10:00:00.000Z',
      streak: 2,
    });
  });

  test('calculates streaks from distinct consecutive dates', () => {
    const reference = new Date('2026-10-30T12:00:00.000Z');
    assert.equal(calculateScanStreak([], reference), 0);
    assert.equal(calculateScanStreak(['2026-10-30'], reference), 1);
    assert.equal(calculateScanStreak(['2026-10-30', '2026-10-29', '2026-10-28'], reference), 3);
    assert.equal(calculateScanStreak(['2026-10-30', '2026-10-28'], reference), 1);
    assert.equal(calculateScanStreak(['2026-10-29'], reference), 1);
    assert.equal(calculateScanStreak(['2026-10-29', '2026-10-28'], reference), 2);
    assert.equal(calculateScanStreak(['2026-10-28'], reference), 0);
    assert.equal(calculateScanStreak(['2026-10-30', '2026-10-30', '2026-10-29'], reference), 2);
  });

  test('filters scans by owner, risk, and search text', async () => {
    await createScan(db, scanInput('guest'));
    await createScan(db, { ...scanInput('account'), ownerId: 'user-1', riskLevel: 'high' });
    await createScan(db, { ...scanInput('follow-up'), ownerId: 'user-1', riskLevel: 'uncertain' });

    assert.equal((await listScans(db, { ownerId: 'user-1' })).length, 2);
    assert.equal((await listScans(db, { riskLevel: 'high', ownerId: 'user-1' })).length, 1);
    assert.equal((await listScans(db, { riskLevel: 'uncertain', ownerId: 'user-1' })).length, 1);
    assert.equal((await listScans(db, { search: 'Melanocytic', ownerId: '' })).length, 1);
    assert.equal(await getScanById(db, 'account'), null);
  });

  test('deletes one owner record and then all remaining records', async () => {
    await createScan(db, scanInput('guest-1'));
    await createScan(db, { ...scanInput('guest-2'), createdAt: '2026-10-29T10:00:00.000Z' });
    await createScan(db, { ...scanInput('account-1'), ownerId: 'user-1' });

    await deleteScan(db, 'guest-1');
    assert.equal((await listScans(db)).length, 1);
    await deleteAllScans(db);
    assert.equal((await listScans(db)).length, 0);
    assert.equal((await listScans(db, { ownerId: 'user-1' })).length, 1);
  });

  test('updates notes only for the matching owner', async () => {
    const { updateScanNotes } = require('../../src/storage/repositories/scanRepository.ts');
    await createScan(db, scanInput('notes'));
    await updateScanNotes(db, 'notes', 'itching', 'wrong-owner');
    assert.equal((await getScanById(db, 'notes')).symptomNotes, null);
    await updateScanNotes(db, 'notes', 'itching');
    assert.equal((await getScanById(db, 'notes')).symptomNotes, 'itching');
  });

  test('enforces strict multi-account ownership isolation', async () => {
    const { updateScanNotes } = require('../../src/storage/repositories/scanRepository.ts');
    await createScan(db, { ...scanInput('alpha-scan'), ownerId: 'user-alpha' });
    await createScan(db, { ...scanInput('beta-scan'), ownerId: 'user-beta' });
    await createScan(db, scanInput('guest-scan'));

    // user-beta cannot read user-alpha's scan
    assert.equal(await getScanById(db, 'alpha-scan', 'user-beta'), null);
    // guest cannot read user-alpha's scan
    assert.equal(await getScanById(db, 'alpha-scan', ''), null);
    // user-alpha can read their scan
    assert.equal((await getScanById(db, 'alpha-scan', 'user-alpha')).id, 'alpha-scan');

    // listing is strictly isolated
    assert.deepEqual((await listScans(db, { ownerId: 'user-alpha' })).map((s) => s.id), ['alpha-scan']);
    assert.deepEqual((await listScans(db, { ownerId: 'user-beta' })).map((s) => s.id), ['beta-scan']);
    assert.deepEqual((await listScans(db, { ownerId: '' })).map((s) => s.id), ['guest-scan']);

    // user-beta cannot update notes on user-alpha's scan
    await updateScanNotes(db, 'alpha-scan', 'malicious change', 'user-beta');
    assert.equal((await getScanById(db, 'alpha-scan', 'user-alpha')).symptomNotes, null);

    // user-beta cannot delete user-alpha's scan
    await deleteScan(db, 'alpha-scan', 'user-beta');
    assert.notEqual(await getScanById(db, 'alpha-scan', 'user-alpha'), null);

    // user-alpha can delete their own scan
    await deleteScan(db, 'alpha-scan', 'user-alpha');
    assert.equal(await getScanById(db, 'alpha-scan', 'user-alpha'), null);
    // beta-scan and guest-scan remain intact
    assert.notEqual(await getScanById(db, 'beta-scan', 'user-beta'), null);
    assert.notEqual(await getScanById(db, 'guest-scan', ''), null);
  });

  test('deleteAllScans passes only the deleted owner IDs to photo cleanup after removing rows', async () => {
    let callbackCalled = false;
    await createScan(db, scanInput('to-delete'));
    await createScan(db, scanInput('other-owner', 'user-1'));
    await deleteAllScans(db, '', async (scanIds) => {
      callbackCalled = true;
      assert.deepEqual(scanIds, ['to-delete']);
      assert.equal((await listScans(db)).length, 0);
    });
    assert.equal(callbackCalled, true);
    assert.equal((await listScans(db)).length, 0);
    assert.equal((await listScans(db, { ownerId: 'user-1' })).length, 1);
  });

  for (const ownerToDelete of ['user-a', '']) {
    test(`privacy deletion preserves other accounts' photos, records, and reminders (${ownerToDelete || 'guest'})`, async () => {
      const owners = ['user-a', 'user-b', ''];
      const photos = new Set();
      const cancelledNotifications = [];
      for (const [index, ownerId] of owners.entries()) {
        const scanId = `privacy-scan-${index}`;
        await createScan(db, scanInput(scanId, ownerId));
        photos.add(scanId);
        await createReminder(db, {
          id: `privacy-reminder-${index}`,
          ownerId,
          scanId,
          frequency: 'weekly',
          scheduledAt: '2026-11-21T10:00:00.000Z',
          notificationId: `privacy-notification-${index}`,
          isPaused: ownerId === 'user-b',
        });
      }
      await createScan(db, scanInput('soft-deleted', ownerToDelete));
      await db.runAsync('UPDATE scans SET deletedAt = ? WHERE id = ?', '2026-11-13T10:00:00.000Z', 'soft-deleted');
      photos.add('soft-deleted');
      await deleteOwnerScans(db, ownerToDelete, undefined, () => true, {
        'scan-photos': async (scanId) => { photos.delete(scanId); },
        notification: async (id) => { cancelledNotifications.push(id); },
        exports: async () => {},
      });
      assert.deepEqual(await db.getAllAsync('SELECT id FROM scans WHERE ownerId = ?', [ownerToDelete]), []);
      assert.deepEqual(await listReminders(db, { ownerId: ownerToDelete }), []);
      assert.ok(!photos.has('soft-deleted'));
      const deletedIndex = owners.indexOf(ownerToDelete);
      assert.deepEqual(cancelledNotifications, [`privacy-notification-${deletedIndex}`]);
      assert.ok(!photos.has(`privacy-scan-${deletedIndex}`));
      for (const [index, ownerId] of owners.entries()) {
        if (ownerId === ownerToDelete) continue;
        assert.equal((await listScans(db, { ownerId })).length, 1);
        assert.equal((await listReminders(db, { ownerId })).length, 1);
        assert.ok(photos.has(`privacy-scan-${index}`));
      }
    });
  }

  test('owner-scoped deletion skips unrelated files and retries incomplete cleanup', async () => {
    await createScan(db, scanInput('own-scan', 'user-a'));
    const calls = [];
    let diskAvailable = false;
    const handlers = {
      'scan-photos': async (id) => {
        calls.push(id);
        if (!diskAvailable) throw new Error('Storage temporarily unavailable');
      },
      notification: async () => {},
      exports: async () => {},
    };
    assert.deepEqual(await deleteOwnerScans(db, 'user-b', 'own-scan', () => true, handlers), { deleted: 0, pending: 0 });
    assert.ok(await getScanById(db, 'own-scan', 'user-a'));
    assert.deepEqual(calls, []);
    assert.deepEqual(await deleteOwnerScans(db, 'user-a', 'own-scan', () => true, handlers), { deleted: 1, pending: 1 });
    assert.equal(await getScanById(db, 'own-scan', 'user-a'), null);
    diskAvailable = true;
    const reopenedDb = new SqliteCliDatabase(db.file);
    await retryPrivacyCleanup(reopenedDb, 'user-a', handlers);
    assert.deepEqual(calls, ['own-scan', 'own-scan']);
    assert.deepEqual(await reopenedDb.getAllAsync('SELECT * FROM privacy_cleanup'), []);
  });

  test('mergeGuestScans transfers guest scans to the newly authenticated owner', async () => {
    await createScan(db, scanInput('guest-1', ''));
    await createScan(db, scanInput('guest-2', ''));
    await createScan(db, scanInput('other-user-scan', 'user-existing'));

    const mergedCount = await mergeGuestScans(db, 'user-new');
    assert.equal(mergedCount, 2);

    // Guest scans now belong to user-new
    assert.deepEqual((await listScans(db, { ownerId: 'user-new' })).map((s) => s.id).sort(), ['guest-1', 'guest-2']);
    // Guest now has 0 scans
    assert.equal((await listScans(db, { ownerId: '' })).length, 0);
    // Other user scans remain untouched
    assert.deepEqual((await listScans(db, { ownerId: 'user-existing' })).map((s) => s.id), ['other-user-scan']);
  });
});

describe('scan save rollback', () => {
  test('persists ownerId, bodySite, and symptomNotes when options are passed', async () => {
    let savedInput;
    await saveScanResultCore(
      'temp.jpg',
      assessment(),
      {
        createId: () => 'scan-options-test',
        now: () => '2026-10-30T10:00:00.000Z',
        processPhoto: async () => ({ imagePath: 'p1', thumbnailPath: 'p2' }),
        createRecord: async (input) => {
          savedInput = input;
        },
        deletePhotos: async () => {},
      },
      {
        ownerId: 'user-vip',
        bodySite: 'Left Arm',
        symptomNotes: 'Recent itching',
      },
    );

    assert.equal(savedInput.id, 'scan-options-test');
    assert.equal(savedInput.ownerId, 'user-vip');
    assert.equal(savedInput.bodySite, 'Left Arm');
    assert.equal(savedInput.symptomNotes, 'Recent itching');
  });

  test('listScanIds retrieves all non-deleted scan IDs across all owners', async () => {
    await createScan(db, scanInput('scan-id-1', 'user-1'));
    await createScan(db, scanInput('scan-id-2', 'user-2'));
    await createScan(db, scanInput('scan-id-guest', ''));

    const ids = await listScanIds(db);
    assert.ok(ids.includes('scan-id-1'));
    assert.ok(ids.includes('scan-id-2'));
    assert.ok(ids.includes('scan-id-guest'));
  });

  test('excludes soft-deleted scans from all read and list operations', async () => {
    await createScan(db, scanInput('scan-active', 'owner-soft'));
    await createScan(db, scanInput('scan-deleted', 'owner-soft'));

    // Soft-delete scan-deleted
    await db.runAsync(
      'UPDATE scans SET deletedAt = ? WHERE id = ?',
      new Date().toISOString(),
      'scan-deleted',
    );

    // getScanById must return null for soft-deleted scan
    assert.equal(await getScanById(db, 'scan-deleted', 'owner-soft'), null);
    const active = await getScanById(db, 'scan-active', 'owner-soft');
    assert.ok(active);
    assert.equal(active.id, 'scan-active');

    // listScans must exclude soft-deleted scan
    const list = await listScans(db, { ownerId: 'owner-soft' });
    assert.equal(list.length, 1);
    assert.equal(list[0].id, 'scan-active');

    // listScanIds must exclude soft-deleted scan
    const allIds = await listScanIds(db);
    assert.ok(allIds.includes('scan-active'));
    assert.equal(allIds.includes('scan-deleted'), false);

    // updateScanNotes should not mutate soft-deleted scan
    await updateScanNotes(db, 'scan-deleted', 'mutated note', 'owner-soft');
    const directRow = await db.getFirstAsync('SELECT symptomNotes FROM scans WHERE id = ?', 'scan-deleted');
    assert.equal(directRow.symptomNotes, null);
  });

  test('supports whitespace-trimmed and date-based search queries', async () => {
    await createScan(db, {
      ...scanInput('search-target', 'user-search'),
      topClass: 'Melanoma',
      createdAt: '2026-11-14T10:30:00.000Z',
    });

    // Trimmed search
    const trimmedResults = await listScans(db, { ownerId: 'user-search', search: '   Melanoma   ' });
    assert.equal(trimmedResults.length, 1);
    assert.equal(trimmedResults[0].id, 'search-target');

    // Search by partial timestamp
    const dateResults = await listScans(db, { ownerId: 'user-search', search: '2026-11-14' });
    assert.equal(dateResults.length, 1);
    assert.equal(dateResults[0].id, 'search-target');

    // Empty whitespace search returns all without filter
    const blankResults = await listScans(db, { ownerId: 'user-search', search: '    ' });
    assert.equal(blankResults.length, 1);
  });

  test('removes permanent photos when the database insert fails', async () => {
    const calls = [];
    await assert.rejects(
      saveScanResultCore('temporary.jpg', assessment(), {
        createId: () => 'scan-rollback',
        now: () => '2026-10-30T10:00:00.000Z',
        processPhoto: async () => {
          calls.push('process');
          return { imagePath: 'scans/scan-rollback/image.jpg', thumbnailPath: 'scans/scan-rollback/thumbnail.jpg' };
        },
        createRecord: async () => {
          calls.push('insert');
          throw new Error('database unavailable');
        },
        deletePhotos: async (scanId) => calls.push(`delete:${scanId}`),
      }),
      /database unavailable/,
    );
    assert.deepEqual(calls, ['process', 'insert', 'delete:scan-rollback']);
  });
});

describe('settings repository integration', () => {
  let tempDir;
  let db;

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'varna-settings-test-'));
    db = new SqliteCliDatabase(join(tempDir, 'test.db'));
    await db.execAsync(INITIAL_SCHEMA_SQL);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test('retrieves default initial settings from seeded schema row', async () => {
    const settings = await getSettings(db);
    assert.deepEqual(settings, {
      syncEnabled: false,
      consentAt: null,
      consentVersion: null,
    });
  });

  test('updates settings and persists consent timestamps accurately', async () => {
    const consentTime = '2026-11-14T01:00:00.000Z';
    await updateSettings(db, {
      syncEnabled: true,
      consentAt: consentTime,
      consentVersion: 'v2.1',
    });

    const updated = await getSettings(db);
    assert.equal(updated.syncEnabled, true);
    assert.equal(updated.consentAt, consentTime);
    assert.equal(updated.consentVersion, 'v2.1');

    // Toggle syncEnabled back to false
    await updateSettings(db, {
      syncEnabled: false,
      consentAt: consentTime,
      consentVersion: 'v2.1',
    });

    const toggled = await getSettings(db);
    assert.equal(toggled.syncEnabled, false);
    assert.equal(toggled.consentAt, consentTime);
  });
});
