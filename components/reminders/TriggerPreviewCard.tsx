import React from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '@/styles/theme'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'
import { formatReportDate } from '@/src/utils/reportFormatter'

export interface TriggerPreviewCardProps {
  date: Date
}

function TriggerPreviewCardComponent({ date }: TriggerPreviewCardProps) {
  return (
    <View style={styles.previewCard}>
      <View style={styles.previewIconWrap}>
        <Ionicons name="time" size={18} color={COLORS.primary} />
      </View>
      <View style={styles.previewTextWrap}>
        <Text style={styles.previewLabel}>Next Reminder Scheduled For:</Text>
        <Text style={styles.previewDate}>{formatReportDate(date)}</Text>
      </View>
    </View>
  )
}

export const TriggerPreviewCard = React.memo(TriggerPreviewCardComponent)

