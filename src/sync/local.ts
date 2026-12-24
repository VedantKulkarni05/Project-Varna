import type { SQLiteDatabase } from 'expo-sqlite'
import { generateSecureUuid } from '../utils/uuid.ts'
import { withScanFiles } from '../storage/photos/scanFileOperations.ts'
import { withReminderOperation } from '../storage/reminderOperations.ts'
import { createScan } from '../storage/repositories/scanRepository.ts'
import { removeScanRows, retryPrivacyCleanup, pendingCleanupCount, type CleanupHandlers } from '../storage/privacyCleanup.ts'
import type { CreateScanInput, ScanRecord } from '../storage/types.ts'
import { policy, type Control } from './contract.ts'

export interface Account {
  state: Control['state'] | 'enabling' | 'disabling' | 'wiping'
  generation: number
  wipe: number
  controlCursor: number
  resultCursor: number
}
export interface Job {
  operation: string
  action: 'enable' | 'wipe' | 'disable' | 'results' | 'delete-scan'
  target: string
}
export interface Local {
  db: SQLiteDatabase
  owner: string
  current: () => boolean
  changed: () => void
  preview?: boolean
  handlers?: CleanupHandlers
}

export function check(local: Local) {
  if (!local.owner || !local.current()) throw new Error('Account changed')
}

export async function account(db: SQLiteDatabase, owner: string) {
  const row = await db.getFirstAsync<Account>('SELECT * FROM sync_accounts WHERE ownerId = ?', owner)
  if (!row) throw new Error('Missing account')
  return row
}

export async function edit(local: Local, work: (tx: SQLiteDatabase) => Promise<void>) {
  await withReminderOperation(() => withScanFiles(() => local.db.withExclusiveTransactionAsync(async tx => {
    check(local)
    await tx.runAsync('INSERT OR IGNORE INTO sync_accounts(ownerId) VALUES (?)', local.owner)
    await work(tx)
    check(local)
  })))
}

async function enqueue(tx: SQLiteDatabase, owner: string, action: Job['action'], target = '') {
  await tx.runAsync('INSERT OR IGNORE INTO sync_queue VALUES (?, ?, ?, ?)',
    generateSecureUuid(), owner, action, target)
}

export function project(row: ScanRecord, preview = false) {
  const { id, createdAt, modelVersion, riskLevel, topClass, malignantProbability } = row
  const value = { id, createdAt, modelVersion, riskLevel, topClass, malignantProbability,
    probabilities: JSON.parse(row.allProbabilities) as unknown }
  const { valid } = policy(preview)
  if (!valid(value)) throw new Error(preview ? 'Invalid preview result' : 'Invalid staging fixture')
  return value
}

// Called inside the normal photo save lock. Guest transfers never acquire seed eligibility.
export async function insertSyncScan(db: SQLiteDatabase, input: CreateScanInput, current: () => boolean, preview = false) {
  await db.withExclusiveTransactionAsync(async tx => {
    const owner = input.ownerId
    if (!current() || input.modelVersion !== policy(preview).model) throw new Error('Invalid sync save')
    await createScan(tx, input)
    if (!owner) return
    await tx.runAsync('INSERT OR IGNORE INTO sync_accounts(ownerId) VALUES (?)', owner)
    const { state } = await account(tx, owner)
    const queue = state === 'enabled' || state === 'enabling'
    await tx.runAsync('UPDATE scans SET seedEligible = 1, syncState = ? WHERE id = ? AND ownerId = ?',
      queue ? 'pending' : 'local-only', input.id, owner)
    if (queue) await enqueue(tx, owner, 'results', input.id)
    if (!current()) throw new Error('Account changed')
  })
}

export async function toggle(local: Local, enable: boolean) {
  const { owner } = local
  await edit(local, async tx => {
    const { state } = await account(tx, owner)
    if (enable) {
      if (state !== 'off') throw new Error('Refresh account status')
      const rows = await tx.getAllAsync<{ id: string }>(
        `SELECT id FROM scans WHERE ownerId = ? AND modelVersion = ? AND seedEligible = 1
         AND deletedAt IS NULL ORDER BY createdAt DESC, id DESC LIMIT 10`, owner, policy(local.preview).model)
      await enqueue(tx, owner, 'enable', JSON.stringify(rows.map(row => row.id)))
      for (const row of rows) {
        await tx.runAsync("UPDATE scans SET syncState = 'pending' WHERE id = ? AND ownerId = ?", row.id, owner)
      }
    } else {
      if (state !== 'enabled' && state !== 'enabling') throw new Error('Refresh account status')
      const seed = await tx.getFirstAsync<Job>("SELECT * FROM sync_queue WHERE ownerId = ? AND action = 'enable'", owner)
      await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action IN ('results','enable')", owner)
      await enqueue(tx, owner, 'disable', seed?.operation)
    }
    await tx.runAsync('UPDATE sync_accounts SET state = ? WHERE ownerId = ?', enable ? 'enabling' : 'disabling', owner)
  })
}

export async function deleteData(local: Local, id?: string) {
  const { owner, db, handlers } = local
  let deleted = 0
  await edit(local, async tx => {
    if (id !== undefined) {
      const row = await tx.getFirstAsync<ScanRecord>('SELECT * FROM scans WHERE ownerId = ? AND id = ?', owner, id)
      if (!row) return
      if (row.syncState !== 'local-only' && row.modelVersion === policy(local.preview).model) {
        await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action = 'results' AND target = ?", owner, id)
        await enqueue(tx, owner, 'delete-scan', id)
      }
    } else {
      await tx.runAsync("DELETE FROM sync_queue WHERE ownerId = ? AND action <> 'wipe'", owner)
      await tx.runAsync("UPDATE sync_accounts SET state = 'wiping' WHERE ownerId = ?", owner)
      await enqueue(tx, owner, 'wipe')
    }
    deleted = await removeScanRows(tx, owner, id)
  })
  local.changed()
  await retryPrivacyCleanup(db, owner, handlers)
  return { deleted, pending: await pendingCleanupCount(db, owner) }
}
