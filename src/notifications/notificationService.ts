/**
 * Notification Service
 *
 * Coordinates notification permissions, frequency calculations, copy generation,
 * native system alarm scheduling via NotificationDriver, and SQLite persistence.
 */

import type { SQLiteDatabase } from 'expo-sqlite'
import type { ReminderFrequency, ReminderRecord } from '../storage/types.ts'
import {
  createReminder, deleteReminder as dbDeleteReminder, getReminderById,
  getReminderByScanId, updateReminder as dbUpdateReminder,
} from '../storage/repositories/reminderRepository.ts'
import { getScanById } from '../storage/repositories/scanRepository.ts'
import { enqueueCleanup, retryPrivacyCleanup } from '../storage/privacyCleanup.ts'
import { withReminderOperation } from '../storage/reminderOperations.ts'
import { generateReminderId } from '../utils/uuid.ts'
import { getNotificationDriver } from './notificationDriver.ts'
import { getNotificationMessage } from './notificationMessages.ts'

export const TEST_5S_INTERVAL_SECONDS = 5
export const TEST_5S_INTERVAL_HOURS = TEST_5S_INTERVAL_SECONDS / 3600

/**
 * Returns true if `customIntervalHours` represents the 5-second test timer (~0.00139 hours).
 */
export function isFiveSecondTestInterval(customIntervalHours?: number | null): boolean {
  if (
    typeof customIntervalHours !== 'number' ||
    !Number.isFinite(customIntervalHours) ||
    customIntervalHours <= 0
  ) {
    return false
  }
  return Math.abs(customIntervalHours * 3600 - TEST_5S_INTERVAL_SECONDS) <= 1
}

/**
 * Formats a stored reminder frequency cleanly for display across cards and modals.
 */
export function formatReminderFrequencyLabel(
  frequency: ReminderFrequency,
  customIntervalHours?: number | null,
): string {
  if (frequency === 'custom') {
    if (isFiveSecondTestInterval(customIntervalHours)) {
      return '5s Test'
    }
    if (
      typeof customIntervalHours === 'number' &&
      Number.isFinite(customIntervalHours) &&
      customIntervalHours >= 24
    ) {
      const days = Math.round(customIntervalHours / 24)
      return `Every ${days} ${days === 1 ? 'day' : 'days'}`
    }
    return 'Custom'
  }
  if (frequency === 'monthly') return 'Every 30 days'
  return frequency.charAt(0).toUpperCase() + frequency.slice(1)
}

export interface ScheduleOptions {
  ownerId?: string
  scanId: string
  frequency: ReminderFrequency
  bodySite?: string | null
  lesionClass?: string | null
  fullName?: string | null
  privacyMode?: boolean
  customDate?: Date | null
  customIntervalHours?: number | null
  now?: Date
  seedIndex?: number
  isCurrent?: () => boolean
}

/**
 * Calculates the exact next trigger date given a frequency and options.
 */
export function calculateNextTriggerDate(
  frequency: ReminderFrequency,
  options?: {
    customDate?: Date | null
    customIntervalHours?: number | null
    now?: Date
  },
): Date {
  const base = options?.now ?? new Date()

  if (frequency === 'custom') {
    if (options?.customDate && !isNaN(options.customDate.getTime())) {
      return options.customDate
    }
    if (options?.customIntervalHours && options.customIntervalHours > 0) {
      return new Date(base.getTime() + options.customIntervalHours * 3600 * 1000)
    }
    // Default custom offset: 14 days
    return new Date(base.getTime() + 14 * 24 * 3600 * 1000)
  }

  switch (frequency) {
    case 'hourly':
      return new Date(base.getTime() + 3600 * 1000)
    case 'daily':
      return new Date(base.getTime() + 24 * 3600 * 1000)
    case 'weekly':
      return new Date(base.getTime() + 7 * 24 * 3600 * 1000)
    case 'monthly':
      return new Date(base.getTime() + 30 * 24 * 3600 * 1000)
    default:
      return new Date(base.getTime() + 30 * 24 * 3600 * 1000)
  }
}

/**
 * Ensures notification permissions are granted; requests them if undetermined.
 */
