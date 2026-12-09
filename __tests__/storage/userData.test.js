'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { exportUserData } = require('../../src/storage/userData.ts');
const { ANDROID_DOWNLOAD_INITIAL_URI } = require('../../src/utils/dataExport.ts');

function setup(platform = 'android') {
  const scans = ['', 'user-a', 'user-b'].map((ownerId, index) => ({
    id: `scan-${index}`,
    ownerId,
    createdAt: '2026-11-14T10:00:00.000Z',
    riskLevel: 'low',
    topClass: 'Melanocytic Nevi',
    malignantProbability: 0.1,
    allProbabilities: '[0.1,0.1,0.1,0.1,0.15,0.15,0.15,0.15]',
    imagePath: `scans/scan-${index}/image.jpg`,
    thumbnailPath: `scans/scan-${index}/thumbnail.jpg`,
    bodySite: null,
    symptomNotes: null,
  }));
  const calls = [];
  const db = {
    async getAllAsync(sql, params) {
      assert.match(sql, /ownerId = \?/);
      calls.push(['query', params[0]]);
      return scans.filter(scan => scan.ownerId === params[0]);
    },
  };
  const driver = {
    platform,
    async pickDirectory(initialUri) {
      calls.push(['pick', initialUri]);
      return {
        uri: 'content://example/tree/primary%3ADownload%2FVarna',
        writeFile(fileName, contents) {
          calls.push(['write', fileName, JSON.parse(contents)]);
          return `content://example/document/primary%3ADownload%2FVarna%2F${fileName}`;
        },
      };
    },
    async shareFile(contents, fileName) {
      calls.push(['share', fileName, JSON.parse(contents)]);
    },
  };
  return { db, driver, calls };
}

describe('User data export workflow', () => {
  test('writes only the active owner records and returns the saved location', async () => {
    const { db, driver, calls } = setup();
    const result = await exportUserData(db, 'user-a', { driver });
    assert.equal(result.status, 'saved');
    assert.equal(result.destinationLabel, 'Download/Varna');
    assert.match(result.fileName, /^varna_export_\d+\.json$/);
    assert.deepEqual(calls[0], ['query', 'user-a']);
    assert.deepEqual(calls[1], ['pick', ANDROID_DOWNLOAD_INITIAL_URI]);
    const payload = calls.find(call => call[0] === 'write')[2];
    assert.equal(payload.ownerId, 'user-a');
    assert.equal(payload.totalScans, 1);
    assert.deepEqual(payload.scans.map(scan => scan.id), ['scan-1']);
    assert.ok(!calls.some(call => call[0] === 'share'));
  });

  test('exports guest records with the existing guest label', async () => {
    const { db, driver, calls } = setup('ios');
    assert.equal((await exportUserData(db, '', { driver })).status, 'share-sheet');
    const payload = calls.find(call => call[0] === 'share')[2];
    assert.equal(payload.ownerId, 'guest');
    assert.deepEqual(payload.scans.map(scan => scan.id), ['scan-0']);
    assert.ok(!calls.some(call => call[0] === 'pick'));
  });

  test('picker cancellation does not write or open the share sheet', async () => {
    const { db, driver, calls } = setup();
    driver.pickDirectory = async () => { throw new Error('Picker cancelled'); };
    assert.deepEqual(await exportUserData(db, 'user-a', { driver }), { status: 'cancelled' });
    assert.ok(!calls.some(call => ['write', 'share'].includes(call[0])));
  });

  test('falls back to sharing when the directory picker fails', async () => {
    const { db, driver, calls } = setup();
    driver.pickDirectory = async () => { throw new Error('Picker unavailable'); };
    assert.equal((await exportUserData(db, 'user-a', { driver })).status, 'share-sheet');
    assert.equal(calls.filter(call => call[0] === 'share').length, 1);
  });

  test('treats an empty directory selection as cancellation', async () => {
    const { db, driver, calls } = setup();
    driver.pickDirectory = async () => null;
    assert.deepEqual(await exportUserData(db, 'user-a', { driver }), { status: 'cancelled' });
    assert.equal(calls.some(call => call[0] === 'share'), false);
  });

  test('does not export if the owner changes while selecting a directory', async () => {
    const { db, driver, calls } = setup();
    let current = true;
    const original = driver.pickDirectory;
    driver.pickDirectory = async (uri) => { current = false; return original(uri); };
    assert.deepEqual(await exportUserData(db, 'user-a', { driver, isCurrent: () => current }), { status: 'cancelled' });
    assert.equal(calls.some(call => ['write', 'share'].includes(call[0])), false);
  });

  test('reports a protected folder before opening the share sheet', async () => {
    const { db, driver, calls } = setup();
    driver.pickDirectory = async () => ({
      uri: 'content://example/tree/primary%3A',
      writeFile() { throw new Error('SecurityException: not writable'); },
    });
    const result = await exportUserData(db, 'user-a', {
      driver,
      onProtectedFolder: () => calls.push(['protected-folder']),
    });
    assert.equal(result.status, 'share-sheet');
    assert.deepEqual(calls.map(call => call[0]), ['query', 'protected-folder', 'share']);
  });

  test('ordinary write failures fall back without a protected-folder notice', async () => {
    const { db, driver } = setup();
    driver.pickDirectory = async () => ({
      uri: 'content://example/tree/primary%3ADownload',
      writeFile() { throw new Error('Disk full'); },
    });
    assert.equal((await exportUserData(db, 'user-a', {
      driver,
      onProtectedFolder: () => assert.fail('Not a protected folder failure'),
    })).status, 'share-sheet');
  });

  test('sharing errors reach the screen error handler', async () => {
    const { db, driver } = setup('ios');
    driver.shareFile = async () => { throw new Error('Share failed'); };
    await assert.rejects(exportUserData(db, 'user-a', { driver }), /Share failed/);
  });

  test('database failures do not open a picker or share sheet', async () => {
    const { driver, calls } = setup();
    const db = { async getAllAsync() { throw new Error('Database unavailable'); } };
    await assert.rejects(exportUserData(db, 'user-a', { driver }), /Database unavailable/);
    assert.deepEqual(calls, []);
  });
});
