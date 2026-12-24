import type { SQLiteDatabase } from 'expo-sqlite'
import { withReminderOperation } from './reminderOperations.ts'
import { withScanFiles } from './photos/scanFileOperations.ts'
import { getNotificationDriver } from '../notifications/notificationDriver.ts'

type CleanupJob = { ownerId: string; kind: 'scan-photos' | 'notification' | 'exports'; target: string }
export type CleanupHandlers = Record<CleanupJob['kind'], (target: string) => Promise<void>>

export async function enqueueCleanup(
  db: SQLiteDatabase, ownerId: string, kind: CleanupJob['kind'], target: string,
): Promise<void> {
  await db.runAsync(
    'INSERT OR IGNORE INTO privacy_cleanup (ownerId, kind, target) VALUES (?, ?, ?)',
    ownerId, kind, target,
  )
}

const nativeHandlers: CleanupHandlers = {
  'scan-photos': async (id) => (await import('./photos/photoStorage.ts')).deleteScanPhotos(id),
  notification: async (id) => {
    const driver = getNotificationDriver()
    await driver.cancelScheduledNotificationAsync(id)
    await driver.dismissNotificationAsync?.(id)
  },
  exports: async (id) => (await import('./dataExportDriver.ts')).clearExportFiles(id),
}

export async function pendingCleanupCount(db: SQLiteDatabase, ownerId: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM privacy_cleanup WHERE ownerId = ?', ownerId,
  )
  return row?.count ?? 0
}

let running: Promise<void> = Promise.resolve()

export function retryPrivacyCleanup(
  db: SQLiteDatabase, ownerId?: string, handlers: CleanupHandlers = nativeHandlers,
): Promise<void> {
  const work = running.then(async () => {
    const jobs = ownerId === undefined
      ? await db.getAllAsync<CleanupJob>('SELECT * FROM privacy_cleanup')
      : await db.getAllAsync<CleanupJob>('SELECT * FROM privacy_cleanup WHERE ownerId = ?', ownerId)
    for (const job of jobs) {
      try {
        await handlers[job.kind](job.target)
        await db.runAsync(
          'DELETE FROM privacy_cleanup WHERE ownerId = ? AND kind = ? AND target = ?',
          job.ownerId, job.kind, job.target,
        )
      } catch {
        // Retain the job for the next retry. Do not log health data or private paths.
      }
    }
  })
  running = work.catch(() => {})
  return work
}

export async function deleteOwnerScans(
  db: SQLiteDatabase, ownerId: string, scanId?: string,
  isCurrent: () => boolean = () => true,
  handlers: CleanupHandlers = nativeHandlers,
): Promise<{ deleted: number; pending: number }> {
  let deleted = 0
  await withReminderOperation(() => withScanFiles(() => db.withExclusiveTransactionAsync(async tx => {
    if (isCurrent()) deleted = await removeScanRows(tx, ownerId, scanId)
  })))
  await retryPrivacyCleanup(db, ownerId, handlers)
  return { deleted, pending: await pendingCleanupCount(db, ownerId) }
}

// Shared by local deletion and sync. The caller owns the transaction and both native locks.
export async function removeScanRows(tx: SQLiteDatabase, ownerId: string, scanId?: string) {
  let deleted = 0
  const filter = scanId === undefined ? 'ownerId = ?' : 'ownerId = ? AND id = ?'
  const params = scanId === undefined ? [ownerId] : [ownerId, scanId]
  const scans = await tx.getAllAsync<{ id: string }>(`SELECT id FROM scans WHERE ${filter}`, ...params)
  for (const { id } of scans) {
    const result = await tx.runAsync('DELETE FROM scans WHERE ownerId = ? AND id = ?', ownerId, id)
    if (result.changes === 0) continue
    deleted += 1
    await enqueueCleanup(tx, ownerId, 'scan-photos', id)
  }

  if (scanId === undefined || deleted > 0) {
    const filter = scanId === undefined ? 'ownerId = ?' : 'ownerId = ? AND scanId = ?'
    const alarms = await tx.getAllAsync<{ notificationId: string | null }>(
      `SELECT notificationId FROM reminders WHERE ${filter}`, ...params,
    )
    for (const alarm of alarms) {
      if (alarm.notificationId) await enqueueCleanup(tx, ownerId, 'notification', alarm.notificationId)
    }
    await tx.runAsync(`DELETE FROM reminders WHERE ${filter}`, ...params)
  }
  if (scanId === undefined) await enqueueCleanup(tx, ownerId, 'exports', ownerId)
  return deleted
}
