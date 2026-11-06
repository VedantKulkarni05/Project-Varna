import React, { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '@/styles/theme'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'
import type { ReminderFrequency, ReminderRecord } from '@/src/storage/types'
import {
  calculateNextTriggerDate,
  ensureNotificationPermissions,
  scheduleLesionReminder,
} from '@/src/notifications/notificationService'
import { formatReportDate } from '@/src/utils/reportFormatter'
import { useSQLiteContext } from 'expo-sqlite'
import { useSession } from '@/src/context/SessionContext'

export interface SetReminderModalProps {
  visible: boolean
  onClose: () => void
  scanId: string
  bodySite?: string | null
  lesionClass?: string | null
  existingReminder?: ReminderRecord | null
  onSaved: (reminder: ReminderRecord) => void
}

interface FrequencyOption {
  label: string
  value: ReminderFrequency
  hint: string
}

const FREQUENCIES: FrequencyOption[] = [
  { label: 'Hourly', value: 'hourly', hint: 'Every 1 hour' },
  { label: 'Daily', value: 'daily', hint: 'Every 24 hours' },
  { label: 'Weekly', value: 'weekly', hint: 'Every 7 days' },
  { label: 'Monthly', value: 'monthly', hint: 'Every 30 days' },
  { label: 'Custom', value: 'custom', hint: 'Custom interval' },
]

interface CustomOffsetOption {
  label: string
  days: number
}

const CUSTOM_OFFSETS: CustomOffsetOption[] = [
  { label: '+3 Days', days: 3 },
  { label: '+7 Days', days: 7 },
  { label: '+14 Days', days: 14 },
  { label: '+30 Days', days: 30 },
  { label: '+60 Days', days: 60 },
  { label: '+90 Days', days: 90 },
]

/* -------------------------------------------------------------------------- */
/* Sub-Component: Frequency Selector Chips                                    */
/* -------------------------------------------------------------------------- */

interface FrequencySelectorProps {
  selected: ReminderFrequency
  onSelect: (freq: ReminderFrequency) => void
}

function FrequencySelector({ selected, onSelect }: FrequencySelectorProps) {
  return (
    <>
      <Text style={styles.sectionLabel}>REMINDER FREQUENCY</Text>
      <View style={styles.frequencyRow}>
        {FREQUENCIES.map((item) => {
          const isSelected = selected === item.value
          return (
            <TouchableOpacity
              key={item.value}
              style={[styles.freqChip, isSelected && styles.freqChipSelected]}
              onPress={() => onSelect(item.value)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} frequency`}
            >
              <Text style={[styles.freqChipText, isSelected && styles.freqChipTextSelected]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* Sub-Component: Custom Interval Presets & Stepper                           */
/* -------------------------------------------------------------------------- */

interface CustomIntervalPickerProps {
  days: number
  onChangeDays: (days: number) => void
}

function CustomIntervalPicker({ days, onChangeDays }: CustomIntervalPickerProps) {
  return (
    <View style={styles.customSection}>
      <Text style={styles.sectionLabel}>CUSTOM INTERVAL PRESETS</Text>
      <View style={styles.customChipsRow}>
        {CUSTOM_OFFSETS.map((item) => {
          const isSelected = days === item.days
          return (
            <TouchableOpacity
              key={item.days}
              style={[styles.customChip, isSelected && styles.customChipSelected]}
              onPress={() => onChangeDays(item.days)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} preset`}
            >
              <Text style={[styles.customChipText, isSelected && styles.customChipTextSelected]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <View style={styles.stepperContainer}>
        <Text style={styles.stepperLabel}>Fine-tune interval:</Text>
        <View style={styles.stepperControls}>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => onChangeDays(Math.max(1, days - 1))}
            accessibilityLabel="Decrease days"
            accessibilityRole="button"
          >
            <Ionicons name="remove" size={16} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.stepperValue}>
            {days} {days === 1 ? 'day' : 'days'}
          </Text>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => onChangeDays(Math.min(365, days + 1))}
            accessibilityLabel="Increase days"
            accessibilityRole="button"
          >
            <Ionicons name="add" size={16} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Sub-Component: Trigger Preview Card                                        */
/* -------------------------------------------------------------------------- */

interface TriggerPreviewCardProps {
  date: Date
}

function TriggerPreviewCard({ date }: TriggerPreviewCardProps) {
  return (
    <View style={styles.previewCard}>
      <View style={styles.previewIconWrap}>
        <Ionicons name="time" size={18} color={COLORS.primary} />
      </View>
      <View style={styles.previewTextWrap}>
        <Text style={styles.previewLabel}>Next Reminder Scheduled For:</Text>
        <Text style={styles.previewDate}>{formatReportDate(date)}</Text>
      </View>
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Sub-Component: Privacy Mode Row                                            */
/* -------------------------------------------------------------------------- */

interface PrivacyModeRowProps {
  enabled: boolean
  onToggle: (value: boolean) => void
}

function PrivacyModeRow({ enabled, onToggle }: PrivacyModeRowProps) {
  return (
    <View style={styles.privacyRow}>
      <View style={styles.privacyTextWrap}>
        <Text style={styles.privacyTitle}>Privacy Mode</Text>
        <Text style={styles.privacySubtitle}>
          Conceals lesion site and class from lockscreen notifications.
        </Text>
      </View>
      <Switch
        value={enabled}
        onValueChange={onToggle}
        trackColor={{ false: '#D8E2DF', true: COLORS.cyan }}
        thumbColor={enabled ? COLORS.primary : '#FFFFFF'}
        accessibilityLabel="Privacy Mode switch"
      />
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Main Modal Component                                                       */
/* -------------------------------------------------------------------------- */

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

  const [frequency, setFrequency] = useState<ReminderFrequency>('monthly')
  const [customDays, setCustomDays] = useState<number>(14)
  const [privacyMode, setPrivacyMode] = useState<boolean>(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Reset/sync form state whenever modal becomes visible or reminder changes
  useEffect(() => {
    if (visible) {
      setFrequency(existingReminder?.frequency ?? 'monthly')
      setCustomDays(
        existingReminder?.customIntervalHours
          ? Math.max(1, Math.round(existingReminder.customIntervalHours / 24))
          : 14,
      )
      setPrivacyMode(existingReminder?.privacyMode ?? false)
      setErrorMsg(null)
      setSaving(false)
    }
  }, [visible, existingReminder])

  const nextTriggerDate = useMemo(() => {
    return calculateNextTriggerDate(frequency, {
      customIntervalHours: frequency === 'custom' ? customDays * 24 : undefined,
    })
  }, [frequency, customDays])

  const handleSave = async () => {
    try {
      setSaving(true)
      setErrorMsg(null)

      const hasPermission = await ensureNotificationPermissions()
      if (!hasPermission) {
        Alert.alert(
          'Notifications Permission Needed',
          'Notification permissions are currently disabled. You can still save this reminder schedule, but please enable notification permissions in your device settings to receive timely alerts.',
          [{ text: 'Got it' }],
        )
      }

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
      setErrorMsg('Unable to schedule reminder. Please try again.')
    } finally {
      setSaving(false)
    }
  }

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
            {/* Header */}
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

            {/* Frequency Selector */}
            <FrequencySelector selected={frequency} onSelect={setFrequency} />

            {/* Custom Interval Picker */}
            {frequency === 'custom' && (
              <CustomIntervalPicker days={customDays} onChangeDays={setCustomDays} />
            )}

            {/* Live Next Scheduled Trigger Preview */}
            <TriggerPreviewCard date={nextTriggerDate} />

            {/* Privacy Mode Switch */}
            <PrivacyModeRow enabled={privacyMode} onToggle={setPrivacyMode} />

            {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

            {/* Action Buttons */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={existingReminder ? 'Update reminder' : 'Set reminder'}
              >
                {saving ? (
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
