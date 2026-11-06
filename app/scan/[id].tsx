import RiskBadge from '@/components/ui/RiskBadge'
import { CLASS_BAR_COLOR, CLASS_DISPLAY_ORDER, fmt, IS_MALIGNANT } from '@/src/ml/resultHelpers'
import type { LesionClass } from '@/src/ml/types'
import {
  deleteScan,
  deleteScanPhotos,
  getReminderByScanId,
  getScanById,
  resolveAbsoluteUri,
  updateScanNotes,
} from '@/src/storage'
import type { ReminderRecord, ScanRecord } from '@/src/storage/types'
import { useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { scanDetailStyles as styles } from '@/styles/scanDetail.styles'
import { COLORS } from '@/styles/theme'
import { formatClinicalSummary, formatReportDate } from '@/src/utils/reportFormatter'
import {
  cancelReminder,
  cancelRemindersByScanId,
  pauseReminder,
  resumeReminder,
} from '@/src/notifications/notificationService'
import SetReminderModal from '@/components/reminders/SetReminderModal'
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Share,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export default function ScanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const db = useSQLiteContext()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { activeOwnerId: ownerId, session, isGuest } = useSession()

  const [scan, setScan] = useState<ScanRecord | null>(null)
  const [reminder, setReminder] = useState<ReminderRecord | null>(null)
  const [isReminderModalVisible, setIsReminderModalVisible] = useState(false)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingNotes, setSavingNotes] = useState(false)

  const loadScan = useCallback(async () => {
    if (!id) return
    try {
      const [record, rem] = await Promise.all([
        getScanById(db, id, ownerId),
        getReminderByScanId(db, id, ownerId),
      ])
      setScan(record)
      setNotes(record?.symptomNotes ?? '')
      setReminder(rem)
    } catch (error) {
      console.warn('[ScanDetail] Failed to load scan:', error)
    } finally {
      setLoading(false)
    }
  }, [db, id, ownerId])

  useEffect(() => {
    void loadScan()
  }, [loadScan])

  const probabilities = useMemo(() => {
    if (!scan) return null
    try {
      const values = JSON.parse(scan.allProbabilities) as number[]
      return CLASS_DISPLAY_ORDER.map((label, index) => ({
        label,
        value: values[index] ?? 0,
      }))
    } catch {
      return null
    }
  }, [scan])

  const saveNotes = async () => {
    if (!scan) return
    try {
      setSavingNotes(true)
      await updateScanNotes(db, scan.id, notes, ownerId)
      await loadScan()
    } catch (error) {
      console.warn('[ScanDetail] Failed to save notes:', error)
      Alert.alert('Unable to save notes', 'Please try again.')
    } finally {
      setSavingNotes(false)
    }
  }

  const handleShare = async () => {
    if (!scan) return
    try {
      const message = formatClinicalSummary(scan, {
        patientName: session?.fullName || (isGuest ? 'Self-Screening (Guest)' : null),
      })
      await Share.share(
        {
          title: `Project Varna Clinical Report — ${scan.topClass}`,
          message,
        },
        {
          dialogTitle: 'Share Clinical Report with Doctor / Friend',
        },
      )
    } catch (error) {
      console.warn('[ScanDetail] Share failed or cancelled:', error)
    }
  }

  const handleTogglePauseReminder = async () => {
    if (!reminder) return
    try {
      if (reminder.isPaused) {
        await resumeReminder(db, reminder.id, ownerId, { fullName: session?.fullName })
      } else {
        await pauseReminder(db, reminder.id, ownerId)
      }
      const updated = await getReminderByScanId(db, id, ownerId)
      setReminder(updated)
    } catch (err) {
      console.error('[ScanDetail] Failed to toggle reminder pause:', err)
      Alert.alert('Error', 'Unable to update reminder.')
    }
  }

  const handleCancelReminder = () => {
    if (!reminder) return
    Alert.alert(
      'Cancel Follow-Up Reminder?',
      'This will remove this scheduled reminder.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelReminder(db, reminder.id, ownerId)
              setReminder(null)
            } catch (err) {
              console.error('[ScanDetail] Failed to cancel reminder:', err)
              Alert.alert('Error', 'Unable to cancel reminder.')
            }
          },
        },
      ],
    )
  }

  const confirmDelete = () => {
    if (!scan) return
    Alert.alert('Delete scan?', 'This removes the result and its saved photos from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelRemindersByScanId(db, scan.id, ownerId).catch((err) => {
              console.warn('[ScanDetail] Failed to cancel reminder before scan delete:', err)
            })
            await deleteScan(db, scan.id, ownerId, deleteScanPhotos)
            if (router.canGoBack()) {
              router.back()
            } else {
              router.replace('/(tabs)/history')
            }
          } catch (error) {
            console.warn('[ScanDetail] Failed to delete scan:', error)
            Alert.alert('Unable to delete scan', 'Please try again.')
          }
        },
      },
    ])
  }

  if (loading) {
    return <ActivityIndicator style={styles.centered} color="#49CBEB" />
  }

  if (!scan) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Scan not found</Text>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Go back</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color="#191C1D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Detail</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleShare} accessibilityLabel="Share clinical summary" style={styles.headerIconButton}>
            <Ionicons name="share-outline" size={22} color="#191C1D" />
          </TouchableOpacity>
          <TouchableOpacity onPress={confirmDelete} accessibilityLabel="Delete scan" style={styles.headerIconButton}>
            <Ionicons name="trash-outline" size={22} color="#C62828" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Image source={{ uri: resolveAbsoluteUri(scan.imagePath) }} style={styles.photo} contentFit="cover" />
        <View style={styles.resultHeader}>
          <View>
            <Text style={styles.date}>{new Date(scan.createdAt).toLocaleString()}</Text>
            <Text style={styles.className}>{scan.topClass}</Text>
          </View>
          <RiskBadge level={scan.riskLevel} />
        </View>

        {/* Action Buttons Row: Evolution Tracking & Clinical Share */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.compareButton}
            onPress={() => router.push({ pathname: '/compare-scans', params: { id: scan.id } } as any)}
            activeOpacity={0.85}
          >
            <Ionicons name="git-compare-outline" size={17} color="#087C94" />
            <Text style={styles.compareButtonText}>Compare</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shareButton}
            onPress={handleShare}
            activeOpacity={0.85}
          >
            <Ionicons name="share-social-outline" size={17} color="#191C1D" />
            <Text style={styles.shareButtonText}>Share Report</Text>
          </TouchableOpacity>
        </View>

        {/* Follow-Up Reminder Section */}
        {reminder ? (
          <View style={styles.reminderCard}>
            <View style={styles.reminderHeaderRow}>
              <View style={styles.reminderTitleRow}>
                <Ionicons name="notifications" size={18} color={COLORS.primary} />
                <Text style={styles.reminderTitle}>Follow-Up Reminder</Text>
              </View>
              <View
                style={[
                  styles.reminderStatusPill,
                  { backgroundColor: reminder.isPaused ? '#FEF3C7' : '#E8F7EE' },
                ]}
              >
                <Text
                  style={[
                    styles.reminderStatusText,
                    { color: reminder.isPaused ? '#D97706' : '#168447' },
                  ]}
                >
                  {reminder.isPaused ? 'Paused' : 'Active'}
                </Text>
              </View>
            </View>

            <View style={styles.reminderDetailsRow}>
              <Ionicons
                name={reminder.isPaused ? 'pause-circle-outline' : 'alarm-outline'}
                size={16}
                color={COLORS.primary}
              />
              <Text style={styles.reminderDetailsText}>
                {reminder.frequency.charAt(0).toUpperCase() + reminder.frequency.slice(1)} • Next:{' '}
                <Text style={styles.reminderDateBold}>
                  {reminder.isPaused ? 'Paused' : formatReportDate(reminder.scheduledAt)}
                </Text>
              </Text>
            </View>

            <View style={styles.reminderActionsRow}>
              <TouchableOpacity
                style={styles.reminderActionBtn}
                onPress={() => setIsReminderModalVisible(true)}
              >
                <Ionicons name="create-outline" size={15} color={COLORS.textSecondary} />
                <Text style={styles.reminderActionBtnText}>Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reminderActionBtn}
                onPress={handleTogglePauseReminder}
              >
                <Ionicons
                  name={reminder.isPaused ? 'play-outline' : 'pause-outline'}
                  size={15}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.reminderActionBtnText}>
                  {reminder.isPaused ? 'Resume' : 'Pause'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reminderCancelBtn}
                onPress={handleCancelReminder}
                accessibilityLabel="Cancel reminder"
              >
                <Ionicons name="trash-outline" size={16} color="#C62828" />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.setReminderBtn}
            onPress={() => setIsReminderModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="alarm-outline" size={18} color={COLORS.primary} />
            <Text style={styles.setReminderBtnText}>Set Follow-Up Reminder</Text>
          </TouchableOpacity>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>RESULT</Text>
          <Metric label="Malignant probability" value={fmt(scan.malignantProbability)} />
          <Metric label="Classification" value={IS_MALIGNANT[scan.topClass as LesionClass] ? 'Malignant class' : 'Benign class'} />
          {scan.bodySite ? <Metric label="Body site" value={scan.bodySite} /> : null}
          <Metric label="Model version" value={scan.modelVersion.slice(0, 18)} />
        </View>

        {probabilities && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>CLASS PROBABILITIES</Text>
            {probabilities.map(({ label, value }) => (
              <View key={label} style={styles.probabilityRow}>
                <View style={styles.probabilityText}>
                  <Text style={styles.probabilityLabel}>{label}</Text>
                  <Text style={styles.probabilityValue}>{fmt(value)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.min(value * 100, 100)}%`, backgroundColor: CLASS_BAR_COLOR[label] }]} />
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>NOTES</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add symptoms or observations..."
            placeholderTextColor="#8A989D"
            multiline
            style={styles.notes}
          />
          <TouchableOpacity style={styles.saveNotes} onPress={saveNotes} disabled={savingNotes}>
            {savingNotes ? <ActivityIndicator color="#191C1D" /> : <Text style={styles.saveNotesText}>Save notes</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {scan && (
        <SetReminderModal
          visible={isReminderModalVisible}
          onClose={() => setIsReminderModalVisible(false)}
          scanId={scan.id}
          bodySite={scan.bodySite}
          lesionClass={scan.topClass}
          existingReminder={reminder}
          onSaved={(newReminder) => setReminder(newReminder)}
        />
      )}
    </View>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  )
}

