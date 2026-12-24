'use strict';

require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { SqliteCliDatabase } = require('./sqliteCli.js');
const { migrateDbIfNeeded } = require('../../src/storage/db/migrations.ts');
const { createScan, mergeGuestScans } = require('../../src/storage/repositories/scanRepository.ts');
const { fixtureResult, isFixture } = require('../../src/sync/contract.ts');
const { account, deleteData, insertSyncScan, project, toggle } = require('../../src/sync/local.ts');
const { synchronize } = require('../../src/sync/engine.ts');

const off = { state: 'off', generation: 0, wipe: 0, cursor: 0, deleted: [], enabledBy: null, consentAt: null };
const enabled = { ...off, state: 'enabled', generation: 1, enabledBy: randomUUID(), consentAt: '2026-12-24T00:00:00.000Z' };
const emptyPage = { results: [], cursor: 0 };

async function phone(t) {
  const directory = mkdtempSync(join(tmpdir(), 'varna-sync-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const db = new SqliteCliDatabase(join(directory, 'test.db'));
  await migrateDbIfNeeded(db);
  const removed = [];
  const record = async id => { removed.push(id); };
  const local = { db, owner: 'a', current: () => true, changed() {},
    handlers: { 'scan-photos': record, notification: record, exports: record } };
  let serial = 0;
  async function save(ownerId = local.owner) {
    const result = fixtureResult(randomUUID(), new Date(1700000000000 + serial++).toISOString());
    await insertSyncScan(db, { ...result, ownerId, updatedAt: result.createdAt,
      allProbabilities: result.probabilities, imagePath: 'photo', thumbnailPath: 'thumb',
      bodySite: 'private', symptomNotes: 'local only' }, local.current);
    return result;
  }
  return { db, local, removed, save };
}

test('first opt-in freezes the latest ten eligible results and excludes guest transfers and camera saves', async t => {
  const { db, local, save } = await phone(t);
  const scans = [];
  for (let i = 0; i < 11; i++) scans.push(await save());
  await save('b');
  await save('');
  await mergeGuestScans(db, 'a');
  const camera = fixtureResult(randomUUID(), '2026-01-01T00:00:00.000Z');
  await createScan(db, { ...camera, ownerId: 'a', modelVersion: 'local-model', updatedAt: camera.createdAt,
    imagePath: 'photo', thumbnailPath: 'thumb', allProbabilities: camera.probabilities });
  await toggle(local, true);
  const later = await save();
  const uploads = [];
  let control = off;
  await synchronize(local, async (path, body) => {
    if (path.startsWith('/control')) return control;
    if (!body) return emptyPage;
    if (path === '/enable') control = { ...enabled, enabledBy: body.operation };
    uploads.push([path, body.results]);
  });
  assert.deepEqual(uploads, [['/enable', scans.slice(1).reverse()], ['/results', [later]]]);
  const row = await db.getFirstAsync('SELECT * FROM scans WHERE id = ?', later.id);
  assert.equal(isFixture({ ...project(row), symptomNotes: 'unexpected' }), false);
  assert.throws(() => project({ ...row, modelVersion: 'local-model' }), /Invalid staging fixture/);
});

test('guest sessions and signed-out owners never contact the sync service', async t => {
  const { local } = await phone(t);
  const unexpected = () => assert.fail('request after sign-out');
  await assert.rejects(synchronize({ ...local, owner: '' }, unexpected), /Account changed/);
  await assert.rejects(synchronize({ ...local, current: () => false }, unexpected), /Account changed/);
});

test('offline saves survive reopening and retry with the same operation ID for the same owner', async t => {
  const { local, db, save } = await phone(t);
  await synchronize(local, async path => path.startsWith('/control') ? enabled : emptyPage);
  const result = await save();
  const attempts = [];
  const transport = async (path, body) => {
    if (path.startsWith('/control')) return enabled;
    if (!body) return emptyPage;
    attempts.push(body);
    if (attempts.length === 1) throw new Error('lost response');
  };
  await assert.rejects(synchronize(local, transport), /lost response/);
  const reopened = { ...local, db: new SqliteCliDatabase(db.file) };
  await synchronize({ ...reopened, owner: 'b' }, transport);
  assert.equal(attempts.length, 1);
  await synchronize(reopened, transport);
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.deepEqual(attempts[1].results, [result]);
  assert.deepEqual(await db.getAllAsync('SELECT * FROM sync_queue'), []);
});

test('reopening offline preserves consent for the correct owner and never queues transferred guest scans', async t => {
  const { local, db, save } = await phone(t);
  await synchronize(local, async path => path.startsWith('/control') ? enabled : emptyPage);
  const reopened = new SqliteCliDatabase(db.file);
  const owner = await account(reopened, 'a');
  assert.equal(owner.state, 'enabled');
  assert.equal(owner.consentAt, enabled.consentAt);
  assert.equal(owner.consentVersion, 'staging-v1');
  const guest = await save('');
  await mergeGuestScans(reopened, 'a');
  const mine = await save();
  const other = { ...local, db: reopened, owner: 'b' };
  await synchronize(other, async path => {
    assert.match(path, /^\/control/);
    return off;
  });
  assert.equal((await account(reopened, 'b')).consentAt, null);
  assert.deepEqual(await reopened.getAllAsync('SELECT ownerId, target FROM sync_queue'),
    [{ ownerId: 'a', target: mine.id }]);
  assert.deepEqual(await reopened.getFirstAsync('SELECT ownerId, seedEligible, syncState FROM scans WHERE id = ?', guest.id),
    { ownerId: 'a', seedEligible: 0, syncState: 'local-only' });
});

test('turning off during a lost enable response cancels the matching consent and preserves local history', async t => {
  const { local, db, save, removed } = await phone(t);
  await save();
  await toggle(local, true);
  let remote = off;
  await assert.rejects(synchronize(local, async (path, body) => {
    if (!body) return off;
    remote = { ...enabled, enabledBy: body.operation };
    throw new Error('offline');
  }), /offline/);
  await toggle(local, false);
  const sent = [];
  await synchronize(local, async (path, body) => {
    if (path.startsWith('/control')) return remote;
    sent.push(path);
    assert.equal(body.generation, 1);
    remote = { ...off, generation: 2, state: 'erasing' };
  });
  assert.deepEqual(sent, ['/disable']);
  assert.equal((await account(db, 'a')).state, 'erasing');
  assert.deepEqual(await db.getAllAsync('SELECT syncState FROM scans'), [{ syncState: 'local-only' }]);
  assert.deepEqual(removed, []);
});

test('a wipe while sync is off clears offline history once and preserves other owners and new saves', async t => {
  const { db, local, save, removed } = await phone(t);
  const old = await save();
  const other = await save('b');
  const guest = await save('');
  const wipe = async () => ({ ...off, generation: 2, wipe: 1 });
  await synchronize(local, wipe);
  const fresh = await save();
  await synchronize(local, wipe);
  assert.deepEqual(removed.sort(), [old.id, 'a'].sort());
  assert.deepEqual((await db.getAllAsync('SELECT id FROM scans ORDER BY createdAt')).map(row => row.id),
    [other.id, guest.id, fresh.id]);
  assert.equal((await account(db, 'a')).state, 'off');
});

test('deleting an unsynced record cannot enqueue a cloud delete or erase a different owner', async t => {
  const { db, local, save, removed } = await phone(t);
  const mine = await save();
  const other = await save('b');
  assert.equal((await deleteData(local, other.id)).deleted, 0);
  assert.equal((await deleteData(local, mine.id)).deleted, 1);
  assert.deepEqual(removed, [mine.id]);
  assert.deepEqual(await db.getAllAsync('SELECT * FROM sync_queue'), []);
});

test('rejects a malformed download without moving the cursor or replacing private fields', async t => {
  const { db, local, save } = await phone(t);
  const result = await save();
  await assert.rejects(synchronize(local, async path => path.startsWith('/control') ? enabled : {
    results: [{ ...result, imagePath: 'forbidden' }], cursor: 4,
  }), /Invalid staging results/);
  assert.equal((await account(db, 'a')).resultCursor, 0);
  assert.deepEqual(await db.getFirstAsync('SELECT imagePath, symptomNotes FROM scans'),
    { imagePath: 'photo', symptomNotes: 'local only' });
});
