import React from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '@/src/theme/theme'
import { formatReportDate } from '@/src/utils/reportFormatter'

export interface TriggerPreviewCardProps {
  date: Date
  isTestInterval?: boolean
}

function TriggerPreviewCardComponent({ date, isTestInterval = false }: TriggerPreviewCardProps) {
  const formatted = formatReportDate(date, { includeSeconds: isTestInterval })
  return (
    <View className="flex-row items-center gap-3 bg-primary-light border border-primary-border p-3 rounded-card-md mb-4">
      <View className="w-8 h-8 rounded-full bg-surface items-center justify-center">
        <Ionicons name="time" size={18} color={COLORS.primary} />
      </View>
      <View className="flex-1">
        <Text className="text-text-muted font-body text-caption">
          {isTestInterval ? 'Test Timer (Fires in 5 seconds):' : 'Next Reminder Scheduled For:'}
        </Text>
        <Text className="text-primary font-body-semibold text-sm mt-0.5">{formatted}</Text>
      </View>
    </View>
  )
}

export const TriggerPreviewCard = React.memo(TriggerPreviewCardComponent)
