import { useSync, useSyncRefresh } from '@/src/sync/SyncProvider'
import RiskBadge from '@/src/components/scan/RiskBadge'
import { CLASS_BAR_COLOR, CLASS_DISPLAY_ORDER, fmt, IS_MALIGNANT } from '@/src/ml/resultHelpers'
import type { LesionClass } from '@/src/ml/types'
import {
  deleteOwnerScans,
  getReminderByScanId,
  getScanById,
  updateScanNotes,
} from '@/src/storage'
import type { ReminderRecord, ScanRecord } from '@/src/storage/types'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import SavedScanImage from '@/src/components/scan/SavedScanImage'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { COLORS } from '@/src/theme/theme'
import { formatClinicalSummary, formatReportDate } from '@/src/utils/reportFormatter'
import {
  cancelReminder,
  formatReminderLabel,
  nextReminderDisplayDate,
  isFiveSecondTestInterval,
  pauseReminder,
  resumeReminder,
} from '@/src/notifications/notificationService'
import SetReminderModal from '@/src/features/reminders/components/SetReminderModal'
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

function ScanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const db = useSQLiteContext()
  const sync = useSync()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { activeOwnerId: ownerId, session, isGuest, isCurrentOwner } = useSession()

  const [scan, setScan] = useState<ScanRecord | null>(null)
  const [reminder, setReminder] = useState<ReminderRecord | null>(null)
  const [isReminderModalVisible, setIsReminderModalVisible] = useState(false)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingNotes, setSavingNotes] = useState(false)

  const loadScan = useCallback(async (preserveDraft = false) => {
    if (!id) return
    try {
      const [record, rem] = await Promise.all([
        getScanById(db, id, ownerId),
        getReminderByScanId(db, id, ownerId),
      ])
      if (!isCurrentOwner()) return
      setScan(record)
      if (!preserveDraft || !record) setNotes(record?.symptomNotes ?? '')
      if (!record) setIsReminderModalVisible(false)
      setReminder(rem)
    } catch (error) {
      console.warn('[ScanDetail] Failed to load scan:', error)
    } finally {
      setLoading(false)
    }
  }, [db, id, ownerId, isCurrentOwner])

  useEffect(() => {
    void loadScan()
  }, [loadScan])
  useSyncRefresh(() => { void loadScan(true) })

  const probabilities = useMemo(() => {
    if (!scan || !isCurrentOwner()) return null
    try {
      const values = JSON.parse(scan.allProbabilities) as number[]
      return CLASS_DISPLAY_ORDER.map((label, index) => ({
        label,
        value: values[index] ?? 0,
      }))
    } catch {
      return null
    }
  }, [scan, isCurrentOwner])

  const saveNotes = async () => {
    if (!scan || !isCurrentOwner()) return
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
    if (!scan || !isCurrentOwner()) return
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
    if (!reminder || !isCurrentOwner()) return
    try {
      if (reminder.isPaused) {
        await resumeReminder(db, reminder.id, ownerId, { fullName: session?.fullName, isCurrent: isCurrentOwner })
      } else {
        await pauseReminder(db, reminder.id, ownerId, isCurrentOwner)
      }
      const updated = await getReminderByScanId(db, id, ownerId)
      setReminder(updated)
    } catch (err) {
      console.error('[ScanDetail] Failed to toggle reminder pause:', err)
      Alert.alert('Error', 'Unable to update reminder.')
    }
  }

  const handleCancelReminder = () => {
    if (!reminder || !isCurrentOwner()) return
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
              await cancelReminder(db, reminder.id, ownerId, isCurrentOwner)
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
    if (!scan || !isCurrentOwner()) return
    const everywhere = sync && scan.syncState !== 'local-only'
    Alert.alert(everywhere ? 'Delete scan everywhere?' : 'Delete scan?', everywhere
      ? 'Delete the result, photos, notes and reminders from this phone and all other devices when they reconnect.'
      : 'This removes the result and its saved photos from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            if (!isCurrentOwner()) return
            const result = sync && ownerId
              ? await sync.remove(scan.id)
              : await deleteOwnerScans(db, ownerId, scan.id, isCurrentOwner)
            if (!isCurrentOwner()) return
            if (result.pending) Alert.alert('Cleanup pending', 'Remaining photo or reminder cleanup will be retried.')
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
    return <ActivityIndicator className="flex-1 items-center justify-center bg-background" color={COLORS.cyan} />
  }

  if (!scan) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-text-primary text-lg mb-4">Scan not found</Text>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          className="bg-cyan rounded-full px-5 py-2.5"
        >
          <Text className="text-text-primary font-semibold">Go back</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-row items-center justify-between px-5 pb-3.5" style={{ paddingTop: insets.top + 8 }}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text className="text-text-primary font-body-semibold text-lg">Scan Detail</Text>
        <View className="flex-row items-center gap-3">
          <TouchableOpacity onPress={handleShare} accessibilityLabel="Share clinical summary" className="p-1">
            <Ionicons name="share-outline" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={confirmDelete} accessibilityLabel="Delete scan" className="p-1">
            <Ionicons name="trash-outline" size={22} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerClassName="p-5" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <SavedScanImage scan={scan} className="w-full aspect-square rounded-[18px] overflow-hidden bg-surface-alt" />
        <View className="flex-row items-center justify-between my-4.5">
          <View>
            <Text className="text-text-muted text-xs mb-1">{new Date(scan.createdAt).toLocaleString()}</Text>
            <Text className="text-text-primary font-body-semibold text-xl">{scan.topClass}</Text>
          </View>
          <RiskBadge level={scan.riskLevel} />
        </View>

        {/* Action Buttons Row: Evolution Tracking & Clinical Share */}
        <View className="flex-row items-center gap-2.5 mb-4">
          <TouchableOpacity
            className="flex-1 flex-row items-center justify-center gap-1.5 bg-primary-light border border-cyan py-3 rounded-[14px]"
            onPress={() => router.push({ pathname: '/compare-scans', params: { id: scan.id } })}
            activeOpacity={0.85}
          >
            <Ionicons name="git-compare-outline" size={17} color={COLORS.primary} />
            <Text className="text-primary font-body-semibold text-[13px]">Compare</Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="flex-1 flex-row items-center justify-center gap-1.5 bg-surface border border-border py-3 rounded-[14px]"
            onPress={handleShare}
            activeOpacity={0.85}
          >
            <Ionicons name="share-social-outline" size={17} color={COLORS.textPrimary} />
            <Text className="text-text-primary font-body-semibold text-[13px]">Share Report</Text>
          </TouchableOpacity>
        </View>

        {/* Follow-Up Reminder Section */}
        {reminder ? (
          <View className="bg-surface border border-border rounded-2xl p-4 mb-4">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-2">
                <Ionicons name="notifications" size={18} color={COLORS.primary} />
                <Text className="text-text-primary font-body-semibold text-sm">Follow-Up Reminder</Text>
              </View>
              <View
                className={`px-2 py-0.5 rounded-lg ${reminder.isPaused ? 'bg-[#FEF3C7]' : 'bg-[#E8F7EE]'}`}
              >
                <Text
                  className={`font-body-semibold text-[11px] ${
                    reminder.isPaused ? 'text-[#D97706]' : 'text-[#168447]'
                  }`}
                >
                  {reminder.isPaused ? 'Paused' : 'Active'}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2 bg-surface-alt py-2 px-3 rounded-xl mb-3">
              <Ionicons
                name={reminder.isPaused ? 'pause-circle-outline' : 'alarm-outline'}
                size={16}
                color={COLORS.primary}
              />
              <Text className="text-text-secondary font-body text-xs flex-1">
                {formatReminderLabel(reminder)} • Next:{' '}
                <Text className="text-primary font-body-semibold">
                  {reminder.isPaused
                    ? 'Paused'
                    : formatReportDate(nextReminderDisplayDate(reminder).toISOString(), {
                        includeSeconds: isFiveSecondTestInterval(reminder.customIntervalHours),
                      })}
                </Text>
              </Text>
            </View>

            <View className="flex-row gap-2">
              <TouchableOpacity
                className="flex-1 flex-row items-center justify-center gap-1 bg-surface-alt border border-border py-2 rounded-xl"
                onPress={() => setIsReminderModalVisible(true)}
              >
                <Ionicons name="create-outline" size={15} color={COLORS.textSecondary} />
                <Text className="text-text-secondary font-body-semibold text-xs">Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="flex-1 flex-row items-center justify-center gap-1 bg-surface-alt border border-border py-2 rounded-xl"
                onPress={handleTogglePauseReminder}
              >
                <Ionicons
                  name={reminder.isPaused ? 'play-outline' : 'pause-outline'}
                  size={15}
                  color={COLORS.textSecondary}
                />
                <Text className="text-text-secondary font-body-semibold text-xs">
                  {reminder.isPaused ? 'Resume' : 'Pause'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="px-3 py-2 rounded-xl bg-[#FDECEC] items-center justify-center"
                onPress={handleCancelReminder}
                accessibilityLabel="Cancel reminder"
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            className="flex-row items-center justify-center gap-2 bg-[#F0FAFC] border border-[#C3EFF7] rounded-[14px] py-3 mb-4"
            onPress={() => setIsReminderModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="alarm-outline" size={18} color={COLORS.primary} />
            <Text className="text-primary font-body-semibold text-sm">Set Follow-Up Reminder</Text>
          </TouchableOpacity>
        )}

        <View className="bg-surface border border-border rounded-2xl p-4 mb-4">
          <Text className="text-text-muted font-body-semibold text-[11px] tracking-[0.8px] mb-2.5">RESULT</Text>
          <Metric label="Malignant probability" value={fmt(scan.malignantProbability)} />
          <Metric label="Classification" value={IS_MALIGNANT[scan.topClass as LesionClass] ? 'Malignant class' : 'Benign class'} />
          {scan.bodySite ? <Metric label="Body site" value={scan.bodySite} /> : null}
          <Metric label="Model version" value={scan.modelVersion.slice(0, 18)} />
        </View>

        {probabilities && (
          <View className="bg-surface border border-border rounded-2xl p-4 mb-4">
            <Text className="text-text-muted font-body-semibold text-[11px] tracking-[0.8px] mb-2.5">CLASS PROBABILITIES</Text>
            {probabilities.map(({ label, value }) => (
              <View key={label} className="mt-2.5">
                <View className="flex-row justify-between">
                  <Text className="text-[#3D494D] text-[13px]">{label}</Text>
                  <Text className="text-text-secondary text-[13px]">{fmt(value)}</Text>
                </View>
                <View className="h-[7px] bg-[#E3EAEC] rounded-full mt-1.5 overflow-hidden">
                  <View
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(value * 100, 100)}%`, backgroundColor: CLASS_BAR_COLOR[label] }}
                  />
                </View>
              </View>
            ))}
          </View>
        )}

        <View className="bg-surface border border-border rounded-2xl p-4 mb-4">
          <Text className="text-text-muted font-body-semibold text-[11px] tracking-[0.8px] mb-2.5">NOTES</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add symptoms or observations..."
            placeholderTextColor="#8A989D"
            multiline
            textAlignVertical="top"
            className="min-h-[90px] text-text-primary text-sm bg-background rounded-xl border border-[#DCE5E8] p-3"
          />
          <TouchableOpacity
            className="items-center bg-cyan rounded-full mt-3 py-2.5"
            onPress={saveNotes}
            disabled={savingNotes}
          >
            {savingNotes ? <ActivityIndicator color={COLORS.textPrimary} /> : <Text className="text-text-primary font-body-semibold">Save notes</Text>}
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
    <View className="flex-row justify-between py-2">
      <Text className="text-text-secondary text-sm">{label}</Text>
      <Text className="text-text-primary font-body-semibold text-sm">{value}</Text>
    </View>
  )
}


export default ownerScreen(ScanDetailScreen)
