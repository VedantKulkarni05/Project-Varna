/**
 * RiskBadge
 *
 * Pill badge used consistently across Dashboard, History, and Detail screens.
 * Matches the coloured risk badges in Design-set1.png and Design-set2.png.
 *
 * Usage:
 *   <RiskBadge level="high" />          → red   "High Risk"
 *   <RiskBadge level="low" />           → green "Low Risk"
 *   <RiskBadge level="uncertain" />     → amber "Monitor"
 *   <RiskBadge level="high" size="sm"/> → smaller variant for list rows
 */

import { RISK_PALETTE } from '@/src/ml/resultHelpers'
import type { RiskLevel } from '@/src/ml/types'
import React from 'react'
import { Text, View } from 'react-native'

// Design-set2 uses "Monitor" as the label for uncertain/follow-up scans
const BADGE_LABELS: Record<RiskLevel, string> = {
  high: 'High Risk',
  low: 'Low Risk',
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
      className={`rounded-full border self-start ${isSm ? 'px-2 py-[3px]' : 'px-2.5 py-1'}`}
      style={{ backgroundColor: palette.heroBg, borderColor: palette.border }}
    >
      <Text
        className={`font-body-semibold tracking-[0.3px] ${isSm ? 'text-[11px]' : 'text-xs'}`}
        style={{ color: palette.accent }}
        numberOfLines={1}
      >
        {BADGE_LABELS[level]}
      </Text>
    </View>
  )
}
