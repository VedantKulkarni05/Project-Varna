import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '@/styles/theme'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'

export interface CustomOffsetOption {
  label: string
  days: number
}

export const CUSTOM_OFFSETS: readonly CustomOffsetOption[] = [
  { label: '+3 Days', days: 3 },
  { label: '+7 Days', days: 7 },
  { label: '+14 Days', days: 14 },
  { label: '+30 Days', days: 30 },
  { label: '+60 Days', days: 60 },
  { label: '+90 Days', days: 90 },
] as const

export interface CustomIntervalPickerProps {
  days: number
  onChangeDays: (days: number) => void
}

function CustomIntervalPickerComponent({ days, onChangeDays }: CustomIntervalPickerProps) {
  return (
    <View style={styles.customSection}>
      <Text style={styles.sectionLabel}>CUSTOM INTERVAL PRESETS</Text>
      <View style={styles.customChipsRow}>
        {CUSTOM_OFFSETS.map((item) => {
          const isSelected = days === item.days
          return (
            <TouchableOpacity
              key={item.days}
              style={[styles.customChip, isSelected && styles.customChipSelected]}
              onPress={() => onChangeDays(item.days)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} preset`}
            >
              <Text style={[styles.customChipText, isSelected && styles.customChipTextSelected]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <View style={styles.stepperContainer}>
        <Text style={styles.stepperLabel}>Fine-tune interval:</Text>
        <View style={styles.stepperControls}>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => onChangeDays(Math.max(1, days - 1))}
            accessibilityLabel="Decrease days"
            accessibilityRole="button"
          >
            <Ionicons name="remove" size={16} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.stepperValue}>
            {days} {days === 1 ? 'day' : 'days'}
          </Text>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => onChangeDays(Math.min(365, days + 1))}
            accessibilityLabel="Increase days"
            accessibilityRole="button"
          >
            <Ionicons name="add" size={16} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

export const CustomIntervalPicker = React.memo(CustomIntervalPickerComponent)

