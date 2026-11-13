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
import { Text, TouchableOpacity, View } from 'react-native'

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
      className="flex-row items-center bg-[#F4F5F6] rounded-card-md px-4 py-3 mb-3.5 shadow-card"
      style={{ elevation: 1 }}
      onPress={() => onPress?.(scan)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${scanTitle(scan)}, ${scan.riskLevel} risk`}
    >
      {/* Thumbnail */}
      <View className="w-16 h-16 rounded-[2px] overflow-hidden mr-4 bg-[#F0F4F5]">
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            className="w-16 h-16"
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View className="w-16 h-16 items-center justify-center bg-surface-alt">
            <Ionicons name="image-outline" size={20} color="rgba(25,28,29,0.35)" />
          </View>
        )}
      </View>

      {/* Title + date */}
      <View className="flex-1 mr-2.5">
        <Text className="text-sm font-body-semibold text-text-primary mb-[3px]" numberOfLines={1}>
          {scanTitle(scan)}
        </Text>
        <Text className="text-xs font-body text-text-disclaimer" numberOfLines={1}>
          {formatScanDate(scan.createdAt)}
        </Text>
      </View>

      {/* Risk badge */}
      <RiskBadge level={scan.riskLevel} size="sm" />
    </TouchableOpacity>
  )
}
