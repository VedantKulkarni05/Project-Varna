/**
 * ScanThumbnailCard
 *
 * Reusable row card used in both the Dashboard "Recent Scans" list and the
 * Scan History screen. Matches the scan row layout visible in Design-set1.png
 * and Design-set2.png:
 *   [thumbnail] [title + date]  [RiskBadge]
 *
 * The thumbnail is an expo-image for fast, cached rendering. When the image
 * path is unavailable (e.g. a future restore-from-cloud scenario) a fallback
 * placeholder icon is shown instead.
 */

import RiskBadge from '@/components/ui/RiskBadge'
import { resolveAbsoluteUri } from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'

interface ScanThumbnailCardProps {
  scan: ScanRecord
  onPress?: (scan: ScanRecord) => void
}

/** Formats an ISO date string to a human-readable label, e.g. "Oct 24, 2023 · 10:42 AM" */
function formatScanDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

/** Converts a stored topClass to a readable title, e.g. "Left Forearm Nevus" fallback */
function scanTitle(scan: ScanRecord): string {
  return scan.topClass
}

export default function ScanThumbnailCard({ scan, onPress }: ScanThumbnailCardProps) {
  const imageUri = scan.thumbnailPath ? resolveAbsoluteUri(scan.thumbnailPath) : null

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress?.(scan)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${scanTitle(scan)}, ${scan.riskLevel} risk`}
    >
      {/* Thumbnail */}
      <View style={styles.thumbnailWrap}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.thumbnail}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View style={styles.thumbnailPlaceholder}>
            <Ionicons name="image-outline" size={20} color="rgba(25,28,29,0.35)" />
          </View>
        )}
      </View>

      {/* Title + date */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {scanTitle(scan)}
        </Text>
        <Text style={styles.date} numberOfLines={1}>
          {formatScanDate(scan.createdAt)}
        </Text>
      </View>

      {/* Risk badge */}
      <RiskBadge level={scan.riskLevel} size="sm" />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F5F6',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  thumbnailWrap: {
    width: 64,
    height: 64,
    borderRadius: 2,
    overflow: 'hidden',
    marginRight: 16,
    backgroundColor: '#F0F4F5',
  },
  thumbnail: {
    width: 64,
    height: 64,
  },
  thumbnailPlaceholder: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2F3',
  },
  content: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    color: '#191C1D',
    marginBottom: 3,
  },
  date: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans_400Regular',
    color: 'rgba(61, 73, 77, 0.7)',
  },
})
