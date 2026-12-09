import type { SQLiteDatabase } from 'expo-sqlite'
import type {
    CreateScanInput,
    DashboardStats,
    ScanListOptions,
    ScanRecord,
} from '../types.ts'
import { MODEL_VERSION } from '../types.ts'

export async function createScan(
  db: SQLiteDatabase,
  input: CreateScanInput,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO scans (
      id, createdAt, updatedAt, syncState, ownerId, modelVersion,
      imagePath, thumbnailPath, riskLevel, topClass, malignantProbability,
      allProbabilities, bodySite, symptomNotes, lesionId
    ) VALUES (?, ?, ?, 'local-only', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.id,
    input.createdAt,
    input.updatedAt,
    input.ownerId ?? '',
    input.modelVersion ?? MODEL_VERSION,
    input.imagePath,
    input.thumbnailPath,
    input.riskLevel,
    input.topClass,
    input.malignantProbability,
    JSON.stringify(input.allProbabilities),
    input.bodySite ?? null,
    input.symptomNotes ?? null,
    input.lesionId ?? null,
  )
}

export async function getScanById(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<ScanRecord | null> {
  return db.getFirstAsync<ScanRecord>(
    'SELECT * FROM scans WHERE id = ? AND ownerId = ? AND deletedAt IS NULL',
    id,
    ownerId,
  )
}

export async function updateScanNotes(
  db: SQLiteDatabase,
  id: string,
  symptomNotes: string | null,
  ownerId = '',
): Promise<void> {
  await db.runAsync(
    'UPDATE scans SET symptomNotes = ?, updatedAt = ? WHERE id = ? AND ownerId = ? AND deletedAt IS NULL',
    symptomNotes?.trim() || null,
    new Date().toISOString(),
    id,
    ownerId,
  )
}

export async function listScans(
  db: SQLiteDatabase,
  options: ScanListOptions = {},
): Promise<ScanRecord[]> {
  const conditions = ['deletedAt IS NULL', 'ownerId = ?']
  const params: (string | number)[] = [options.ownerId ?? '']

  if (options.riskLevel) {
    conditions.push('riskLevel = ?')
    params.push(options.riskLevel)
  }

  if (options.search?.trim()) {
    conditions.push('(topClass LIKE ? OR createdAt LIKE ?)')
    const search = `%${options.search.trim()}%`
    params.push(search, search)
  }

  return db.getAllAsync<ScanRecord>(
    `SELECT * FROM scans WHERE ${conditions.join(' AND ')} ORDER BY createdAt DESC`,
    params,
  )
}

/**
 * Returns all active (non-deleted) scan IDs across all owners.
 * Intended for internal system jobs like orphan photo cleanup.
 */
export async function listScanIds(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM scans WHERE deletedAt IS NULL',
  )
  return rows.map((r) => r.id)
}

/**
 * Deletes a single scan row and, optionally, its associated photo files.
 *
 * The optional `onDeletePhotos` callback is called *after* the row is removed
 * from the database. Passing it keeps the repository free from file-system
 * dependencies while still allowing the caller (the scan screen or a future
 * service layer) to tear down photos atomically as part of the same logical
 * operation.
 *
 * @param db             Open SQLite database handle.
 * @param id             UUID of the scan to delete.
 * @param ownerId        Owner guard — defaults to guest ('').
 * @param onDeletePhotos Optional async callback invoked with the scan's ID
 *                       after the row is deleted. Use it to remove photo files.
 */
export async function deleteScan(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
  onDeletePhotos?: (scanId: string) => Promise<void>,
): Promise<void> {
  const result = await db.runAsync(
    'DELETE FROM scans WHERE id = ? AND ownerId = ?',
    id,
    ownerId,
  )

  if (result.changes > 0 && onDeletePhotos) {
    await onDeletePhotos(id)
  }
}

/**
 * Deletes all scan rows for an owner and, optionally, all their photo files.
 *
 * The optional `onDeletePhotos` callback receives only this owner's scan IDs
 * after their rows are removed. Photo cleanup must preserve other owners' files.
 *
 * @param db                 Open SQLite database handle.
 * @param ownerId            Owner guard — defaults to guest ('').
 * @param onDeletePhotos    Optional async callback invoked with the deleted IDs.
 */