export async function ensureNotificationPermissions(): Promise<boolean> {
  const driver = getNotificationDriver()
  try {
    const current = await driver.getPermissionsAsync()
    if (current.granted) return true
    if (current.canAskAgain) {
      const requested = await driver.requestPermissionsAsync()
      return requested.granted
    }
    return false
  } catch (error) {
    console.warn('[NotificationService] Permission check failed:', error)
    return false
  }
}

const FOLLOWUP_CHANNEL = 'varna-followups'
const NOTIFICATION_PREFIX = 'varna-followup-'

function requireCurrent(isCurrent?: () => boolean) {
  if (isCurrent && !isCurrent()) throw new Error('The active account changed')
}

async function stopAlarm(notificationId: string) {
  const driver = getNotificationDriver()
  await driver.cancelScheduledNotificationAsync(notificationId)
  await driver.dismissNotificationAsync?.(notificationId)
}

async function activateAlarm(
  db: SQLiteDatabase,
  reminder: ReminderRecord,
  firstTrigger: Date,
  fullName?: string | null,
  seedIndex?: number,
  isCurrent?: () => boolean,
): Promise<ReminderRecord> {
  const { id, ownerId, scanId, repeats, frequency, customIntervalHours, bodySite, privacyMode } = reminder
  const identifier = NOTIFICATION_PREFIX + id
  requireCurrent(isCurrent)
  if (!(await ensureNotificationPermissions())) throw new Error('Notification permission is required')
  requireCurrent(isCurrent)
  await retryPrivacyCleanup(db, ownerId)
  const pending = await db.getFirstAsync<{ target: string }>(
    "SELECT target FROM privacy_cleanup WHERE ownerId = ? AND kind = 'notification' AND target = ?",
    ownerId, identifier,
  )
  if (pending) throw new Error('Wait for the old alarm to be removed before retrying')
  requireCurrent(isCurrent)
  const trigger = repeats ? {
    type: 'timeInterval',
    seconds: Math.round((calculateNextTriggerDate(frequency, { customIntervalHours, now: new Date(0) }).getTime()) / 1000),
    repeats: true,
    channelId: FOLLOWUP_CHANNEL,
  } : { type: 'date', date: firstTrigger, channelId: FOLLOWUP_CHANNEL }
  try {
    const notificationId = await getNotificationDriver().scheduleNotificationAsync({
      identifier,
      trigger,
      content: {
        ...getNotificationMessage({ fullName, bodySite, privacyMode, seedIndex }),
        data: { scanId, type: 'lesion_followup' },
        sound: true,
      },
    })
    requireCurrent(isCurrent)
    await dbUpdateReminder(db, id, ownerId, { notificationId, isPaused: false, scheduledAt: firstTrigger.toISOString() })
  } catch (error) {
    await enqueueCleanup(db, ownerId, 'notification', identifier)
    await retryPrivacyCleanup(db, ownerId)
    throw error
  }
  const record = await getReminderById(db, id, ownerId)
  if (!record) throw new Error('Reminder is unavailable')
  return record
}

export function scheduleLesionReminder(db: SQLiteDatabase, options: ScheduleOptions): Promise<ReminderRecord> {
  return withReminderOperation(async () => {
    const ownerId = options.ownerId ?? ''
    requireCurrent(options.isCurrent)
    if (!(await getScanById(db, options.scanId, ownerId))) throw new Error('Scan is unavailable')
    if (isFiveSecondTestInterval(options.customIntervalHours)) throw new Error('Use Send Test Notification for a test alarm')
    if (!(await ensureNotificationPermissions())) throw new Error('Notification permission is required')
    requireCurrent(options.isCurrent)
    const existing = await getReminderByScanId(db, options.scanId, ownerId)
    if (existing?.notificationId) await stopAlarm(existing.notificationId)
    const next = calculateNextTriggerDate(options.frequency, {
      now: options.now, customDate: options.customDate, customIntervalHours: options.customIntervalHours,
    })
    const reminder = await createReminder(db, {
      id: existing?.id ?? generateReminderId(),
      createdAt: existing?.createdAt,
      ownerId,
      scanId: options.scanId,
      frequency: options.frequency,
      scheduledAt: next.toISOString(),
      customIntervalHours: options.customIntervalHours ?? null,
      notificationId: null,
      isPaused: true,
      repeats: !options.customDate,
      privacyMode: options.privacyMode ?? true,
      bodySite: options.bodySite,
      lesionClass: options.lesionClass,
    })
    return activateAlarm(db, reminder, next, options.fullName, options.seedIndex, options.isCurrent)
  })
}

