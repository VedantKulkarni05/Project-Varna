import { useSync } from '@/src/sync/SyncProvider'
/**
 * Lesion Evolution Comparison Screen
 *
 * Implements clinical "Evolution" (the 'E' in ABCDE) tracking:
 * Allows patients to compare two scans of a lesion side-by-side to detect
 * changes in size, shape, coloration, or clinical risk over time.
 */

import RiskBadge from '@/src/components/scan/RiskBadge'
import { fmt } from '@/src/ml/resultHelpers'
import { getScanById, listScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { COLORS } from '@/src/theme/theme'
import { formatEvolutionSummary } from '@/src/utils/reportFormatter'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import SavedScanImage from '@/src/components/scan/SavedScanImage'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

function CompareScansScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const db = useSQLiteContext()
  const sync = useSync()
  const revision = sync?.revision
  const { activeOwnerId: ownerId, session, isGuest, isCurrentOwner } = useSession()

  const { id: initialId, compareId: initialCompareId } = useLocalSearchParams<{
    id?: string
    compareId?: string
  }>()

  const [allScans, setAllScans] = useState<ScanRecord[]>([])
  const [baselineScan, setBaselineScan] = useState<ScanRecord | null>(null)
  const [followupScan, setFollowupScan] = useState<ScanRecord | null>(null)
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const scans = await listScans(db, { ownerId })
      if (!isCurrentOwner()) return
      setAllScans(scans)
      setBaselineScan(null)
      setFollowupScan(null)

      if (scans.length >= 2) {
        // Set initial scans based on route params or smart defaults
        let primary: ScanRecord | null = null
        if (initialId) {
          primary = (await getScanById(db, initialId, ownerId)) ?? scans[0]
        } else {
          primary = scans[0]
        }

        let secondary: ScanRecord | null = null
        if (initialCompareId) {
          secondary = (await getScanById(db, initialCompareId, ownerId)) ?? scans[1]
        } else {
          // Find another scan with same body site, or simply the next scan
          const sameSite = scans.find(s => s.id !== primary?.id && s.bodySite && s.bodySite === primary?.bodySite)
          secondary = sameSite ?? scans.find(s => s.id !== primary?.id) ?? scans[1]
        }

        // Sort chronologically: older is baseline, newer is follow-up
        if (isCurrentOwner() && primary && secondary) {
          const d1 = new Date(primary.createdAt).getTime()
          const d2 = new Date(secondary.createdAt).getTime()
          if (d1 <= d2) {
            setBaselineScan(primary)
            setFollowupScan(secondary)
          } else {
            setBaselineScan(secondary)
            setFollowupScan(primary)
          }
        }
      } else if (scans.length === 1) {
        setFollowupScan(scans[0])
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[CompareScans] Failed to load scans for comparison:', err)
      }
    } finally {
      setLoading(false)
    }
  }, [db, initialId, initialCompareId, ownerId, isCurrentOwner])

  useEffect(() => {
    void loadData()
  }, [loadData, revision])

  // Days elapsed between scans
  const daysElapsed = useMemo(() => {
    if (!baselineScan || !followupScan) return null
    const t1 = new Date(baselineScan.createdAt).getTime()
    const t2 = new Date(followupScan.createdAt).getTime()
    return Math.max(0, Math.round(Math.abs(t2 - t1) / (1000 * 60 * 60 * 24)))
  }, [baselineScan, followupScan])

  // Risk progression assessment
  const riskProgression = useMemo(() => {
    if (!baselineScan || !followupScan) return null
    const r1 = baselineScan.riskLevel
    const r2 = followupScan.riskLevel

    if (r1 === r2) {
      return {
        type: 'same',
        title: 'Risk level unchanged',
        description: `Both scans are assessed as ${r2.toUpperCase()} risk.`,
        color: '#087C94',
        bg: '#DDF6FB',
      }
    }

    if (r2 === 'high' && r1 !== 'high') {
      return {
        type: 'escalation',
        title: '⚠️ Risk Escalation Detected',
        description: 'The follow-up scan shows an increase in malignancy probability. Clinical consultation is strongly recommended.',
        color: '#EF4444',
        bg: '#FEE2E2',
      }
    }

    if (r1 === 'high' && r2 !== 'high') {
      return {
        type: 'deescalation',
        title: 'Lower risk assessed',
        description: 'The follow-up scan shows lower probability than the baseline scan.',
        color: '#10B981',
        bg: '#D1FAE5',
      }
    }

    return {
      type: 'uncertain',
      title: 'Risk change noted',
      description: `Baseline was ${r1.toUpperCase()}; follow-up is ${r2.toUpperCase()}.`,
      color: '#F59E0B',
      bg: '#FEF3C7',
    }
  }, [baselineScan, followupScan])

  const handleShareEvolution = async () => {
    if (!baselineScan || !followupScan || !isCurrentOwner()) return
    try {
      const message = formatEvolutionSummary(baselineScan, followupScan, {
        patientName: session?.fullName || (isGuest ? 'Self-Screening (Guest)' : null),
      })
      await Share.share(
        {
          title: `Project Varna Evolution Report — ${baselineScan.topClass}`,
          message,
        },
        {
          dialogTitle: 'Share Evolution Report with Doctor / Friend',
        },
      )
    } catch (error) {
      console.warn('[CompareScans] Share failed or cancelled:', error)
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color={COLORS.cyan} />
      </View>
    )
  }

  if (allScans.length < 2) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="flex-row items-center justify-between px-5 py-3">
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
            accessibilityLabel="Go back"
            className="w-9 h-9 justify-center"
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text className="text-text-primary font-body-semibold text-lg">Compare Scans</Text>
          <View style={{ width: 36 }} />
        </View>

        <View className="flex-1 items-center justify-center px-9">
          <View className="w-[84px] h-[84px] rounded-full bg-primary-light items-center justify-center mb-4.5">
            <Ionicons name="git-compare-outline" size={48} color={COLORS.primary} />
          </View>
          <Text className="text-text-primary font-body-semibold text-xl mb-2 text-center">At Least 2 Scans Needed</Text>
          <Text className="text-text-muted font-body text-sm text-center leading-[21px] mb-6">
            Lesion evolution tracking compares changes in size, border, or risk over time.
            You currently have {allScans.length} saved scan.
          </Text>
          <TouchableOpacity
            className="flex-row items-center gap-2 bg-cyan px-5.5 py-3 rounded-full"
            onPress={() => router.push('/(tabs)/scan')}
          >
            <Ionicons name="scan" size={18} color={COLORS.darkBackground} />
            <Text className="text-dark-background font-body-semibold text-sm">Scan Another Spot</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3">
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          accessibilityLabel="Go back"
          className="w-9 h-9 justify-center"
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text className="text-text-primary font-body-semibold text-lg">Evolution Tracking</Text>
        <View className="flex-row items-center gap-2">
          {baselineScan && followupScan && (
            <TouchableOpacity
              onPress={handleShareEvolution}
              accessibilityLabel="Share evolution summary"
              className="p-1.5 rounded-lg"
            >
              <Ionicons name="share-outline" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          )}
          <View className="bg-surface-alt px-2.5 py-1 rounded-xl">
            <Text className="text-text-secondary text-xs font-body-semibold">{allScans.length} Scans</Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pt-1.5"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <Text className="text-text-muted font-body text-[13px] leading-[18px] mb-3.5">
          Compare changes in shape, border irregularity, and clinical risk scores between visits.
        </Text>

        {/* Days Elapsed Pill */}
        {daysElapsed !== null && (
          <View className="flex-row items-center gap-2 bg-[#F0FAFC] border border-[#C3EFF7] py-2 px-3 rounded-xl mb-4">
            <Ionicons name="time-outline" size={16} color={COLORS.primary} />
            <Text className="text-primary font-body-semibold text-[13px]">
              {daysElapsed === 0 ? 'Scans taken on the same day' : `${daysElapsed} days elapsed between scans`}
            </Text>
          </View>
        )}

        {/* Side-by-Side Visual Cards */}
        <View className="flex-row gap-3 mb-4">
          {/* Baseline Card (Older) */}
          <View className="flex-1 bg-surface rounded-2xl p-2.5 border border-border">
            <View className="mb-2">
              <Text className="text-primary font-body-semibold text-[11px] tracking-[0.8px]">BASELINE</Text>
              <Text className="text-text-muted text-[11px] mt-0.5">
                {baselineScan ? new Date(baselineScan.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
              </Text>
            </View>

            {baselineScan && (
              <>
                <SavedScanImage scan={baselineScan} className="w-full aspect-square rounded-xl overflow-hidden bg-[#E3EAEC] mb-2" />
                <View className="mb-1.5">
                  <RiskBadge level={baselineScan.riskLevel} />
                </View>
                <Text className="text-text-primary font-body-semibold text-[13px] mb-0.5" numberOfLines={1}>{baselineScan.topClass}</Text>
                <Text className="text-text-secondary text-[11px]">
                  Risk: {fmt(baselineScan.malignantProbability)}
                </Text>
                {baselineScan.bodySite && (
                  <View className="bg-[#E3EAEC] px-1.5 py-0.5 rounded-md self-start mt-1">
                    <Text className="text-[#3D494D] text-[10px] font-body-semibold">{baselineScan.bodySite}</Text>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Follow-up Card (Newer) */}
          <View className="flex-1 bg-surface rounded-2xl p-2.5 border border-border">
            <View className="mb-2">
              <Text className="text-primary font-body-semibold text-[11px] tracking-[0.8px]">FOLLOW-UP</Text>
              <Text className="text-text-muted text-[11px] mt-0.5">
                {followupScan ? new Date(followupScan.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
              </Text>
            </View>

            {followupScan && (
              <>
                <SavedScanImage scan={followupScan} className="w-full aspect-square rounded-xl overflow-hidden bg-[#E3EAEC] mb-2" />
                <View className="mb-1.5">
                  <RiskBadge level={followupScan.riskLevel} />
                </View>
                <Text className="text-text-primary font-body-semibold text-[13px] mb-0.5" numberOfLines={1}>{followupScan.topClass}</Text>
                <Text className="text-text-secondary text-[11px]">
                  Risk: {fmt(followupScan.malignantProbability)}
                </Text>
                {followupScan.bodySite && (
                  <View className="bg-[#E3EAEC] px-1.5 py-0.5 rounded-md self-start mt-1">
                    <Text className="text-[#3D494D] text-[10px] font-body-semibold">{followupScan.bodySite}</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* Risk Progression Banner */}
        {riskProgression && (
          <View
            className="rounded-[14px] p-3.5 mb-4"
            style={{ backgroundColor: riskProgression.bg }}
          >
            <Text
              className="font-body-semibold text-sm mb-1"
              style={{ color: riskProgression.color }}
            >
              {riskProgression.title}
            </Text>
            <Text
              className="font-body text-xs leading-[17px]"
              style={{ color: riskProgression.color }}
            >
              {riskProgression.description}
            </Text>
          </View>
        )}

        {/* Change Selection Dropdown / Scroller */}
        <View className="bg-surface rounded-2xl p-3.5 border border-border mb-4">
          <Text className="text-text-muted font-body-semibold text-[11px] tracking-[0.8px] mb-2.5">SELECT COMPARISON SCAN</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {allScans.map((s) => {
              const isBaseline = baselineScan?.id === s.id
              const isFollowup = followupScan?.id === s.id
              const isSelected = isBaseline || isFollowup

              return (
                <TouchableOpacity
                  key={s.id}
                  className={`items-center p-2 rounded-xl w-[90px] border ${
                    isSelected
                      ? 'border-cyan border-2 bg-[#F0FAFC]'
                      : 'bg-background border-border'
                  }`}
                  onPress={() => {
                    if (isBaseline) return
                    // Switch the follow-up or baseline appropriately
                    const d1 = new Date(baselineScan?.createdAt ?? 0).getTime()
                    const dSelected = new Date(s.createdAt).getTime()
                    if (dSelected < d1) {
                      setBaselineScan(s)
                    } else {
                      setFollowupScan(s)
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <SavedScanImage scan={s} size="thumbnail" className="w-[70px] h-[70px] rounded-lg overflow-hidden bg-[#E3EAEC] mb-1.5" />
                  <Text className="text-[#3D494D] text-[11px] font-body-semibold">
                    {new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                  {isBaseline && <Text className="text-primary text-[9px] font-body-semibold mt-0.5">Baseline</Text>}
                  {isFollowup && <Text className="text-risk-low text-[9px] font-body-semibold mt-0.5">Follow-up</Text>}
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {/* Notes Comparison */}
        {(baselineScan?.symptomNotes || followupScan?.symptomNotes) && (
          <View className="bg-surface rounded-2xl p-3.5 border border-border mb-4">
            <Text className="text-text-muted font-body-semibold text-[11px] tracking-[0.8px] mb-2.5">CLINICAL NOTES COMPARISON</Text>
            <View className="gap-2">
              <View className="bg-background p-2.5 rounded-xl border border-border">
                <Text className="text-text-muted text-[11px] font-body-semibold mb-0.5">Baseline Notes:</Text>
                <Text className="text-text-primary text-xs leading-4">
                  {baselineScan?.symptomNotes || 'No notes entered.'}
                </Text>
              </View>
              <View className="bg-background p-2.5 rounded-xl border border-border">
                <Text className="text-text-muted text-[11px] font-body-semibold mb-0.5">Follow-up Notes:</Text>
                <Text className="text-text-primary text-xs leading-4">
                  {followupScan?.symptomNotes || 'No notes entered.'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ABCDE Evolution Guide */}
        <View className="flex-row bg-warning-bg rounded-2xl p-3.5 border border-warning-border mb-[18px] items-center gap-3">
          <View className="w-9 h-9 rounded-full bg-warning items-center justify-center">
            <Text className="text-text-white font-body-semibold text-lg">E</Text>
          </View>
          <View className="flex-1">
            <Text className="text-warning-text font-body-semibold text-[13px] mb-0.5">ABCDE Rule: E for Evolution</Text>
            <Text className="text-[#78350F] text-[11px] leading-4">
              A spot that is evolving or changing in size, shape, color, or elevation is the most significant clinical warning sign for melanoma.
            </Text>
          </View>
        </View>

        {/* Share Evolution Action */}
        {baselineScan && followupScan && (
          <TouchableOpacity
            className="flex-row items-center justify-center gap-2 bg-surface border border-cyan py-3.5 rounded-full mb-3"
            onPress={handleShareEvolution}
            activeOpacity={0.85}
          >
            <Ionicons name="share-social-outline" size={18} color={COLORS.primary} />
            <Text className="text-primary font-body-semibold text-sm">Share Evolution Summary</Text>
          </TouchableOpacity>
        )}

        {/* Dermatologist Action */}
        <TouchableOpacity
          className="flex-row items-center justify-center gap-2 bg-dark-background py-3.5 rounded-full"
          onPress={() => router.push('/find-dermatologist')}
          activeOpacity={0.85}
        >
          <Ionicons name="medical" size={18} color={COLORS.textWhite} />
          <Text className="text-text-white font-body-semibold text-sm">Find a Dermatologist Near You</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  )
}


export default ownerScreen(CompareScansScreen)
