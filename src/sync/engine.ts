import { removeScanRows, retryPrivacyCleanup } from '../storage/privacyCleanup.ts'
import { getScanById } from '../storage/repositories/scanRepository.ts'
import { policy, isId, pageSize, type Control, type ResultPage } from './contract.ts'
import { account, check, edit, project, type Account, type Job, type Local } from './local.ts'

export type Request = (path: string, body?: object) => Promise<unknown>

function counter(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

function same(a: Account, b: Account) {
  return a.generation === b.generation && a.wipe === b.wipe && a.state === b.state
}

async function reconcile(local: Local, request: Request) {
  const { db, owner } = local
  let more: boolean
  do {
    check(local)
    const before = await account(db, owner)
    const remote = await request('/control?after=' + before.controlCursor) as Control
    if (!counter(remote.wipe) || !counter(remote.generation) || !counter(remote.cursor) ||
        remote.wipe < before.wipe || remote.generation < before.generation ||
        !['enabled', 'off', 'erasing'].includes(remote.state) ||
        !Array.isArray(remote.deleted) || !remote.deleted.every(isId) ||
        remote.cursor < before.controlCursor || (remote.deleted.length && remote.cursor === before.controlCursor)) {
      throw new Error('Invalid sync status')
    }
    more = remote.deleted.length === pageSize
    let changed = false
    await edit(local, async tx => {
      const previous = await account(tx, owner)
      if (!same(previous, before)) throw new Error('Local state changed')
      const wiped = remote.wipe > previous.wipe
      const generationChanged = remote.generation !== previous.generation
      if (wiped) {
        await removeScanRows(tx, owner)
        await tx.runAsync('DELETE FROM sync_queue WHERE ownerId = ?', owner)
        changed = true
      }
      for (const id of remote.deleted) {
        const row = await getScanById(tx, id, owner)
        if (row?.modelVersion === policy(local.preview).model) {
          await removeScanRows(tx, owner, id)
          changed = true
        }
        await tx.runAsync('DELETE FROM sync_queue WHERE ownerId = ? AND target = ?', owner, id)
      }
      let state: Account['state'] = remote.state
      const seed = await tx.getFirstAsync<Job>("SELECT * FROM sync_queue WHERE ownerId = ? AND action = 'enable'", owner)
      if (generationChanged) {
        const ourSeed = seed && seed.operation === remote.enabledBy
        if (!ourSeed) {
          await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action = 'results'", owner)
          await tx.runAsync("UPDATE scans SET syncState = 'local-only' WHERE ownerId = ?", owner)
        }
        await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action = 'enable'", owner)
        // Cancel a lost enable response only if that exact enable won the race.
        await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action = 'disable' AND target <> ?",
          owner, remote.enabledBy ?? 'none')
        changed = true
      }
      if (!wiped && previous.state === 'wiping') state = 'wiping'
      else if (previous.state === 'disabling' && await tx.getFirstAsync(
        "SELECT 1 FROM sync_queue WHERE ownerId = ? AND action = 'disable'", owner)) {
        state = 'disabling'
      } else if (!generationChanged && previous.state === 'enabling') state = 'enabling'
      await tx.runAsync(`UPDATE sync_accounts SET state = ?, generation = ?, wipe = ?, controlCursor = ?,
        resultCursor = ?, consentAt = ?, consentVersion = ? WHERE ownerId = ?`, state, remote.generation,
        remote.wipe, remote.cursor, generationChanged ? 0 : previous.resultCursor, remote.consentAt,
        remote.consentAt ? policy(local.preview).consentVersion : null, owner)
    })
    if (changed) {
      local.changed()
      await retryPrivacyCleanup(db, owner, local.handlers)
    }
  } while (more)
}

