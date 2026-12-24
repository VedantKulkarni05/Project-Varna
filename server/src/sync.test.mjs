import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { MongoClient } from 'mongodb'
import { authenticate } from './auth.ts'
import { api } from './api.ts'
import { syncStore } from './store.ts'
import { snapshots } from './backup.ts'
import { migrateDbIfNeeded } from '../../src/storage/db/migrations.ts'
import { mergeGuestScans } from '../../src/storage/repositories/scanRepository.ts'
import { MODEL_VERSION } from '../../src/storage/types.ts'
import { policy, fixtureResult as fixture } from '../../src/sync/contract.ts'
import { account, deleteData, insertSyncScan, toggle } from '../../src/sync/local.ts'
import { synchronize } from '../../src/sync/engine.ts'

function fabricated(preview, id, date) {
  const row = fixture(id, date)
  if (preview) row.modelVersion = MODEL_VERSION
  return row
}

async function device(t, owner, preview = false) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  const db = {
    execAsync: query => sql.exec(query),
    runAsync: (query, ...args) => sql.prepare(query).run(...args),
    getFirstAsync: (query, ...args) => sql.prepare(query).get(...args),
    getAllAsync: (query, ...args) => sql.prepare(query).all(...args),
    withTransactionAsync: async work => {
      sql.exec('BEGIN')
      try {
        await work(db)
        sql.exec('COMMIT')
      } catch (error) {
        sql.exec('ROLLBACK')
        throw error
      }
    },
  }
  db.withExclusiveTransactionAsync = db.withTransactionAsync
  await migrateDbIfNeeded(db)
  const removed = []
  const record = async id => { removed.push(id) }
  const local = { preview, owner, db, current: () => true, changed() {},
    handlers: { 'scan-photos': record, notification: record, exports: record } }
  let serial = 0
  async function save(user = owner) {
    const result = fabricated(preview, randomUUID(), new Date(1700000000000 + serial++).toISOString())
    await insertSyncScan(db, { ...result, updatedAt: result.createdAt, ownerId: user,
      allProbabilities: result.probabilities, symptomNotes: 'private', bodySite: 'local',
      imagePath: 'photo', thumbnailPath: 'thumb' }, local.current, preview)
    return result.id
  }
  const rows = () => db.getAllAsync('SELECT * FROM scans WHERE ownerId = ?', owner)
  return { local, db, save, rows, removed }
}

test('a failed queue write rolls back the scan and leaves prior results intact', async t => {
  const phone = await device(t, 'transaction')
  const old = await phone.save()
  await toggle(phone.local, true)
  phone.db.execAsync(`CREATE TRIGGER inject_failure BEFORE INSERT ON sync_queue
    WHEN NEW.action = 'results' BEGIN SELECT RAISE(ABORT, 'queue unavailable'); END;`)
  await assert.rejects(phone.save(), /queue unavailable/)
  assert.deepEqual(phone.rows().map(row => row.id), [old])
  assert.deepEqual(phone.db.getAllAsync('SELECT action FROM sync_queue').map(row => row.action), ['enable'])
})

