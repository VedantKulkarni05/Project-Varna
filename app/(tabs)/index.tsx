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

import ScanThumbnailCard from '@/components/scan/ScanThumbnailCard'
import { preloadModel } from '@/src/ml'
import { getDashboardStats, listScans, mergeGuestScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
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
    <View className="flex-1 items-center justify-center py-3.5 px-1 rounded-card-sm border border-text-primary min-h-[74px]">
      <Text
        className="font-body-semibold text-xl text-text-primary mb-0.5 text-center"
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.35}
      >
        {value}
      </Text>
      <Text
        className="font-body text-[9px] leading-3 text-[rgba(61,73,77,0.6)] tracking-[0.7px] text-center"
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
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 14,
          // CustomTabBar is absolutely positioned, so reserve room for it and
          // a little extra scroll space below the final dashboard item.
          paddingBottom: Math.max(insets.bottom + 140, 160),
        }}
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
        <View className="flex-row items-center justify-between mb-[22px]">
          <View className="flex-row items-center gap-2">
            <Image
              source={require('../../assets/logo/Icon.png')}
              className="w-7 h-7"
              contentFit="contain"
            />
            <Text className="font-body-semibold text-xl text-[#00687b] tracking-[0.2px]">Varna</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/profile')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <View className="w-9 h-9 rounded-full bg-surface-alt items-center justify-center">
              <Ionicons name="person" size={18} color="#3d494d" />
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Greeting ── */}
        <Text className="font-heading text-[30px] leading-[38px] text-text-primary mb-4.5">{greeting()}</Text>

        {loadError && (
          <TouchableOpacity
            className="flex-row items-center gap-2 bg-danger-bg border border-danger-border rounded-card-md p-3 mb-4"
            onPress={loadData}
            activeOpacity={0.8}
          >
            <Ionicons name="alert-circle-outline" size={18} color="#C62828" />
            <Text className="flex-1 text-danger font-body text-sublabel">{loadError} Tap to retry.</Text>
          </TouchableOpacity>
        )}

        {/* ── Stats ── */}
        {loading ? (
          <View className="h-20 justify-center items-center mb-5">
            <ActivityIndicator color="#49CBEB" />
          </View>
        ) : (
          <View className="flex-row mb-[30px] gap-3">
            <StatBox value={String(totalScans)} label="TOTAL SCANS" />
            <StatBox value={formatLastScan(lastScanAt)} label="LAST SCAN" />
            <StatBox value={streak > 0 ? String(streak) : '—'} label="STREAK" />
          </View>
        )}

        {/* ── CTA card ── */}
        <View className="bg-dark-background rounded-card-3xl min-h-[208px] px-[22px] pt-[30px] pb-[22px] mb-8 overflow-hidden relative">
          <View className="absolute -top-5 -right-[55px] w-[210px] h-[250px] rounded-[110px] bg-card-dark opacity-90" pointerEvents="none" />
          <Text className="font-heading text-[27px] text-text-white mb-1.5">Ready to Scan?</Text>
          <Text className="font-body text-sm text-[rgba(255,255,255,0.6)] leading-5 mb-5">Tap below for instant AI analysis.</Text>
          <View className="flex-row items-center gap-2.5 flex-wrap">
            <TouchableOpacity
              className="flex-row items-center justify-center gap-2 bg-cyan rounded-full py-3.5 px-5"
              onPress={() => router.push('/(tabs)/scan')}
              activeOpacity={0.85}
            >
              <Ionicons name="scan" size={16} color="#191C1D" />
              <Text className="font-body-semibold text-sm text-text-primary">Start Scan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-row items-center justify-center gap-1.5 bg-[rgba(255,255,255,0.12)] rounded-full border border-[rgba(255,255,255,0.25)] py-3.5 px-4"
              onPress={() => router.push('/symptom-checker')}
              activeOpacity={0.85}
            >
              <Ionicons name="clipboard-outline" size={16} color="#FFFFFF" />
              <Text className="font-body-semibold text-sublabel text-text-white">Symptom Checker</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Recent Scans ── */}
        <View className="flex-row items-center justify-between mb-3.5">
          <Text className="font-body-semibold text-[17px] text-text-primary">Recent Scans</Text>
          {recentScans.length > 0 && (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/history')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text className="font-body text-sublabel text-cyan">See all</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color="#49CBEB" style={{ marginTop: 16 }} />
        ) : recentScans.length === 0 ? (
          <View className="items-center py-8 gap-2">
            <Ionicons name="scan-outline" size={40} color="#BCC9CD" />
            <Text className="font-body-semibold text-base text-text-secondary-alt">No scans yet</Text>
            <Text className="font-body text-sublabel text-[rgba(61,73,77,0.65)] text-center">Your scan history will appear here.</Text>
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