async function send(local: Local, request: Request, job: Job, status: Account) {
  const { owner, db } = local
  const { operation, action, target } = job
  const { generation, wipe } = status
  const body = { operation, generation, wipe }
  if (action === 'results' || action === 'enable') {
    const ids: string[] = action === 'enable' ? JSON.parse(target) : [target]
    const results = []
    for (const id of ids) {
      const row = await getScanById(db, id, owner)
      if (row) results.push(project(row, local.preview))
    }
    check(local)
    if (!same(status, await account(db, owner))) throw new Error('Sync stopped')
    await request('/' + action, action === 'enable' ? { ...body, results, consentVersion: policy(local.preview).consentVersion } : { ...body, results })
  } else {
    await request('/' + action, action === 'delete-scan' ? { ...body, id: target } : body)
  }
  if (action === 'results' || action === 'delete-scan') {
    await edit(local, async tx => {
      const removed = await tx.runAsync('DELETE FROM sync_queue WHERE ownerId = ? AND operation = ?', owner, operation)
      if (removed.changes && action === 'results') {
        await tx.runAsync("UPDATE scans SET syncState = 'synced' WHERE ownerId = ? AND id = ?", owner, target)
      }
    })
  } else {
    // Keep the operation until the authoritative generation is visible, including after a lost reply.
    await reconcile(local, request)
  }
}

async function pull(local: Local, request: Request, status: Account) {
  const { owner } = local
  const { generation, wipe, resultCursor } = status
  const page = await request(`/results?after=${resultCursor}&generation=${generation}&wipe=${wipe}`) as ResultPage
  if (!Array.isArray(page.results) || !page.results.every(policy(local.preview).valid) || !counter(page.cursor) ||
      (page.results.length && page.cursor <= resultCursor)) throw new Error(local.preview ? 'Invalid preview results' : 'Invalid staging results')
  if (!page.results.length) return false
  await edit(local, async tx => {
    if (!same(status, await account(tx, owner))) throw new Error('Sync stopped')
    for (const row of page.results) {
      const deleting = await tx.getFirstAsync(
        "SELECT 1 FROM sync_queue WHERE ownerId = ? AND action = 'delete-scan' AND target = ?", owner, row.id)
      if (deleting) continue
      // Never replace a local row or borrow another owner's photo folder.
      await tx.runAsync(`INSERT INTO scans (id, ownerId, createdAt, updatedAt, syncState, modelVersion,
        riskLevel, topClass, malignantProbability, allProbabilities, imagePath, thumbnailPath)
        VALUES (?, ?, ?, ?, 'synced', ?, ?, ?, ?, ?, '', '')
        ON CONFLICT(id) DO UPDATE SET syncState = 'synced'
        WHERE scans.ownerId = excluded.ownerId AND scans.modelVersion = excluded.modelVersion`,
        row.id, owner, row.createdAt, row.createdAt, row.modelVersion, row.riskLevel,
        row.topClass, row.malignantProbability, JSON.stringify(row.probabilities))
    }
    await tx.runAsync('UPDATE sync_accounts SET resultCursor = ? WHERE ownerId = ?', page.cursor, owner)
  })
  local.changed()
  return page.results.length === pageSize
}

export async function synchronize(local: Local, request: Request) {
  const { db, owner } = local
  check(local)
  await db.runAsync('INSERT OR IGNORE INTO sync_accounts(ownerId) VALUES (?)', owner)
  await reconcile(local, request)
  for (;;) {
    check(local)
    const status = await account(db, owner)
    const job = await db.getFirstAsync<Job>(`SELECT * FROM sync_queue WHERE ownerId = ?
      ORDER BY CASE action WHEN 'wipe' THEN 0 WHEN 'disable' THEN 1 WHEN 'delete-scan' THEN 2
      WHEN 'enable' THEN 3 ELSE 4 END, rowid LIMIT 1`, owner)
    if (!job) break
    if (job.action === 'results' && status.state !== 'enabled') return
    if (!same(status, await account(db, owner))) return
    await send(local, request, job, status)
  }
  for (;;) {
    check(local)
    const status = await account(db, owner)
    if (status.state !== 'enabled' || !await pull(local, request, status)) return
  }
}
