/**
 * Notification Service
 *
 * Coordinates notification permissions, frequency calculations, copy generation,
 * native system alarm scheduling via NotificationDriver, and SQLite persistence.
 */

import type { SQLiteDatabase } from 'expo-sqlite'
import type { ReminderFrequency, ReminderRecord } from '../storage/types.ts'
import {
  createReminder,
  deleteAllRemindersByOwner,
  deleteReminder as dbDeleteReminder,
  deleteRemindersByScanId,
  getReminderById,
  getReminderByScanId,
  listReminders,
  updateReminder as dbUpdateReminder,
} from '../storage/repositories/reminderRepository.ts'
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

/**
 * Schedules a new or replacement lesion follow-up reminder.
 */
export async function scheduleLesionReminder(
  db: SQLiteDatabase,
  options: ScheduleOptions,
): Promise<ReminderRecord> {
  const driver = getNotificationDriver()
  const ownerId = options.ownerId ?? ''

  // Cancel any existing reminder for this scan first
  const existing = await getReminderByScanId(db, options.scanId, ownerId)
  if (existing?.notificationId) {
    try {
      await driver.cancelScheduledNotificationAsync(existing.notificationId)
    } catch (e) {
      console.warn('[NotificationService] Failed to cancel previous notification:', e)
    }
  }

  const nextTrigger = calculateNextTriggerDate(options.frequency, {
    customDate: options.customDate,
    customIntervalHours: options.customIntervalHours,
    now: options.now,
  })

  const copy = getNotificationMessage({
    fullName: options.fullName,
    bodySite: options.bodySite,
    privacyMode: options.privacyMode,
    seedIndex: options.seedIndex,
  })

  let notificationId: string | null = null
  try {
    // Schedule native alarm
    notificationId = await driver.scheduleNotificationAsync({
      content: {
        title: copy.title,
        body: copy.body,
        data: {
          scanId: options.scanId,
          type: 'lesion_followup',
        },
        sound: true,
      },
      trigger: {
        type: 'date',
        date: nextTrigger,
        channelId: 'default',
      },
    })
  } catch (error) {
    console.warn('[NotificationService] Native scheduling failed (saving record without alarm):', error)
  }

  return createReminder(db, {
    ownerId,
    scanId: options.scanId,
    frequency: options.frequency,
    scheduledAt: nextTrigger.toISOString(),
    customIntervalHours: options.customIntervalHours ?? null,
    notificationId,
    isPaused: false,
    privacyMode: options.privacyMode ?? false,
    bodySite: options.bodySite ?? null,
    lesionClass: options.lesionClass ?? null,
  })
}

/**
 * Cancels a reminder completely (cancels native alarm and deletes SQLite row).
 */
export async function cancelReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<void> {
  const reminder = await getReminderById(db, id, ownerId)
  if (reminder?.notificationId) {
    const driver = getNotificationDriver()
    try {
      await driver.cancelScheduledNotificationAsync(reminder.notificationId)
    } catch (e) {
      console.warn('[NotificationService] Failed to cancel scheduled notification:', e)
    }
  }
  await dbDeleteReminder(db, id, ownerId)
}

/**
 * Pauses an active reminder (cancels native alarm, keeps SQLite record marked paused).
 */
export async function pauseReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
): Promise<void> {
  const reminder = await getReminderById(db, id, ownerId)
  if (!reminder || reminder.isPaused) return

  if (reminder.notificationId) {
    const driver = getNotificationDriver()
    try {
      await driver.cancelScheduledNotificationAsync(reminder.notificationId)
    } catch (e) {
      console.warn('[NotificationService] Failed to cancel notification on pause:', e)
    }
  }

  await dbUpdateReminder(db, id, ownerId, {
    isPaused: true,
    notificationId: null,
  })
}

/**
 * Resumes a paused reminder by recalculating next trigger from current time.
 */
export async function resumeReminder(
  db: SQLiteDatabase,
  id: string,
  ownerId = '',
  userOptions?: { fullName?: string | null },
): Promise<ReminderRecord> {
  const reminder = await getReminderById(db, id, ownerId)
  if (!reminder) {
    throw new Error(`Reminder ${id} not found`)
  }

  const nextTrigger = calculateNextTriggerDate(reminder.frequency, {
    customIntervalHours: reminder.customIntervalHours,
  })

  const copy = getNotificationMessage({
    fullName: userOptions?.fullName,
    bodySite: reminder.bodySite,
    privacyMode: reminder.privacyMode,
  })

  const driver = getNotificationDriver()
  let notificationId: string | null = null
  try {
    notificationId = await driver.scheduleNotificationAsync({
      content: {
        title: copy.title,
        body: copy.body,
        data: {
          scanId: reminder.scanId,
          type: 'lesion_followup',
        },
        sound: true,
      },
      trigger: {
        type: 'date',
        date: nextTrigger,
        channelId: 'default',
      },
    })
  } catch (e) {
    console.warn('[NotificationService] Failed to schedule notification on resume:', e)
  }

  await dbUpdateReminder(db, id, ownerId, {
    isPaused: false,
    scheduledAt: nextTrigger.toISOString(),
    notificationId,
  })

  const updated = await getReminderById(db, id, ownerId)
  if (!updated) {
    throw new Error(`Failed to reload reminder ${id}`)
  }
  return updated
}

/**
 * Cancels any scheduled alarms and deletes SQLite records for a specific scan.
 */
export async function cancelRemindersByScanId(
  db: SQLiteDatabase,
  scanId: string,
  ownerId = '',
): Promise<void> {
  const existing = await getReminderByScanId(db, scanId, ownerId)
  if (existing?.notificationId) {
    const driver = getNotificationDriver()
    try {
      await driver.cancelScheduledNotificationAsync(existing.notificationId)
    } catch (e) {
      console.warn('[NotificationService] Failed to cancel scheduled notification by scanId:', e)
    }
  }
  await deleteRemindersByScanId(db, scanId, ownerId)
}

/**
 * Cancels all scheduled alarms and removes all reminder records for an owner.
 */
export async function cancelAllReminders(
  db: SQLiteDatabase,
  ownerId = '',
): Promise<void> {
  const all = await listReminders(db, { ownerId, includePaused: true })
  const driver = getNotificationDriver()
  for (const rem of all) {
    if (rem.notificationId) {
      try {
        await driver.cancelScheduledNotificationAsync(rem.notificationId)
      } catch (e) {
        console.warn('[NotificationService] Failed to cancel notification in cancelAllReminders:', e)
      }
    }
  }
  await deleteAllRemindersByOwner(db, ownerId)
}

/**
 * Schedules a test notification to fire in `secondsFromNow` seconds (default 5s)
 * for testing and verification purposes.
 */
export async function scheduleTestNotification(
  options?: {
    secondsFromNow?: number
    fullName?: string | null
    scanId?: string
  },
): Promise<string> {
  const driver = getNotificationDriver()
  const seconds = Math.max(1, options?.secondsFromNow ?? 5)
  const triggerDate = new Date(Date.now() + seconds * 1000)

  return driver.scheduleNotificationAsync({
    content: {
      title: 'Time for your skin check',
      body: 'Your test reminder is working! Regular monitoring helps protect your skin.',
      data: {
        scanId: options?.scanId || 'test',
        type: 'lesion_followup',
      },
      sound: true,
    },
    trigger: {
      type: 'date',
      date: triggerDate,
      channelId: 'default',
    },
  })
}
