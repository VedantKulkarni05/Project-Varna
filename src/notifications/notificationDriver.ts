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

export interface SchedulableNotificationRequest {
  content: SchedulableNotificationContent
  trigger: Notifications.NotificationTriggerInput | Date | { date: Date | number } | Record<string, unknown> | null
}

export interface NotificationDriver {
  scheduleNotificationAsync: (request: SchedulableNotificationRequest) => Promise<string>
  cancelScheduledNotificationAsync: (identifier: string) => Promise<void>
  getPermissionsAsync: () => Promise<NotificationPermissionsStatus>
  requestPermissionsAsync: () => Promise<NotificationPermissionsStatus>
}

let customDriver: NotificationDriver | null = null
let defaultDriver: NotificationDriver | null = null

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
            try {
              await NotificationsModule.setNotificationChannelAsync('default', {
                name: 'Skin Check Reminders',
                description: 'Follow-up reminders for skin lesion monitoring',
                importance: NotificationsModule.AndroidImportance.HIGH,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#087C94',
                sound: 'default',
              })
            } catch (e) {
              console.warn('[NotificationDriver] Failed to set notification channel:', e)
            }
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

          return NotificationsModule.scheduleNotificationAsync({
            content: {
              ...request.content,
              ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
            },
            trigger,
          })
        },
        cancelScheduledNotificationAsync: async (identifier) => {
          return NotificationsModule.cancelScheduledNotificationAsync(identifier)
        },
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
            granted: res.granted,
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
            granted: res.granted,
          }
        },
      }
    } catch {
      defaultDriver = {
        scheduleNotificationAsync: async () => 'mock_stub_notif',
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
