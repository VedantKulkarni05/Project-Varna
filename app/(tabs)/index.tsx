/**
 * Dashboard Screen — matches Dashboard.png exactly
 *
 * Layout:
 *   • Header: Icon.png logo + "Varna" wordmark | avatar circle
 *   • Italic greeting ("Good Morning")
 *   • Stats row: 3 bordered boxes (Total Scans / Last Scan / Streak)
 *   • Dark CTA card with gradient feel + "Start Scan" cyan button
 *   • "Recent Scans" label + scan rows (white card, thumbnail, badge)
 */

import ScanThumbnailCard from '@/components/ui/ScanThumbnailCard'
import { preloadModel } from '@/src/ml'
import { getDashboardStats, listScans, mergeGuestScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { dashboardStyles as styles } from '@/styles/dashboard.styles'
import { useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useFocusEffect, useRouter, type RelativePathString } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function formatLastScan(iso: string | null): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000)
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return '1D'
    if (diffDays < 30) return `${diffDays}D`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return '—'
  }
}

// ─── StatBox ─────────────────────────────────────────────────────────────────

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Text
        style={styles.statValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.35}
      >
        {value}
      </Text>
      <Text
        style={styles.statLabel}
        numberOfLines={2}
        maxFontSizeMultiplier={1.35}
      >
        {label}
      </Text>
    </View>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId } = useSession()

  const [totalScans, setTotalScans] = useState(0)
  const [lastScanAt, setLastScanAt] = useState<string | null>(null)
  const [streak, setStreak] = useState(0)
  const [recentScans, setRecentScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      setLoadError(null)
      const [stats, scans] = await Promise.all([
        getDashboardStats(db, ownerId),
        listScans(db, { ownerId }),
      ])
      setTotalScans(stats.totalScans)
      setLastScanAt(stats.lastScanAt)
      setStreak(stats.streak)
      setRecentScans(scans.slice(0, 5))
    } catch (err) {
      console.warn('[Dashboard] load failed:', err)
      setLoadError('Failed to load dashboard data. Please try again.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db, ownerId])

  useFocusEffect(
    useCallback(() => {
      void loadData()
    }, [loadData]),
  )

  useEffect(() => {
    // Automatically merge any guest scans taken before logging in
    if (ownerId) {
      mergeGuestScans(db, ownerId)
        .then((mergedCount) => {
          if (mergedCount > 0) {
            void loadData()
          }
        })
        .catch((err) => {
          console.warn('[Dashboard] Guest scan auto-merge failed:', err)
        })
    }
  }, [db, ownerId, loadData])

  useEffect(() => {
    // Preload ML model in the background to eliminate initial scan latency
    preloadModel().catch((err) => {
      if (__DEV__) {
        console.warn('[Dashboard] Background model preloading skipped or failed:', err)
      }
    })
  }, [])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void loadData()
  }, [loadData])

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 100, 120) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#49CBEB"
            colors={['#49CBEB']}
          />
        }
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <Image
              source={require('../../assets/logo/Icon.png')}
              style={styles.logoIcon}
              contentFit="contain"
            />
            <Text style={styles.logoLabel}>Varna</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/profile')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <View style={styles.avatar}>
              <Ionicons name="person" size={18} color="#3d494d" />
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Greeting ── */}
        <Text style={styles.greeting}>{greeting()}</Text>

        {loadError && (
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={loadData}
            activeOpacity={0.8}
          >
            <Ionicons name="alert-circle-outline" size={18} color="#C62828" />
            <Text style={styles.errorBannerText}>{loadError} Tap to retry.</Text>
          </TouchableOpacity>
        )}

        {/* ── Stats ── */}
        {loading ? (
          <View style={styles.statsLoading}>
            <ActivityIndicator color="#49CBEB" />
          </View>
        ) : (
          <View style={styles.statsRow}>
            <StatBox value={String(totalScans)} label="TOTAL SCANS" />
            <View style={styles.statDivider} />
            <StatBox value={formatLastScan(lastScanAt)} label="LAST SCAN" />
            <View style={styles.statDivider} />
            <StatBox value={streak > 0 ? String(streak) : '—'} label="STREAK" />
          </View>
        )}

        {/* ── CTA card ── */}
        <View style={styles.ctaCard}>
          <View style={styles.ctaGlow} pointerEvents="none" />
          <Text style={styles.ctaTitle}>Ready to Scan?</Text>
          <Text style={styles.ctaSubtitle}>Tap below for instant AI analysis.</Text>
          <View style={styles.ctaButtonRow}>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={() => router.push('/(tabs)/scan')}
              activeOpacity={0.85}
            >
              <Ionicons name="scan" size={16} color="#191C1D" />
              <Text style={styles.ctaButtonText}>Start Scan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ctaSecondaryButton}
              onPress={() => router.push('/symptom-checker')}
              activeOpacity={0.85}
            >
              <Ionicons name="clipboard-outline" size={16} color="#FFFFFF" />
              <Text style={styles.ctaSecondaryButtonText}>Symptom Checker</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Recent Scans ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Scans</Text>
          {recentScans.length > 0 && (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/history')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color="#49CBEB" style={{ marginTop: 16 }} />
        ) : recentScans.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="scan-outline" size={40} color="#BCC9CD" />
            <Text style={styles.emptyText}>No scans yet</Text>
            <Text style={styles.emptySubtext}>Your scan history will appear here.</Text>
          </View>
        ) : (
          recentScans.map((scan) => (
            <ScanThumbnailCard
              key={scan.id}
              scan={scan}
              onPress={(selected) => router.push(`/scan/${selected.id}` as RelativePathString)}
            />
          ))
        )}
      </ScrollView>
    </View>
  )
}

