'use strict';

require('ts-node/register/transpile-only');

const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { INITIAL_SCHEMA_SQL } = require('../../src/storage/db/migrations.ts');
const {
  createScan,
  calculateScanStreak,
  deleteAllScans,
  deleteScan,
  getDashboardStats,
  getScanById,
  listScans,
  mergeGuestScans,
} = require('../../src/storage/repositories/scanRepository.ts');
const { saveScanResultCore } = require('../../src/storage/saveScanResultCore.ts');

class SqliteCliDatabase {
  constructor(file) {
    this.file = file;
  }

  async execAsync(sql) {
    this.execute(sql);
  }

  async runAsync(sql, ...params) {
    this.execute(bindParams(sql, params));
  }

  async getFirstAsync(sql, ...params) {
    return this.query(bindParams(sql, params))[0] ?? null;
  }

  async getAllAsync(sql, params = []) {
    return this.query(bindParams(sql, params));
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
  db.execAsync(INITIAL_SCHEMA_SQL);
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

  test('deleteAllScans invokes onDeleteAllPhotos callback after rows are removed', async () => {
    let callbackCalled = false;
    await createScan(db, scanInput('to-delete'));
    await deleteAllScans(db, '', async () => {
      callbackCalled = true;
    });
    assert.equal(callbackCalled, true);
    assert.equal((await listScans(db)).length, 0);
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