for (const preview of [false, true]) test((preview ? 'preview' : 'staging') +
  ' API, two SQLite clients, offline deletion and snapshot restore', async t => {
  const { consentVersion } = policy(preview)
  const fixtureResult = (id, date) => fabricated(preview, id, date)
  const phoneFor = owner => device(t, owner, preview)
  const client = new MongoClient(process.env.TEST_MONGO_URI ??
    'mongodb://127.0.0.1:27184/?directConnection=true&replicaSet=rs0', { serverSelectionTimeoutMS: 5000 })
  const prefix = 'test_' + randomUUID()
  t.after(async () => {
    for (const suffix of ['_results', '_control', '_backup']) await client.db(prefix + suffix).dropDatabase()
    await client.close()
  })
  const store = await syncStore(client, prefix, preview ? 'preview_' : 'demo_')
  const backup = await snapshots(client, store, prefix)
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const app = api(store, authenticate({
    jwtKey: publicKey.export({ format: 'pem', type: 'spki' }),
    publishableKey: 'pk_test_' + Buffer.from('varna-fixture-00.clerk.accounts.dev$').toString('base64'),
    secretKey: 'sk_test_placeholder',
  }), preview)
  function encode(value) {
    return Buffer.from(JSON.stringify(value)).toString('base64url')
  }
  function syntheticToken(owner) {
    const now = Math.floor(Date.now() / 1000)
    const header = encode({ alg: 'RS256', typ: 'JWT', kid: 'fixture', cat: 'cl_B7d4PD111AAA' })
    const claims = encode({ sub: owner, sid: 'sess_' + owner, iss: 'https://varna-fixture-00.clerk.accounts.dev',
      iat: now, nbf: now - 5, exp: now + 300, sts: 'active' })
    const input = header + '.' + claims
    return input + '.' + sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')
  }
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const health = await fetch('http://127.0.0.1:' + server.address().port + '/health')
  assert.deepEqual(await health.json(), { ok: true, mode: preview ? 'preview' : 'synthetic' })
  function transport(owner, session = owner) {
    const token = owner ? syntheticToken(owner) : ''
    return async (path, body) => {
      const response = await fetch('http://127.0.0.1:' + server.address().port + (preview ? '/v1/preview' : '/v1/sync') + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'X-Varna-Session': 'sess_' + session, 'Content-Type': 'application/json',
          Authorization: token ? 'Bearer ' + token : '' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error(String(response.status) + ' ' + response.headers.get('x-clerk-auth-reason'))
      if (response.status !== 204) return response.json()
    }
  }
  const a = await phoneFor('owner')
  const b = await phoneFor('owner')
  const request = transport('owner')
  const sync = phone => synchronize(phone.local, request)
  await assert.rejects(transport('')('/control?after=0'), /401/)
  await assert.rejects(transport('owner', 'other')('/control?after=0'), /401/)
  const command = { operation: randomUUID(), generation: 0, wipe: 0, consentVersion, results: [] }
  const result = fixtureResult(randomUUID(), new Date().toISOString())
  await assert.rejects(request('/enable', { ...command, consentVersion: policy(!preview).consentVersion }), /400/)
  await assert.rejects(request('/enable', { ...command, results: [fabricated(!preview, result.id, result.createdAt)] }), /400/)
  await assert.rejects(request('/enable', { ...command, owner: 'other' }), /400/)
  await assert.rejects(request('/enable', { ...command, results: [{ ...result, symptomNotes: 'private' }] }), /400/)
  await assert.rejects(request('/enable', { ...command, results: Array(11).fill(result) }), /400/)
  await assert.rejects(request('/enable', { ...command, results: [{ ...result, probabilities: [] }] }), /400/)
  for (const count of [0, 3]) {
    const user = 'seed' + count
    const phone = await phoneFor(user)
    for (let i = 0; i < count; i++) await phone.save()
    await toggle(phone.local, true)
    await synchronize(phone.local, transport(user))
    assert.equal(await store.results.countDocuments({ owner: user }), count)
  }
  const racing = transport('concurrent')
  await racing('/control?after=0')
  const attempts = await Promise.allSettled([racing('/enable', command),
    racing('/enable', { ...command, operation: randomUUID() })])
  assert.equal(attempts.filter(attempt => attempt.status === 'fulfilled').length, 1)
  const batch = { generation: 1, wipe: 0, operation: randomUUID(), results:
    Array.from({ length: 50 }, () => fixtureResult(randomUUID(), new Date().toISOString())) }
  await Promise.all([racing('/results', batch), racing('/results', batch)])
  await racing('/results', { ...batch, operation: randomUUID(), results: [result] })
  const other = await phoneFor('concurrent')
  let signedIn = true
  await assert.rejects(synchronize({ ...other.local, current: () => signedIn }, async path => {
    const response = await racing(path)
    if (path.startsWith('/results')) signedIn = false
    return response
  }), /Account changed/)
  assert.equal(other.rows().length, 0)
  await synchronize(other.local, racing)
  assert.equal(other.rows().length, 51)
  assert.equal(await store.results.countDocuments({ owner: 'concurrent' }), 51)

  for (let i = 0; i < 12; i++) await a.save()
  const older = await b.save()
  await b.save('')
  await toggle(a.local, true)
  await sync(a)
  await sync(b)
  await mergeGuestScans(b.db, 'owner')
  await sync(b)
  assert.equal(a.rows().filter(row => row.syncState === 'local-only').length, 2)
  assert.equal(b.rows().filter(row => row.imagePath === '' && !row.symptomNotes).length, 10)
  assert.equal(await store.results.countDocuments({ owner: 'owner' }), 10)
  await assert.rejects(transport('other')('/results?after=0&generation=1&wipe=0'), /409/)
  const id = await a.save()
  let replay
  await assert.rejects(synchronize(a.local, async (path, body) => {
    const reply = await request(path, body)
    if (body) {
      replay = body
      throw new Error('lost response')
    }
    return reply
  }), /lost response/)
  await sync(a)
  await sync(b)
  assert.equal(await store.results.countDocuments({ owner: 'owner' }), 11)
  assert.equal(a.rows().find(row => row.id === id).symptomNotes, 'private')
  a.db.runAsync(`INSERT INTO reminders(id, ownerId, scanId, frequency, scheduledAt, notificationId, createdAt, updatedAt)
    VALUES ('r', 'owner', ?, 'daily', 'today', 'alarm', 'today', 'today')`, id)
  await backup.save('before')
  const recover = a.rows().find(row => row.syncState === 'synced' && row.id !== id)
  await store.results.deleteOne({ owner: 'owner', 'result.id': recover.id })
  await deleteData(b.local, id)
  await sync(b)
  await sync(a)
  assert.ok(a.removed.includes('alarm') && a.removed.includes(id))
  assert.ok(!a.rows().some(row => row.id === id))
  await request('/results', { ...replay, operation: randomUUID() })
  await backup.restore('before')
  assert.equal(await store.results.countDocuments({ 'result.id': id }), 0)
  assert.equal(await store.results.countDocuments({ 'result.id': recover.id }), 1)
  await b.save()
  await toggle(a.local, false)
  await assert.rejects(synchronize(a.local, async () => { throw new Error('offline') }), /offline/)
  assert.equal((await account(a.db, 'owner')).state, 'disabling')
  await sync(a)
  await assert.rejects(request('/results', { ...replay, operation: randomUUID() }), /409/)
  await store.sweep()
  await store.sweep()
  await sync(a)
  await toggle(a.local, true)
  await sync(a)
  await sync(b)
  assert.ok(b.rows().some(row => row.id === older))
  assert.equal(await store.results.countDocuments({ owner: 'owner' }), 10)
  await a.save('other')
  await deleteData(a.local)
  await assert.rejects(synchronize(a.local, async (path, body) => {
    const response = await request(path, body)
    if (path === '/wipe') throw new Error('interrupted')
    return response
  }), /interrupted/)
  await sync(a)
  assert.equal((await account(a.db, 'owner')).wipe, 1)
  await b.save()
  await store.sweep()
  await store.sweep()
  await sync(b)
  assert.equal(b.rows().length, 0)
  assert.equal(a.db.getFirstAsync("SELECT COUNT(*) AS n FROM scans WHERE ownerId = 'other'").n, 1)
  assert.equal((await account(b.db, 'owner')).state, 'off')
  await b.save()
  await sync(b)
  assert.equal(b.rows().length, 1)
  await backup.restore('before')
  assert.equal(await store.results.countDocuments({ owner: 'owner' }), 0)
  assert.equal(await store.results.countDocuments({ owner: 'seed3' }), 3)

  await t.test('offline delete wins after re-enabling, including lost replies and snapshot restore', async () => {
    const owner = 'delayed-delete'
    const first = await phoneFor(owner)
    const second = await phoneFor(owner)
    const send = transport(owner)
    const refresh = phone => synchronize(phone.local, send)
    const id = await first.save()
    const keep = await first.save()
    await toggle(first.local, true)
    await refresh(first)
    await refresh(second)
    assert.equal((await deleteData(second.local, id)).deleted, 1)
    await toggle(first.local, false)
    await refresh(first)
    await store.sweep()
    await store.sweep()
    await refresh(first)
    assert.equal(await store.results.countDocuments({ owner }), 0)
    await toggle(first.local, true)
    await refresh(first)
    assert.equal(await store.results.countDocuments({ owner, 'result.id': id }), 1)
    await backup.save('after-reenable')
    let deletion
    await assert.rejects(synchronize(second.local, async (path, body) => {
      const reply = await send(path, body)
      if (path === '/delete-scan') {
        deletion = body
        throw new Error('lost delete response')
      }
      return reply
    }), /lost delete response/)
    await send('/delete-scan', deletion)
    await backup.restore('after-reenable')
    await refresh(second)
    await refresh(first)
    assert.equal(await store.deletions.countDocuments({ owner, id }), 1)
    assert.equal(await store.results.countDocuments({ owner, 'result.id': id }), 0)
    for (const phone of [first, second]) {
      assert.deepEqual(phone.rows().map(row => row.id), [keep])
      assert.equal((await account(phone.db, owner)).state, 'enabled')
    }
  })
})