export function cancelReminder(db: SQLiteDatabase, id: string, ownerId = '', isCurrent?: () => boolean): Promise<void> {
  return withReminderOperation(async () => {
    requireCurrent(isCurrent)
    const record = await getReminderById(db, id, ownerId)
    if (!record) return
    if (record.notificationId) await stopAlarm(record.notificationId)
    await dbDeleteReminder(db, id, ownerId)
  })
}

export function pauseReminder(db: SQLiteDatabase, id: string, ownerId = '', isCurrent?: () => boolean): Promise<void> {
  return withReminderOperation(async () => {
    requireCurrent(isCurrent)
    const record = await getReminderById(db, id, ownerId)
    if (!record || record.isPaused) return
    if (record.notificationId) await stopAlarm(record.notificationId)
    await dbUpdateReminder(db, id, ownerId, { isPaused: true, notificationId: null })
  })
}

export function resumeReminder(
  db: SQLiteDatabase, id: string, ownerId = '',
  options?: { fullName?: string | null; isCurrent?: () => boolean },
): Promise<ReminderRecord> {
  return withReminderOperation(async () => {
    requireCurrent(options?.isCurrent)
    const record = await getReminderById(db, id, ownerId)
    if (!record || !(await getScanById(db, record.scanId, ownerId))) throw new Error('Scan is unavailable')
    if (isFiveSecondTestInterval(record.customIntervalHours)) throw new Error('Use Send Test Notification for a test alarm')
    if (!record.isPaused && record.notificationId) return record
    const next = calculateNextTriggerDate(record.frequency, { customIntervalHours: record.customIntervalHours })
    return activateAlarm(db, record, next, options?.fullName, undefined, options?.isCurrent)
  })
}

export function reconcileFollowupAlarms(db: SQLiteDatabase): Promise<void> {
  return withReminderOperation(async () => {
    const ids = await getNotificationDriver().getScheduledIds?.()
    if (!ids) return
    const rows = await db.getAllAsync<{ notificationId: string }>(
      'SELECT notificationId FROM reminders WHERE isPaused = 0 AND notificationId IS NOT NULL',
    )
    const tracked = new Set(rows.map((row) => row.notificationId))
    const scheduled = new Set(ids)
    for (const id of ids) {
      if (id.startsWith(NOTIFICATION_PREFIX) && !tracked.has(id)) await stopAlarm(id)
    }
    for (const id of tracked) {
      if (!scheduled.has(id)) {
        await db.runAsync('UPDATE reminders SET isPaused = 1, notificationId = NULL WHERE notificationId = ?', id)
      }
    }
  })
}

export function formatReminderLabel(reminder: ReminderRecord): string {
  return reminder.repeats
    ? formatReminderFrequencyLabel(reminder.frequency, reminder.customIntervalHours)
    : 'One-time reminder'
}

export function nextReminderDisplayDate(reminder: ReminderRecord, now = Date.now()): Date {
  const first = new Date(reminder.scheduledAt)
  if (!reminder.repeats || first.getTime() >= now) return first
  const step = calculateNextTriggerDate(reminder.frequency, {
    customIntervalHours: reminder.customIntervalHours, now: new Date(0),
  }).getTime()
  return new Date(first.getTime() + Math.ceil((now - first.getTime()) / step) * step)
}

/** A presentation alert has no health details, scan target or persisted reminder. */
export function scheduleTestNotification(options?: { secondsFromNow?: number }): Promise<string> {
  return getNotificationDriver().scheduleNotificationAsync({
    content: {
      title: 'Project Varna test notification',
      body: 'Your test notification is working.',
      data: { type: 'test_notification' },
      sound: true,
    },
    trigger: {
      type: 'date',
      date: new Date(Date.now() + Math.max(1, options?.secondsFromNow ?? 5) * 1000),
      channelId: FOLLOWUP_CHANNEL,
    },
  })
}
