import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Stack, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSQLiteContext } from 'expo-sqlite'
import { useSession } from '@/src/context/SessionContext'
import type { ReminderRecord } from '@/src/storage/types'
import { listReminders } from '@/src/storage'
import {
  cancelReminder,
  pauseReminder,
  resumeReminder,
} from '@/src/notifications/notificationService'
import { formatReportDate } from '@/src/utils/reportFormatter'
import { remindersStyles as styles } from '@/styles/reminders.styles'
import { COLORS } from '@/styles/theme'

export default function RemindersScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId, session } = useSession()

  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadReminders = useCallback(async () => {
    try {
      const records = await listReminders(db, { ownerId, includePaused: true })
      setReminders(records)
    } catch (err) {
      console.warn('[RemindersScreen] Failed to load reminders:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db, ownerId])

  useEffect(() => {
    void loadReminders()
  }, [loadReminders])

  const onRefresh = () => {
    setRefreshing(true)
    void loadReminders()
  }

  const handleTogglePause = async (reminder: ReminderRecord) => {
    try {
      if (reminder.isPaused) {
        await resumeReminder(db, reminder.id, ownerId, { fullName: session?.fullName })
      } else {
        await pauseReminder(db, reminder.id, ownerId)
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
              await cancelReminder(db, reminder.id, ownerId)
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
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
          style={styles.backButton}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleRow}>
          <Ionicons name="notifications" size={20} color={COLORS.primary} />
          <Text style={styles.headerTitle}>My Reminders</Text>
        </View>

        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{activeCount} Active</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <Text style={styles.subtitle}>
          Active follow-up reminders scheduled on this device to help you track lesion changes over time.
        </Text>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} size="large" style={{ marginVertical: 32 }} />
        ) : reminders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="notifications-off-outline" size={40} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Follow-Up Reminders</Text>
            <Text style={styles.emptySubtitle}>
              You have not scheduled any reminders yet. Open any scan from your history to set a custom follow-up reminder.
            </Text>
            <TouchableOpacity
              style={styles.emptyCta}
              onPress={() => router.push('/(tabs)/history')}
            >
              <Ionicons name="time" size={18} color={COLORS.darkBackground} />
              <Text style={styles.emptyCtaText}>Go to Scan History</Text>
            </TouchableOpacity>
          </View>
        ) : (
          reminders.map((item) => {
            const isPaused = item.isPaused
            const freqCap = item.frequency.charAt(0).toUpperCase() + item.frequency.slice(1)
            const siteLabel = item.bodySite ? item.bodySite : 'Unspecified Site'

            return (
              <View key={item.id} style={styles.reminderCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleCol}>
                    <Text style={styles.cardBodySite}>{siteLabel}</Text>
                    {item.lesionClass && (
                      <Text style={styles.cardClass}>{item.lesionClass}</Text>
                    )}
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      isPaused ? styles.statusPaused : styles.statusActive,
                    ]}
                  >
                    <Text
                      style={
                        isPaused ? styles.statusTextPaused : styles.statusTextActive
                      }
                    >
                      {isPaused ? 'Paused' : 'Active'}
                    </Text>
                  </View>
                </View>

                {/* Schedule details */}
                <View style={styles.scheduleInfoRow}>
                  <Ionicons
                    name={isPaused ? 'pause-circle-outline' : 'alarm-outline'}
                    size={16}
                    color={COLORS.primary}
                  />
                  <Text style={styles.scheduleInfoText}>
                    {freqCap} • Next:{' '}
                    <Text style={styles.scheduleDateBold}>
                      {isPaused ? 'Paused' : formatReportDate(item.scheduledAt)}
                    </Text>
                  </Text>
                </View>

                {item.privacyMode && (
                  <View style={styles.privacyIndicator}>
                    <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
                    <Text style={styles.privacyIndicatorText}>
                      Privacy mode enabled (site concealed on lockscreen)
                    </Text>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.viewScanBtn}
                    onPress={() => router.push({ pathname: '/scan/[id]', params: { id: item.scanId } } as any)}
                  >
                    <Ionicons name="eye-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.viewScanBtnText}>View Scan</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.pauseBtn}
                    onPress={() => handleTogglePause(item)}
                  >
                    <Ionicons
                      name={isPaused ? 'play-outline' : 'pause-outline'}
                      size={16}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.pauseBtnText}>
                      {isPaused ? 'Resume' : 'Pause'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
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

