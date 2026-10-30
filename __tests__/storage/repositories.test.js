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
    assert.deepEqual(await getDashboardStats(db), {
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
    assert.equal(calculateScanStreak(['2026-10-29', '2026-10-28'], reference), 0);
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
});

describe('scan save rollback', () => {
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
