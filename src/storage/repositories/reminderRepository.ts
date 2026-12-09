import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite'
import type {
  CreateReminderInput,
  ReminderRecord,
  UpdateReminderInput,
} from '../types.ts'
import { generateReminderId } from '../../utils/uuid.ts'

interface ReminderRow {
  id: string
  ownerId: string
  scanId: string
  frequency: string
  scheduledAt: string
  customIntervalHours: number | null
  notificationId: string | null
  isPaused: number
  repeats: number
  privacyMode: number
  bodySite: string | null
  lesionClass: string | null
  createdAt: string
  updatedAt: string
}

function rowToRecord(row: ReminderRow): ReminderRecord {
  return {
    id: row.id,
    ownerId: row.ownerId,
    scanId: row.scanId,
    frequency: row.frequency as ReminderRecord['frequency'],
    scheduledAt: row.scheduledAt,
    customIntervalHours: row.customIntervalHours,
    notificationId: row.notificationId,
    isPaused: row.isPaused === 1,
    repeats: row.repeats === 1,
    privacyMode: row.privacyMode === 1,
    bodySite: row.bodySite,
    lesionClass: row.lesionClass,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function createReminder(
  db: SQLiteDatabase,
  input: CreateReminderInput,
): Promise<ReminderRecord> {
  const id = input.id ?? generateReminderId()
  const now = input.createdAt ?? new Date().toISOString()
  const ownerId = input.ownerId ?? ''

  // Replace any existing reminder for the same scan and owner
  await db.runAsync(
    `INSERT OR REPLACE INTO reminders (
      id, ownerId, scanId, frequency, scheduledAt,
      customIntervalHours, notificationId, isPaused, privacyMode,
      bodySite, lesionClass, createdAt, updatedAt, repeats
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    ownerId,
    input.scanId,
    input.frequency,
    input.scheduledAt,
    input.customIntervalHours ?? null,
    input.notificationId ?? null,
    input.isPaused ? 1 : 0,
    input.privacyMode ? 1 : 0,
    input.bodySite ?? null,
    input.lesionClass ?? null,
    now,
    now,
    input.repeats ? 1 : 0,
  )

  const created = await getReminderById(db, id, ownerId)
  if (!created) {
    throw new Error(`Failed to retrieve newly created reminder ${id}`)
  }
  return created
}

export async function getReminderById(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<ReminderRecord | null> {
  const row = await db.getFirstAsync<ReminderRow>(
    'SELECT * FROM reminders WHERE id = ? AND ownerId = ?',
    id,
    ownerId,
  )
  return row ? rowToRecord(row) : null
}

export async function getReminderByScanId(
  db: SQLiteDatabase,
  scanId: string,
  ownerId = '',
): Promise<ReminderRecord | null> {
  const row = await db.getFirstAsync<ReminderRow>(
    'SELECT * FROM reminders WHERE scanId = ? AND ownerId = ? ORDER BY updatedAt DESC',
    scanId,
    ownerId,
  )
  return row ? rowToRecord(row) : null
}

export async function listReminders(
  db: SQLiteDatabase,
  options?: string | { ownerId?: string; includePaused?: boolean },
): Promise<ReminderRecord[]> {
  const ownerId = typeof options === 'string' ? options : (options?.ownerId ?? '')
  const includePaused = typeof options === 'string' ? true : (options?.includePaused ?? true)

  let query = 'SELECT * FROM reminders WHERE ownerId = ?'
  const params: SQLiteBindValue[] = [ownerId]

  if (!includePaused) {
    query += ' AND isPaused = 0'
  }

  query += ' ORDER BY scheduledAt ASC'

  const rows = await db.getAllAsync<ReminderRow>(query, ...params)
  return rows.map(rowToRecord)
}

export async function updateReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId: string,
  updates: UpdateReminderInput,
): Promise<void> {
  const clauses: string[] = []
  const values: SQLiteBindValue[] = []

  if (updates.frequency !== undefined) {
    clauses.push('frequency = ?')
    values.push(updates.frequency)
  }
  if (updates.scheduledAt !== undefined) {
    clauses.push('scheduledAt = ?')
    values.push(updates.scheduledAt)
  }
  if (updates.customIntervalHours !== undefined) {
    clauses.push('customIntervalHours = ?')
    values.push(updates.customIntervalHours)
  }
  if (updates.notificationId !== undefined) {
    clauses.push('notificationId = ?')
    values.push(updates.notificationId)
  }
  if (updates.isPaused !== undefined) {
    clauses.push('isPaused = ?')
    values.push(updates.isPaused ? 1 : 0)
  }
  if (updates.repeats !== undefined) {
    clauses.push('repeats = ?')
    values.push(updates.repeats ? 1 : 0)
  }
  if (updates.privacyMode !== undefined) {
    clauses.push('privacyMode = ?')
    values.push(updates.privacyMode ? 1 : 0)
  }
  if (updates.bodySite !== undefined) {
    clauses.push('bodySite = ?')
    values.push(updates.bodySite)
  }
  if (updates.lesionClass !== undefined) {
    clauses.push('lesionClass = ?')
    values.push(updates.lesionClass)
  }

  if (clauses.length === 0) {
    return
  }

  clauses.push('updatedAt = ?')
  values.push(new Date().toISOString())

  values.push(id, ownerId)

  await db.runAsync(
    `UPDATE reminders SET ${clauses.join(', ')} WHERE id = ? AND ownerId = ?`,
    ...values,
  )
}

export async function togglePauseReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<boolean> {
  const reminder = await getReminderById(db, id, ownerId)
  if (!reminder) {
    throw new Error(`Reminder ${id} not found`)
  }
  const nextPaused = !reminder.isPaused
  await updateReminder(db, id, ownerId, { isPaused: nextPaused })
  return nextPaused
}

export async function deleteReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<void> {
  await db.runAsync(
    'DELETE FROM reminders WHERE id = ? AND ownerId = ?',
    id,
    ownerId,
  )
}

export async function deleteRemindersByScanId(
  db: SQLiteDatabase,
  scanId: string,
  ownerId = '',
): Promise<void> {
  await db.runAsync(
    'DELETE FROM reminders WHERE scanId = ? AND ownerId = ?',
    scanId,
    ownerId,
  )
}

export async function deleteAllRemindersByOwner(
  db: SQLiteDatabase,
  ownerId = '',
): Promise<void> {
  await db.runAsync('DELETE FROM reminders WHERE ownerId = ?', ownerId)
}
