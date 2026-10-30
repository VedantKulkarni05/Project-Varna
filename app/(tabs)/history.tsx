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

import ScanThumbnailCard from '@/components/ui/ScanThumbnailCard'
import { listScans } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import type { RiskLevel } from '@/src/ml/types'
import { Ionicons } from '@expo/vector-icons'
import { useSQLiteContext } from 'expo-sqlite'
import { useRouter, type RelativePathString } from 'expo-router'
import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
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
  { key: 'all',       label: 'All Scans' },
  { key: 'high',      label: 'High Risk' },
  { key: 'uncertain', label: 'Follow-up' },
]

// ─── Main component ───────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()

  const [scans, setScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')

  // ── Data loading ────────────────────────────────────────────────────────────

  const loadScans = useCallback(async () => {
    try {
      const riskLevel: RiskLevel | undefined =
        activeFilter === 'high'      ? 'high'      :
        activeFilter === 'uncertain' ? 'uncertain' :
        undefined

      const results = await listScans(db, {
        riskLevel,
        search: search.trim() || undefined,
      })
      setScans(results)
    } catch (err) {
      console.warn('[History] Failed to load scans:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [db, activeFilter, search])

  // Reload whenever filter or search changes
  useEffect(() => {
    setLoading(true)
    void loadScans()
  }, [loadScans])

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

  const ListEmpty = loading ? null : (
    <View style={styles.emptyState}>
      <Ionicons name="time-outline" size={48} color="#BCC9CD" />
      <Text style={styles.emptyTitle}>
        {search.trim() ? 'No results found' : 'No scans yet'}
      </Text>
      <Text style={styles.emptySubtext}>
        {search.trim()
          ? 'Try a different search term or filter.'
          : 'Your scan history will appear here after your first scan.'}
      </Text>
    </View>
  )

  // ── Layout ──────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Scan History</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Ionicons
          name="search-outline"
          size={16}
          color="rgba(61,73,77,0.5)"
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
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
      <View style={styles.filterRow}>
        {FILTER_TABS.map((tab) => {
          const active = activeFilter === tab.key
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => setActiveFilter(tab.key)}
              activeOpacity={0.75}
            >
              <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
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
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom + 100, 120) },
          ]}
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Header
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    paddingTop: 8,
  },
  headerTitle: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 22,
    color: '#191C1D',
  },

  // Search
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F9FA',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 4,
    borderWidth: 1,
    borderColor: '#E2EAED',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    color: '#191C1D',
    paddingVertical: 0, // normalize Android
  },

  // Filter tabs
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 16,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F0F4F5',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterTabActive: {
    backgroundColor: '#191C1D',
    borderColor: '#191C1D',
  },
  filterLabel: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: '#3d494d',
  },
  filterLabelActive: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    color: '#FFFFFF',
  },

  // List
  listContent: {
    paddingHorizontal: 20,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 16,
    color: '#3d494d',
  },
  emptySubtext: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: 'rgba(61,73,77,0.65)',
    textAlign: 'center',
    lineHeight: 19,
  },
})
