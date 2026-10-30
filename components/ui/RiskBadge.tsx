/**
 * RiskBadge
 *
 * Pill badge used consistently across Dashboard, History, and Detail screens.
 * Matches the coloured risk badges in Design-set1.png and Design-set2.png.
 *
 * Usage:
 *   <RiskBadge level="high" />          → red  "High Risk"
 *   <RiskBadge level="low" />           → green "Low Risk"
 *   <RiskBadge level="uncertain" />     → amber "Monitor"
 *   <RiskBadge level="high" size="sm"/> → smaller variant for list rows
 */

import { RISK_PALETTE } from '@/src/ml/resultHelpers'
import type { RiskLevel } from '@/src/ml/types'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

// Design-set2 uses "Monitor" as the label for uncertain/follow-up scans
const BADGE_LABELS: Record<RiskLevel, string> = {
  high:      'High Risk',
  low:       'Low Risk',
  uncertain: 'Monitor',
}

interface RiskBadgeProps {
  level: RiskLevel
  /** 'sm' shrinks font and padding for scan list rows, 'md' (default) for cards */
  size?: 'sm' | 'md'
}

export default function RiskBadge({ level, size = 'md' }: RiskBadgeProps) {
  const palette = RISK_PALETTE[level]
  const isSm = size === 'sm'

  return (
    <View
      style={[
        styles.base,
        isSm ? styles.sm : styles.md,
        { backgroundColor: palette.heroBg, borderColor: palette.border },
      ]}
    >
      <Text
        style={[
          styles.label,
          isSm ? styles.labelSm : styles.labelMd,
          { color: palette.accent },
        ]}
        numberOfLines={1}
      >
        {BADGE_LABELS[level]}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  md: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  label: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    letterSpacing: 0.3,
  },
  labelMd: {
    fontSize: 12,
  },
  labelSm: {
    fontSize: 11,
  },
})
