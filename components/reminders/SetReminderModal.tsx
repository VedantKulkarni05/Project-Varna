import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSQLiteContext } from 'expo-sqlite'
import { useSession } from '@/src/context/SessionContext'
import type { ReminderFrequency, ReminderRecord } from '@/src/storage/types'
import {
  TEST_5S_INTERVAL_HOURS,
  calculateNextTriggerDate,
  ensureNotificationPermissions,
  isFiveSecondTestInterval,
  scheduleLesionReminder,
  scheduleTestNotification,
} from '@/src/notifications/notificationService'
import { COLORS } from '@/styles/theme'

import { FrequencySelector, type FrequencyOptionValue } from './FrequencySelector'
import { CustomIntervalPicker } from './CustomIntervalPicker'
import { TriggerPreviewCard } from './TriggerPreviewCard'
import { PrivacyModeRow } from './PrivacyModeRow'

export interface SetReminderModalProps {
  visible: boolean
  onClose: () => void
  scanId: string
  bodySite?: string | null
  lesionClass?: string | null
  existingReminder?: ReminderRecord | null
  onSaved: (reminder: ReminderRecord) => void
}

export default function SetReminderModal({
  visible,
  onClose,
  scanId,
  bodySite,
  lesionClass,
  existingReminder,
  onSaved,
}: SetReminderModalProps) {
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId, session } = useSession()

  // Form State
  const [frequency, setFrequency] = useState<FrequencyOptionValue>('monthly')
  const [customDays, setCustomDays] = useState<number>(14)
  const [privacyMode, setPrivacyMode] = useState<boolean>(false)
  const [previewBaseMs, setPreviewBaseMs] = useState<number>(() => Date.now())

  // Status State
  const [isSaving, setIsSaving] = useState(false)
  const [isTestingNotif, setIsTestingNotif] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Synchronize form state when modal opens or target reminder changes
  useEffect(() => {
    if (visible) {
      if (
        existingReminder?.frequency === 'custom' &&
        isFiveSecondTestInterval(existingReminder.customIntervalHours)
      ) {
        setFrequency('test_5s')
        setCustomDays(14)
      } else {
        setFrequency(existingReminder?.frequency ?? 'monthly')
        setCustomDays(
          existingReminder?.customIntervalHours
            ? Math.max(1, Math.round(existingReminder.customIntervalHours / 24))
            : 14,
        )
      }
      setPrivacyMode(existingReminder?.privacyMode ?? false)
      setPreviewBaseMs(Date.now())
      setErrorMessage(null)
      setIsSaving(false)
    }
  }, [visible, existingReminder])

  const resolvedFrequency: ReminderFrequency =
    frequency === 'test_5s' ? 'custom' : frequency

  const resolvedCustomIntervalHours: number | null =
    frequency === 'test_5s'
      ? TEST_5S_INTERVAL_HOURS
      : frequency === 'custom'
        ? customDays * 24
        : null

  const handleSelectFrequency = useCallback((next: FrequencyOptionValue) => {
    setFrequency(next)
    setPreviewBaseMs(Date.now())
  }, [])

  // Computed next scheduled alarm time
  const nextTriggerDate = useMemo(() => {
    return calculateNextTriggerDate(resolvedFrequency, {
      customIntervalHours: resolvedCustomIntervalHours,
      now: new Date(previewBaseMs),
    })
  }, [resolvedFrequency, resolvedCustomIntervalHours, previewBaseMs])

  // Unified save routine
  const executeSave = useCallback(async () => {
    try {
      setIsSaving(true)
      setErrorMessage(null)

      const reminder = await scheduleLesionReminder(db, {
        ownerId,
        scanId,
        frequency: resolvedFrequency,
        bodySite,
        lesionClass,
        fullName: session?.fullName,
        privacyMode,
        customIntervalHours: resolvedCustomIntervalHours,
      })

      onSaved(reminder)
      onClose()

      if (frequency === 'test_5s') {
        Alert.alert(
          '5s Test Reminder Set',
          'Your scheduled follow-up reminder notification will fire in 5 seconds. You can minimize or lock your screen now to test background alerts too.',
          [{ text: 'Got it' }],
        )
      }
    } catch (err) {
      console.error('[SetReminderModal] Failed to schedule reminder:', err)
      setErrorMessage('Unable to schedule reminder. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }, [
    db,
    ownerId,
    scanId,
    frequency,
    resolvedFrequency,
    resolvedCustomIntervalHours,
    bodySite,
    lesionClass,
    session?.fullName,
    privacyMode,
    onSaved,
    onClose,
  ])

  // Save handler with notification permission verification
  const handleSave = useCallback(async () => {
    setIsSaving(true)
    setErrorMessage(null)

    const hasPermission = await ensureNotificationPermissions()
    if (!hasPermission) {
      Alert.alert(
        'Notifications Permission Needed',
        'Notification permissions are currently disabled. Would you like to save this reminder schedule without push alerts?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setIsSaving(false),
          },
          {
            text: 'Save Without Alerts',
            onPress: executeSave,
          },
        ],
      )
      return
    }

    await executeSave()
  }, [executeSave])

  // Test trigger handler
  const handleTestNotification = useCallback(async () => {
    try {
      setIsTestingNotif(true)
      const hasPermission = await ensureNotificationPermissions()
      if (!hasPermission) {
        Alert.alert(
          'Notifications Permission Needed',
          'Please enable notification permissions in your device settings to receive reminder alerts.',
          [{ text: 'Got it' }],
        )
        return
      }

      await scheduleTestNotification({
        secondsFromNow: 5,
        fullName: session?.fullName,
        scanId,
      })

      Alert.alert(
        'Test Alert Scheduled',
        'A test notification will trigger in 5 seconds. You can lock or minimize your screen now to see it.',
        [{ text: 'Got it' }],
      )
    } catch (err) {
      console.error('[SetReminderModal] Failed to send test notification:', err)
      Alert.alert('Error', 'Unable to trigger test notification. Please try again.')
    } finally {
      setIsTestingNotif(false)
    }
  }, [session?.fullName, scanId])

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-[rgba(0,0,0,0.5)] justify-end">
        <View className="bg-surface rounded-t-card-2xl max-h-[88%] overflow-hidden">
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 36 }}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Modal Header */}
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-2">
                <Ionicons name="notifications-outline" size={22} color={COLORS.primary} />
                <Text className="text-text-primary font-body-semibold text-title-sm">
                  {existingReminder ? 'Edit Follow-Up Reminder' : 'Set Follow-Up Reminder'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                className="p-1"
                accessibilityLabel="Close reminder modal"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text className="text-text-secondary font-body text-sublabel leading-[18px] mb-4">
              Choose how often you would like to be reminded to re-scan and track changes for this spot.
            </Text>

            {/* Frequency Selection */}
            <FrequencySelector selected={frequency} onSelect={handleSelectFrequency} />

            {/* Custom Interval Picker */}
            {frequency === 'custom' && (
              <CustomIntervalPicker days={customDays} onChangeDays={setCustomDays} />
            )}

            {/* Live Schedule Preview */}
            <TriggerPreviewCard
              date={nextTriggerDate}
              isTestInterval={frequency === 'test_5s'}
            />

            {/* Lockscreen Privacy Toggle */}
            <PrivacyModeRow enabled={privacyMode} onToggle={setPrivacyMode} />

            {errorMessage && <Text className="text-risk-high font-body text-xs mb-3 text-center">{errorMessage}</Text>}

            {/* Quick Test Notification Button */}
            <TouchableOpacity
              className="flex-row items-center justify-center gap-2 py-3 mb-4 rounded-card-md bg-[#E8F3F6] border border-[#C5DFE6]"
              onPress={handleTestNotification}
              disabled={isTestingNotif || isSaving}
              accessibilityRole="button"
              accessibilityLabel="Send test notification in 5 seconds"
              activeOpacity={0.8}
            >
              {isTestingNotif ? (
                <ActivityIndicator color={COLORS.primary} size="small" />
              ) : (
                <>
                  <Ionicons name="paper-plane-outline" size={16} color={COLORS.primary} />
                  <Text className="text-primary font-body-semibold text-sublabel">Send Test Notification (5s)</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Action Buttons */}
            <View className="flex-row gap-3">
              <TouchableOpacity
                className="flex-1 bg-surface-alt border border-border py-3.5 rounded-card items-center justify-center"
                onPress={onClose}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text className="text-text-secondary font-body-semibold text-sm">Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="flex-[2] bg-primary py-3.5 rounded-card flex-row items-center justify-center gap-2"
                onPress={handleSave}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel={existingReminder ? 'Update reminder' : 'Set reminder'}
              >
                {isSaving ? (
                  <ActivityIndicator color={COLORS.textWhite} size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.textWhite} />
                    <Text className="text-text-white font-body-semibold text-sm">
                      {existingReminder ? 'Update Reminder' : 'Set Reminder'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
