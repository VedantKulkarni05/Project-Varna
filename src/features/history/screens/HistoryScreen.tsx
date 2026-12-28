import { useSyncRefresh } from '@/src/sync/SyncProvider'
/**
 * Scan History Screen
 *
 * Matches the "Scan History" panel in Design-set2.png:
 *   • Search bar ("Search history...")
 *   • Filter tab row: All Scans · High Risk · Follow-up (uncertain)
 *   • Scan list using ScanThumbnailCard, newest first
 *   • Empty state when no scans match
 *
 * All data flows through the repository layer; this screen never touches
 * SQLite directly.
 */

import ScanThumbnailCard from '@/src/components/scan/ScanThumbnailCard'
import { listScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import type { RiskLevel } from '@/src/ml/types'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import { useSQLiteContext } from 'expo-sqlite'
import { useFocusEffect, useRouter, type RelativePathString } from 'expo-router'
import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// ─── Filter tabs ──────────────────────────────────────────────────────────────

type FilterKey = 'all' | 'high' | 'uncertain'

interface FilterTab {
  key: FilterKey
  label: string
}

const FILTER_TABS: FilterTab[] = [
  { key: 'all', label: 'All Scans' },
  { key: 'high', label: 'High Risk' },
  { key: 'uncertain', label: 'Follow-up' },
]

// ─── Main component ───────────────────────────────────────────────────────────

function HistoryScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const { activeOwnerId: ownerId, isCurrentOwner } = useSession()

  const [scans, setScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  // ── Data loading ────────────────────────────────────────────────────────────

  const loadScans = useCallback(async () => {
    try {
      setErrorMessage(null)
      const riskLevel: RiskLevel | undefined =
        activeFilter === 'high' ? 'high' :
        activeFilter === 'uncertain' ? 'uncertain' :
        undefined

      const results = await listScans(db, {
        ownerId,
        riskLevel,
        search: debouncedSearch.trim() || undefined,
      })
      if (isCurrentOwner()) setScans(results)
    } catch (err) {
      console.warn('[History] Failed to load scans:', err)
      setErrorMessage('Failed to load scans. Tap to retry.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db, ownerId, activeFilter, debouncedSearch, isCurrentOwner])

  // Reload whenever screen gains focus or when filter/search changes
  useSyncRefresh(loadScans)
  useFocusEffect(
    useCallback(() => {
      void loadScans()
    }, [loadScans]),
  )

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void loadScans()
  }, [loadScans])

  // ── Render helpers ──────────────────────────────────────────────────────────

  const renderItem = useCallback(
    ({ item }: { item: ScanRecord }) => (
      <ScanThumbnailCard
        scan={item}
        onPress={(selected) => router.push(`/scan/${selected.id}` as RelativePathString)}
      />
    ),
    [router],
  )

  const keyExtractor = useCallback((item: ScanRecord) => item.id, [])

  const ListEmpty = loading ? null : errorMessage ? (
    <TouchableOpacity className="items-center pt-[60px] px-8 gap-2.5" onPress={loadScans} activeOpacity={0.7}>
      <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
      <Text className="font-body-semibold text-body text-text-secondary-alt">Unable to load history</Text>
      <Text className="font-body text-sublabel text-[rgba(61,73,77,0.65)] text-center leading-[19px]">{errorMessage}</Text>
    </TouchableOpacity>
  ) : (
    <View className="items-center pt-[60px] px-8 gap-2.5">
      <Ionicons name="time-outline" size={48} color="#BCC9CD" />
      <Text className="font-body-semibold text-body text-text-secondary-alt">
        {search.trim() ? 'No results found' : 'No scans yet'}
      </Text>
      <Text className="font-body text-sublabel text-[rgba(61,73,77,0.65)] text-center leading-[19px]">
        {search.trim()
          ? 'Try a different search term or filter.'
          : 'Your scan history will appear here after your first scan.'}
      </Text>
    </View>
  )

  // ── Layout ──────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pb-3.5 pt-2">
        <Text className="font-body-semibold text-title-md text-text-primary">Scan History</Text>
        {scans.length >= 2 && (
          <TouchableOpacity
            className="flex-row items-center gap-1.5 bg-primary-light border border-cyan px-3 py-1.5 rounded-card-md"
            onPress={() => router.push('/compare-scans')}
            accessibilityLabel="Compare scans"
          >
            <Ionicons name="git-compare-outline" size={16} color="#087C94" />
            <Text className="font-body-semibold text-xs text-primary">Compare</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search bar */}
      <View
        className="flex-row items-center bg-surface-card-tint rounded-card-sm mx-5 mb-3.5 px-3 border border-border-alt"
        style={{ paddingVertical: Platform.OS === 'ios' ? 10 : 4 }}
      >
        <Ionicons
          name="search-outline"
          size={16}
          color="rgba(61,73,77,0.5)"
          className="mr-2"
        />
        <TextInput
          className="flex-1 font-body text-sm text-text-primary py-0"
          placeholder="Search history..."
          placeholderTextColor="rgba(61,73,77,0.45)"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color="rgba(61,73,77,0.4)" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter tabs */}
      <View className="flex-row px-5 gap-2 mb-4">
        {FILTER_TABS.map((tab) => {
          const active = activeFilter === tab.key
          return (
            <TouchableOpacity
              key={tab.key}
              className={`px-3.5 py-1.5 rounded-full border ${
                active ? 'bg-text-primary border-text-primary' : 'bg-surface-subtle border-transparent'
              }`}
              onPress={() => setActiveFilter(tab.key)}
              activeOpacity={0.75}
            >
              <Text
                className={
                  active
                    ? 'font-body-semibold text-text-white text-sublabel'
                    : 'font-body text-sublabel text-text-secondary-alt'
                }
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* List */}
      {loading && !refreshing ? (
        <ActivityIndicator
          color="#49CBEB"
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={scans}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListEmptyComponent={ListEmpty}
          contentContainerStyle={{
            paddingHorizontal: 20,
            // CustomTabBar is absolutely positioned and does not reserve layout space.
            paddingBottom: Math.max(insets.bottom + 140, 160),
          }}
          onRefresh={onRefresh}
          refreshing={refreshing}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}
    </View>
  )
}

export default ownerScreen(HistoryScreen)
