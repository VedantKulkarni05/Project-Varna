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
import { getDashboardStats, listScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useRouter, type RelativePathString } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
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
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()

  const [totalScans, setTotalScans] = useState(0)
  const [lastScanAt, setLastScanAt] = useState<string | null>(null)
  const [streak, setStreak] = useState(0)
  const [recentScans, setRecentScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [stats, scans] = await Promise.all([
        getDashboardStats(db),
        listScans(db, {}),
      ])
      setTotalScans(stats.totalScans)
      setLastScanAt(stats.lastScanAt)
      setStreak(stats.streak)
      setRecentScans(scans.slice(0, 5))
    } catch (err) {
      console.warn('[Dashboard] load failed:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db])

  useEffect(() => { void loadData() }, [loadData])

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
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/(tabs)/scan')}
            activeOpacity={0.85}
          >
            <Ionicons name="scan" size={16} color="#191C1D" />
            <Text style={styles.ctaButtonText}>Start Scan</Text>
          </TouchableOpacity>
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { paddingHorizontal: 20, paddingTop: 14 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoIcon: { width: 28, height: 28 },
  logoLabel: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 20,
    color: '#00687b',
    letterSpacing: 0.2,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2F3',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Greeting — italic serif, large
  greeting: {
    fontFamily: 'CormorantGaramond_700Bold_Italic',
    fontSize: 30,
    lineHeight: 38,
    color: '#191C1D',
    marginBottom: 18,
  },

  // Stats — three individually bordered boxes with gaps
  statsLoading: { height: 80, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 30,
    gap: 12,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#191C1D',
  },
  statValue: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 20,
    color: '#191C1D',
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 9,
    color: 'rgba(61,73,77,0.6)',
    letterSpacing: 0.7,
    textAlign: 'center',
  },
  statDivider: { width: 0 },  // unused — kept to avoid TS error on existing JSX

  // CTA card — very dark bg with subtle gradient feel
  ctaCard: {
    backgroundColor: '#10161A',
    borderRadius: 28,
    minHeight: 208,
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 22,
    marginBottom: 32,
    overflow: 'hidden',
    position: 'relative',
  },
  ctaGlow: {
    position: 'absolute',
    top: -20,
    right: -55,
    width: 210,
    height: 250,
    borderRadius: 110,
    backgroundColor: '#12343A',
    opacity: 0.9,
  },
  ctaTitle: {
    fontFamily: 'CormorantGaramond_700Bold_Italic',
    fontSize: 27,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  ctaSubtitle: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    lineHeight: 20,
    marginBottom: 20,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#49CBEB',
    borderRadius: 50,
    paddingVertical: 14,
    alignSelf: 'flex-start',
    paddingHorizontal: 22,
  },
  ctaButtonText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 15,
    color: '#191C1D',
  },

  // Section
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 17,
    color: '#191C1D',
  },
  seeAll: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: '#49CBEB',
  },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 16,
    color: '#3d494d',
  },
  emptySubtext: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: 'rgba(61,73,77,0.65)',
    textAlign: 'center',
  },
})
