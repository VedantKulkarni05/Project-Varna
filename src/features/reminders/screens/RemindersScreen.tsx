import { useSyncRefresh } from '@/src/sync/SyncProvider'
import React, { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Stack, useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSQLiteContext } from 'expo-sqlite'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import type { ReminderRecord } from '@/src/storage/types'
import { listReminders } from '@/src/storage'
import {
  cancelReminder,
  ensureNotificationPermissions,
  formatReminderLabel,
  nextReminderDisplayDate,
  isFiveSecondTestInterval,
  pauseReminder,
  resumeReminder,
  scheduleTestNotification,
} from '@/src/notifications/notificationService'
import { formatReportDate } from '@/src/utils/reportFormatter'
import { COLORS } from '@/src/theme/theme'

function RemindersScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId, session, isCurrentOwner } = useSession()

  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sendingTest, setSendingTest] = useState(false)

  const handleSendTestNotification = async () => {
    try {
      setSendingTest(true)
      const hasPermission = await ensureNotificationPermissions()
      if (!hasPermission) {
        Alert.alert(
          'Notifications Permission Needed',
          'Please enable notification permissions in your device settings to receive reminder alerts.',
          [{ text: 'Got it' }],
        )
        return
      }
      if (isCurrentOwner()) await scheduleTestNotification()
      Alert.alert(
        'Test Alert Scheduled',
        'A test reminder will appear in 5 seconds. You can lock or minimize your screen now to see it.',
        [{ text: 'Got it' }],
      )
    } catch (err) {
      console.error('[RemindersScreen] Test notification failed:', err)
      Alert.alert('Error', 'Unable to schedule test notification.')
    } finally {
      setSendingTest(false)
    }
  }

  const loadReminders = useCallback(async () => {
    try {
      const records = await listReminders(db, { ownerId, includePaused: true })
      if (isCurrentOwner()) setReminders(records)
    } catch (err) {
      console.warn('[RemindersScreen] Failed to load reminders:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db, ownerId, isCurrentOwner])

  useSyncRefresh(loadReminders)
  useFocusEffect(
    useCallback(() => {
      void loadReminders()
    }, [loadReminders]),
  )

  const onRefresh = () => {
    setRefreshing(true)
    void loadReminders()
  }

  const handleTogglePause = async (reminder: ReminderRecord) => {
    try {
      if (reminder.isPaused) {
        await resumeReminder(db, reminder.id, ownerId, { fullName: session?.fullName, isCurrent: isCurrentOwner })
      } else {
        await pauseReminder(db, reminder.id, ownerId, isCurrentOwner)
      }
      await loadReminders()
    } catch (err) {
      console.error('[RemindersScreen] Failed to toggle pause:', err)
      Alert.alert('Error', 'Unable to update reminder. Please try again.')
    }
  }

  const handleDelete = (reminder: ReminderRecord) => {
    Alert.alert(
      'Cancel Reminder?',
      'This will remove this scheduled follow-up reminder from your device.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelReminder(db, reminder.id, ownerId, isCurrentOwner)
              await loadReminders()
            } catch (err) {
              console.error('[RemindersScreen] Failed to delete reminder:', err)
              Alert.alert('Error', 'Unable to delete reminder. Please try again.')
            }
          },
        },
      ],
    )
  }

  const activeCount = reminders.filter((r) => !r.isPaused).length

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
          className="w-9 h-9 justify-center"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View className="flex-row items-center gap-2">
          <Ionicons name="notifications" size={20} color={COLORS.primary} />
          <Text className="text-text-primary font-body-semibold text-title-sm">My Reminders</Text>
        </View>

        <View className="bg-primary-light px-2.5 py-1 rounded-card-sm">
          <Text className="text-primary font-body-semibold text-xs">{activeCount} Active</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <Text className="text-text-muted font-body text-sublabel leading-[18px] mb-4">
          Active follow-up reminders scheduled on this device to help you track lesion changes over time.
        </Text>

        <TouchableOpacity
          className="flex-row items-center justify-center gap-2 bg-[#E8F3F6] border border-[#C5DFE6] py-2.5 rounded-card-md mb-4"
          onPress={handleSendTestNotification}
          disabled={sendingTest}
          activeOpacity={0.8}
        >
          {sendingTest ? (
            <ActivityIndicator color={COLORS.primary} size="small" />
          ) : (
            <>
              <Ionicons name="paper-plane-outline" size={16} color={COLORS.primary} />
              <Text className="text-primary font-body-semibold text-sublabel">Send Test Notification (5s)</Text>
            </>
          )}
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} size="large" style={{ marginVertical: 32 }} />
        ) : reminders.length === 0 ? (
          <View className="items-center justify-center py-16 px-8">
            <View className="w-20 h-20 rounded-full bg-primary-light items-center justify-center mb-4">
              <Ionicons name="notifications-off-outline" size={40} color={COLORS.primary} />
            </View>
            <Text className="text-text-primary font-body-semibold text-title-sm mb-1.5 text-center">No Follow-Up Reminders</Text>
            <Text className="text-text-muted font-body text-sublabel text-center leading-[19px] mb-5">
              You have not scheduled any reminders yet. Open any scan from your history to set a custom follow-up reminder.
            </Text>
            <TouchableOpacity
              className="flex-row items-center gap-2 bg-cyan px-5 py-3 rounded-full"
              onPress={() => router.push('/(tabs)/history')}
            >
              <Ionicons name="time" size={18} color={COLORS.darkBackground} />
              <Text className="text-dark-background font-body-semibold text-sm">Go to Scan History</Text>
            </TouchableOpacity>
          </View>
        ) : (
          reminders.map((item) => {
            const isPaused = item.isPaused
            const isTestTimer = isFiveSecondTestInterval(item.customIntervalHours)
            const freqCap = formatReminderLabel(item)
            const siteLabel = item.bodySite ? item.bodySite : 'Unspecified Site'

            return (
              <View key={item.id} className="bg-surface border border-border rounded-card-lg p-4 mb-3.5">
                <View className="flex-row justify-between items-start mb-2">
                  <View className="flex-1 mr-3">
                    <Text className="text-text-primary font-body-semibold text-base">{siteLabel}</Text>
                    {item.lesionClass && (
                      <Text className="text-text-muted font-heading-medium text-xs mt-0.5">{item.lesionClass}</Text>
                    )}
                  </View>

                  <View
                    className={`px-2.5 py-1 rounded-card-sm ${
                      isPaused ? 'bg-risk-uncertain-bg' : 'bg-success-bg'
                    }`}
                  >
                    <Text
                      className={`font-body-semibold text-caption ${
                        isPaused ? 'text-risk-uncertain-accent' : 'text-success'
                      }`}
                    >
                      {isPaused ? 'Paused' : 'Active'}
                    </Text>
                  </View>
                </View>

                {/* Schedule details */}
                <View className="flex-row items-center gap-2 bg-surface-alt py-2 px-3 rounded-card-sm my-2.5">
                  <Ionicons
                    name={isPaused ? 'pause-circle-outline' : 'alarm-outline'}
                    size={16}
                    color={COLORS.primary}
                  />
                  <Text className="text-text-secondary font-body text-xs flex-1">
                    {freqCap} • Next:{' '}
                    <Text className="font-body-semibold text-primary">
                      {isPaused
                        ? 'Paused'
                        : formatReportDate(nextReminderDisplayDate(item).toISOString(), { includeSeconds: isTestTimer })}
                    </Text>
                  </Text>
                </View>

                {item.privacyMode && (
                  <View className="flex-row items-center gap-1.5 mb-3">
                    <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
                    <Text className="text-text-muted font-body text-caption">
                      Privacy mode enabled (site concealed on lockscreen)
                    </Text>
                  </View>
                )}

                {/* Actions */}
                <View className="flex-row gap-2.5 border-t border-border pt-3">
                  <TouchableOpacity
                    className="flex-1 flex-row items-center justify-center gap-1.5 bg-primary-light border border-cyan py-2.5 rounded-card-sm"
                    onPress={() => router.push({ pathname: '/scan/[id]', params: { id: item.scanId } })}
                  >
                    <Ionicons name="eye-outline" size={16} color={COLORS.primary} />
                    <Text className="text-primary font-body-semibold text-sublabel">View Scan</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    className="flex-row items-center justify-center gap-1.5 bg-surface-alt border border-border px-3.5 py-2.5 rounded-card-sm"
                    onPress={() => handleTogglePause(item)}
                  >
                    <Ionicons
                      name={isPaused ? 'play-outline' : 'pause-outline'}
                      size={16}
                      color={COLORS.textSecondary}
                    />
                    <Text className="text-text-secondary font-heading-medium text-sublabel">
                      {isPaused ? 'Resume' : 'Pause'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    className="w-10 h-10 items-center justify-center bg-danger-bg rounded-card-sm"
                    onPress={() => handleDelete(item)}
                    accessibilityLabel="Delete reminder"
                  >
                    <Ionicons name="trash-outline" size={18} color="#C62828" />
                  </TouchableOpacity>
                </View>
              </View>
            )
          })
        )}
      </ScrollView>
    </View>
  )
}

export default ownerScreen(RemindersScreen)
