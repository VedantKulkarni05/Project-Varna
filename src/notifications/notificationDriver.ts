/**
 * Notification Driver Layer
 *
 * Provides a clean abstraction boundary around expo-notifications.
 * Allows test suites to inject an in-memory mock driver without requiring
 * native Android/iOS notification modules to run in Node.js test environments.
 */

import type * as Notifications from 'expo-notifications'

export interface NotificationPermissionsStatus {
  status: 'granted' | 'undetermined' | 'denied'
  canAskAgain: boolean
  granted: boolean
}

export interface SchedulableNotificationContent {
  title: string
  body: string
  data?: Record<string, unknown>
  sound?: boolean | string
}

export interface NotificationDateTrigger {
  type: 'date'
  date: Date | number
  channelId?: string
}

export type SchedulableNotificationTrigger =
  | NotificationDateTrigger
  | Notifications.NotificationTriggerInput
  | Date
  | { date: Date | number }
  | Record<string, unknown>
  | null

export interface SchedulableNotificationRequest {
  identifier?: string
  content: SchedulableNotificationContent
  trigger: SchedulableNotificationTrigger
}

export interface NotificationDriver {
  scheduleNotificationAsync: (request: SchedulableNotificationRequest) => Promise<string>
  cancelScheduledNotificationAsync: (identifier: string) => Promise<void>
  dismissNotificationAsync?: (identifier: string) => Promise<void>
  getScheduledIds?: () => Promise<string[]>
  getPermissionsAsync: () => Promise<NotificationPermissionsStatus>
  requestPermissionsAsync: () => Promise<NotificationPermissionsStatus>
}

let customDriver: NotificationDriver | null = null
let defaultDriver: NotificationDriver | null = null
const shortTriggerTimers = new Map<string, ReturnType<typeof setTimeout>>()

const SHORT_TRIGGER_FALLBACK_MAX_MS = 30_000

function getTriggerTargetTimestampMs(trigger: any): number | null {
  if (!trigger || typeof trigger !== 'object') return null
  if (trigger.type === 'date' && trigger.date != null) {
    const ms = trigger.date instanceof Date ? trigger.date.getTime() : Number(trigger.date)
    return Number.isFinite(ms) ? ms : null
  }
  if (trigger.type === 'timeInterval' && typeof trigger.seconds === 'number') {
    return Date.now() + trigger.seconds * 1000
  }
  return null
}

function clearShortTriggerTimer(identifier: string): void {
  const timer = shortTriggerTimers.get(identifier)
  if (timer) {
    clearTimeout(timer)
    shortTriggerTimers.delete(identifier)
  }
}

