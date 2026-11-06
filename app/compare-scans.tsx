/**
 * Lesion Evolution Comparison Screen
 *
 * Implements clinical "Evolution" (the 'E' in ABCDE) tracking:
 * Allows patients to compare two scans of a lesion side-by-side to detect
 * changes in size, shape, coloration, or clinical risk over time.
 */

import RiskBadge from '@/components/ui/RiskBadge'
import { fmt } from '@/src/ml/resultHelpers'
import { getScanById, listScans, resolveAbsoluteUri } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { compareScansStyles as styles } from '@/styles/compareScans.styles'
import { formatEvolutionSummary } from '@/src/utils/reportFormatter'
import { useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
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

export default function CompareScansScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId, session, isGuest } = useSession()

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
      setAllScans(scans)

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
        if (primary && secondary) {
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
  }, [db, initialId, initialCompareId, ownerId])

  useEffect(() => {
    void loadData()
  }, [loadData])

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
    if (!baselineScan || !followupScan) return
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
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#49CBEB" />
      </View>
    )
  }

  if (allScans.length < 2) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
            accessibilityLabel="Go back"
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color="#191C1D" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Compare Scans</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="git-compare-outline" size={48} color="#087C94" />
          </View>
          <Text style={styles.emptyTitle}>At Least 2 Scans Needed</Text>
          <Text style={styles.emptyText}>
            Lesion evolution tracking compares changes in size, border, or risk over time.
            You currently have {allScans.length} saved scan.
          </Text>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/(tabs)/scan')}
          >
            <Ionicons name="scan" size={18} color="#10161A" />
            <Text style={styles.ctaButtonText}>Scan Another Spot</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/history'))}
          accessibilityLabel="Go back"
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#191C1D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Evolution Tracking</Text>
        <View style={styles.headerActions}>
          {baselineScan && followupScan && (
            <TouchableOpacity
              onPress={handleShareEvolution}
              accessibilityLabel="Share evolution summary"
              style={styles.headerShareButton}
            >
              <Ionicons name="share-outline" size={22} color="#191C1D" />
            </TouchableOpacity>
          )}
          <View style={styles.scanCountBadge}>
            <Text style={styles.scanCountText}>{allScans.length} Scans</Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
      >
        <Text style={styles.subtitle}>
          Compare changes in shape, border irregularity, and clinical risk scores between visits.
        </Text>

        {/* Days Elapsed Pill */}
        {daysElapsed !== null && (
          <View style={styles.timelineBanner}>
            <Ionicons name="time-outline" size={16} color="#087C94" />
            <Text style={styles.timelineText}>
              {daysElapsed === 0 ? 'Scans taken on the same day' : `${daysElapsed} days elapsed between scans`}
            </Text>
          </View>
        )}

        {/* Side-by-Side Visual Cards */}
        <View style={styles.comparisonGrid}>
          {/* Baseline Card (Older) */}
          <View style={styles.scanColumn}>
            <View style={styles.columnHeader}>
              <Text style={styles.columnLabel}>BASELINE</Text>
              <Text style={styles.columnDate}>
                {baselineScan ? new Date(baselineScan.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
              </Text>
            </View>

            {baselineScan && (
              <>
                <Image
                  source={{ uri: resolveAbsoluteUri(baselineScan.imagePath) }}
                  style={styles.scanPhoto}
                  contentFit="cover"
                />
                <View style={styles.metaRow}>
                  <RiskBadge level={baselineScan.riskLevel} />
                </View>
                <Text style={styles.scanClass} numberOfLines={1}>{baselineScan.topClass}</Text>
                <Text style={styles.scanProb}>
                  Risk: {fmt(baselineScan.malignantProbability)}
                </Text>
                {baselineScan.bodySite && (
                  <View style={styles.sitePill}>
                    <Text style={styles.sitePillText}>{baselineScan.bodySite}</Text>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Follow-up Card (Newer) */}
          <View style={styles.scanColumn}>
            <View style={styles.columnHeader}>
              <Text style={styles.columnLabel}>FOLLOW-UP</Text>
              <Text style={styles.columnDate}>
                {followupScan ? new Date(followupScan.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
              </Text>
            </View>

            {followupScan && (
              <>
                <Image
                  source={{ uri: resolveAbsoluteUri(followupScan.imagePath) }}
                  style={styles.scanPhoto}
                  contentFit="cover"
                />
                <View style={styles.metaRow}>
                  <RiskBadge level={followupScan.riskLevel} />
                </View>
                <Text style={styles.scanClass} numberOfLines={1}>{followupScan.topClass}</Text>
                <Text style={styles.scanProb}>
                  Risk: {fmt(followupScan.malignantProbability)}
                </Text>
                {followupScan.bodySite && (
                  <View style={styles.sitePill}>
                    <Text style={styles.sitePillText}>{followupScan.bodySite}</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* Risk Progression Banner */}
        {riskProgression && (
          <View style={[styles.riskBanner, { backgroundColor: riskProgression.bg }]}>
            <Text style={[styles.riskBannerTitle, { color: riskProgression.color }]}>
              {riskProgression.title}
            </Text>
            <Text style={[styles.riskBannerDesc, { color: riskProgression.color }]}>
              {riskProgression.description}
            </Text>
          </View>
        )}

        {/* Change Selection Dropdown / Scroller */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>SELECT COMPARISON SCAN</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scanPicker}>
            {allScans.map((s) => {
              const isBaseline = baselineScan?.id === s.id
              const isFollowup = followupScan?.id === s.id
              const isSelected = isBaseline || isFollowup

              return (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.pickerItem, isSelected && styles.pickerItemSelected]}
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
                  <Image source={{ uri: resolveAbsoluteUri(s.imagePath) }} style={styles.pickerThumb} />
                  <Text style={styles.pickerDate}>
                    {new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                  {isBaseline && <Text style={styles.tagBaseline}>Baseline</Text>}
                  {isFollowup && <Text style={styles.tagFollowup}>Follow-up</Text>}
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {/* Notes Comparison */}
        {(baselineScan?.symptomNotes || followupScan?.symptomNotes) && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>CLINICAL NOTES COMPARISON</Text>
            <View style={styles.notesGrid}>
              <View style={styles.noteBox}>
                <Text style={styles.noteHeader}>Baseline Notes:</Text>
                <Text style={styles.noteContent}>
                  {baselineScan?.symptomNotes || 'No notes entered.'}
                </Text>
              </View>
              <View style={styles.noteBox}>
                <Text style={styles.noteHeader}>Follow-up Notes:</Text>
                <Text style={styles.noteContent}>
                  {followupScan?.symptomNotes || 'No notes entered.'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ABCDE Evolution Guide */}
        <View style={styles.abcdeCard}>
          <View style={styles.abcdeBadge}>
            <Text style={styles.abcdeLetter}>E</Text>
          </View>
          <View style={styles.abcdeContent}>
            <Text style={styles.abcdeTitle}>ABCDE Rule: E for Evolution</Text>
            <Text style={styles.abcdeText}>
              A spot that is evolving or changing in size, shape, color, or elevation is the most significant clinical warning sign for melanoma.
            </Text>
          </View>
        </View>

        {/* Share Evolution Action */}
        {baselineScan && followupScan && (
          <TouchableOpacity
            style={styles.shareEvolutionButton}
            onPress={handleShareEvolution}
            activeOpacity={0.85}
          >
            <Ionicons name="share-social-outline" size={18} color="#087C94" />
            <Text style={styles.shareEvolutionButtonText}>Share Evolution Summary</Text>
          </TouchableOpacity>
        )}

        {/* Dermatologist Action */}
        <TouchableOpacity
          style={styles.specialistButton}
          onPress={() => router.push('/find-dermatologist')}
          activeOpacity={0.85}
        >
          <Ionicons name="medical" size={18} color="#FFFFFF" />
          <Text style={styles.specialistButtonText}>Find a Dermatologist Near You</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  )
}