export async function deleteAllScans(
  db: SQLiteDatabase,
  ownerId = '',
  onDeletePhotos?: (scanIds: readonly string[]) => Promise<void>,
): Promise<void> {
  // Include previously soft-deleted records so their photo folders are also removed.
  const rows = onDeletePhotos
    ? await db.getAllAsync<{ id: string }>('SELECT id FROM scans WHERE ownerId = ?', [ownerId])
    : []
  await db.runAsync('DELETE FROM scans WHERE ownerId = ?', ownerId)

  if (onDeletePhotos) {
    await onDeletePhotos(rows.map(row => row.id))
  }
}

/**
 * Merges / transfers all scans created in guest mode (ownerId = '')
 * to a newly authenticated account (targetOwnerId).
 *
 * @param db             Open SQLite database handle.
 * @param targetOwnerId  Clerk user ID of the authenticated user.
 * @returns Number of guest scans migrated.
 */
export async function mergeGuestScans(
  db: SQLiteDatabase,
  targetOwnerId: string,
  isCurrent: () => boolean = () => true,
): Promise<number> {
  if (!targetOwnerId) return 0

  let transferred = 0
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (!isCurrent()) return
    await tx.runAsync(
      `UPDATE reminders SET ownerId = ?, updatedAt = ?
       WHERE ownerId = '' AND scanId IN (SELECT id FROM scans WHERE ownerId = '' AND deletedAt IS NULL)`,
      targetOwnerId, new Date().toISOString(),
    )
    if (!isCurrent()) throw new Error('The active account changed')
    const result = await tx.runAsync(
      `UPDATE scans SET ownerId = ?, updatedAt = ? WHERE ownerId = '' AND deletedAt IS NULL`,
      targetOwnerId, new Date().toISOString(),
    )
    transferred = result.changes
  })
  return transferred
}

export async function getDashboardStats(
  db: SQLiteDatabase,
  ownerId = '',
  referenceDate = new Date(),
): Promise<DashboardStats> {
  const row = await db.getFirstAsync<{ totalScans: number; lastScanAt: string | null }>(
    `SELECT COUNT(*) AS totalScans, MAX(createdAt) AS lastScanAt
     FROM scans WHERE ownerId = ? AND deletedAt IS NULL`,
    ownerId,
  )
  const dateRows = await db.getAllAsync<{ scanDate: string }>(
    `SELECT DISTINCT substr(createdAt, 1, 10) AS scanDate
     FROM scans WHERE ownerId = ? AND deletedAt IS NULL`,
    [ownerId],
  )

  return {
    totalScans: row?.totalScans ?? 0,
    lastScanAt: row?.lastScanAt ?? null,
    streak: calculateScanStreak(dateRows.map(({ scanDate }) => scanDate), referenceDate),
  }
}

/**
 * Calculates the active daily scan streak ending today or yesterday (grace period).
 *
 * If a scan was recorded today, the streak counts consecutive days backwards from today.
 * If no scan was recorded today yet, but one was recorded yesterday, the streak remains
 * active with a one-day grace period counting consecutive days backwards from yesterday.
 * If the last scan was before yesterday, the streak is 0.
 */
export function calculateScanStreak(
  scanDates: readonly string[],
  referenceDate = new Date(),
): number {
  if (scanDates.length === 0) return 0

  const dates = new Set(scanDates)
  const todayUtc = new Date(Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  ))
  const todayStr = todayUtc.toISOString().slice(0, 10)

  const yesterdayUtc = new Date(todayUtc.getTime() - 86400000)
  const yesterdayStr = yesterdayUtc.toISOString().slice(0, 10)

  let current: Date
  if (dates.has(todayStr)) {
    current = todayUtc
  } else if (dates.has(yesterdayStr)) {
    current = yesterdayUtc
  } else {
    return 0
  }

  let streak = 0
  while (dates.has(current.toISOString().slice(0, 10))) {
    streak += 1
    current = new Date(current.getTime() - 86400000)
  }

  return streak
}
