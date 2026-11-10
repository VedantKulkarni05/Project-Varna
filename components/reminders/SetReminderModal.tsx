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
  calculateNextTriggerDate,
  ensureNotificationPermissions,
  scheduleLesionReminder,
  scheduleTestNotification,
} from '@/src/notifications/notificationService'
import { COLORS } from '@/styles/theme'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'

import { FrequencySelector } from './FrequencySelector'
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
  const [frequency, setFrequency] = useState<ReminderFrequency>('monthly')
  const [customDays, setCustomDays] = useState<number>(14)
  const [privacyMode, setPrivacyMode] = useState<boolean>(false)

  // Status State
  const [isSaving, setIsSaving] = useState(false)
  const [isTestingNotif, setIsTestingNotif] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Synchronize form state when modal opens or target reminder changes
  useEffect(() => {
    if (visible) {
      setFrequency(existingReminder?.frequency ?? 'monthly')
      setCustomDays(
        existingReminder?.customIntervalHours
          ? Math.max(1, Math.round(existingReminder.customIntervalHours / 24))
          : 14,
      )
      setPrivacyMode(existingReminder?.privacyMode ?? false)
      setErrorMessage(null)
      setIsSaving(false)
    }
  }, [visible, existingReminder])

  // Computed next scheduled alarm time
  const nextTriggerDate = useMemo(() => {
    return calculateNextTriggerDate(frequency, {
      customIntervalHours: frequency === 'custom' ? customDays * 24 : undefined,
    })
  }, [frequency, customDays])

  // Unified save routine
  const executeSave = useCallback(async () => {
    try {
      setIsSaving(true)
      setErrorMessage(null)

      const reminder = await scheduleLesionReminder(db, {
        ownerId,
        scanId,
        frequency,
        bodySite,
        lesionClass,
        fullName: session?.fullName,
        privacyMode,
        customIntervalHours: frequency === 'custom' ? customDays * 24 : null,
      })

      onSaved(reminder)
      onClose()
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
    bodySite,
    lesionClass,
    session?.fullName,
    privacyMode,
    customDays,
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
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={styles.sheetScroll}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Modal Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="notifications-outline" size={22} color={COLORS.primary} />
                <Text style={styles.title}>
                  {existingReminder ? 'Edit Follow-Up Reminder' : 'Set Follow-Up Reminder'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                accessibilityLabel="Close reminder modal"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.subtitle}>
              Choose how often you would like to be reminded to re-scan and track changes for this spot.
            </Text>

            {/* Frequency Selection */}
            <FrequencySelector selected={frequency} onSelect={setFrequency} />

            {/* Custom Interval Picker */}
            {frequency === 'custom' && (
              <CustomIntervalPicker days={customDays} onChangeDays={setCustomDays} />
            )}

            {/* Live Schedule Preview */}
            <TriggerPreviewCard date={nextTriggerDate} />

            {/* Lockscreen Privacy Toggle */}
            <PrivacyModeRow enabled={privacyMode} onToggle={setPrivacyMode} />

            {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

            {/* Quick Test Notification Button */}
            <TouchableOpacity
              style={styles.testBtn}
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
                  <Text style={styles.testBtnText}>Send Test Notification (5s)</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Action Buttons */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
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
                    <Text style={styles.saveBtnText}>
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