function getDefaultDriver(): NotificationDriver {
  if (!defaultDriver) {
    try {
      // Lazy load to allow execution in non-native test harnesses
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const NotificationsModule = require('expo-notifications')
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Platform } = require('react-native')
      defaultDriver = {
        scheduleNotificationAsync: async (request) => {
          if (Platform.OS === 'android') {
            await NotificationsModule.setNotificationChannelAsync('varna-followups', {
              name: 'Follow-up reminders',
              importance: NotificationsModule.AndroidImportance.DEFAULT,
              lockscreenVisibility: NotificationsModule.AndroidNotificationVisibility.PRIVATE,
              sound: 'default',
            })
          }

          // Normalize trigger for Expo SDK 54 runtime validation
          let trigger: any = request.trigger
          if (trigger && typeof trigger === 'object') {
            if (trigger instanceof Date) {
              trigger = {
                type: 'date',
                date: trigger,
                ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
              }
            } else if (!('type' in trigger) && 'date' in trigger) {
              trigger = {
                type: 'date',
                date: trigger.date,
                channelId: trigger.channelId ?? (Platform.OS === 'android' ? 'default' : undefined),
              }
            } else if (Platform.OS === 'android' && !trigger.channelId) {
              trigger = {
                ...trigger,
                channelId: 'default',
              }
            }
          }

          const content = {
            ...request.content,
            ...(Platform.OS === 'android' ? { channelId: 'varna-followups' } : {}),
          }

          const identifier: string = await NotificationsModule.scheduleNotificationAsync({
            identifier: request.identifier,
            content,
            trigger,
          })

          // On Android 12–15 without SCHEDULE_EXACT_ALARM granted, AlarmManager uses inexact
          // batching (`setAndAllowWhileIdle`) which can delay short 5-second test alarms by
          // minutes. Arm a non-duplicating safety timer for short triggers <= 30s that only fires
          // immediately if the native alarm is still pending after its target time passes.
          const targetMs = getTriggerTargetTimestampMs(trigger)
          if (Platform.OS === 'android' && identifier && targetMs !== null) {
            const delayMs = targetMs - Date.now()
            if (delayMs > 0 && delayMs <= SHORT_TRIGGER_FALLBACK_MAX_MS) {
              clearShortTriggerTimer(identifier)
              const timer = setTimeout(() => {
                shortTriggerTimers.delete(identifier)
                void (async () => {
                  try {
                    if (typeof NotificationsModule.getAllScheduledNotificationsAsync !== 'function') {
                      return
                    }
                    const pending = await NotificationsModule.getAllScheduledNotificationsAsync()
                    const stillPending =
                      Array.isArray(pending) &&
                      pending.some((item: any) => item?.identifier === identifier)
                    if (!stillPending) return

                    await NotificationsModule.cancelScheduledNotificationAsync(identifier)
                    await NotificationsModule.scheduleNotificationAsync({
                      content,
                      trigger: null,
                    })
                  } catch (fallbackErr) {
                    console.warn('[NotificationDriver] Short-trigger fallback check failed:', fallbackErr)
                  }
                })()
              }, delayMs + 350)
              shortTriggerTimers.set(identifier, timer)
            }
          }

          return identifier
        },
        cancelScheduledNotificationAsync: async (identifier) => {
          clearShortTriggerTimer(identifier)
          return NotificationsModule.cancelScheduledNotificationAsync(identifier)
        },
        dismissNotificationAsync: (id) => NotificationsModule.dismissNotificationAsync(id),
        getScheduledIds: async () => (await NotificationsModule.getAllScheduledNotificationsAsync()).map((item: { identifier: string }) => item.identifier),
        getPermissionsAsync: async () => {
          if (Platform.OS === 'android') {
            try {
              await NotificationsModule.setNotificationChannelAsync('default', {
                name: 'Skin Check Reminders',
                description: 'Follow-up reminders for skin lesion monitoring',
                importance: NotificationsModule.AndroidImportance.HIGH,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#087C94',
                sound: 'default',
              })
            } catch {
              // Ignore channel error
            }
          }
          const res = await NotificationsModule.getPermissionsAsync()
          return {
            status: res.status,
            canAskAgain: res.canAskAgain,
            granted: Boolean(res.granted) && res.status !== 'denied',
          }
        },
        requestPermissionsAsync: async () => {
          if (Platform.OS === 'android') {
            try {
              await NotificationsModule.setNotificationChannelAsync('default', {
                name: 'Skin Check Reminders',
                description: 'Follow-up reminders for skin lesion monitoring',
                importance: NotificationsModule.AndroidImportance.HIGH,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#087C94',
                sound: 'default',
              })
            } catch {
              // Ignore channel error
            }
          }
          const res = await NotificationsModule.requestPermissionsAsync({
            ios: {
              allowAlert: true,
              allowBadge: true,
              allowSound: true,
            },
          })
          return {
            status: res.status,
            canAskAgain: res.canAskAgain,
            granted: Boolean(res.granted) && res.status !== 'denied',
          }
        },
      }
    } catch {
      defaultDriver = {
        scheduleNotificationAsync: async () => { throw new Error('Notifications unavailable') },
        cancelScheduledNotificationAsync: async () => {},
        getPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true, granted: true }),
        requestPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true, granted: true }),
      }
    }
  }
  return defaultDriver
}

export function getNotificationDriver(): NotificationDriver {
  return customDriver ?? getDefaultDriver()
}

export function setNotificationDriver(driver: NotificationDriver | null): void {
  customDriver = driver
}

export function resetNotificationDriver(): void {
  customDriver = null
}
