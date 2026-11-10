import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import type { ReminderFrequency } from '@/src/storage/types'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'

export interface FrequencyOption {
  label: string
  value: ReminderFrequency
  hint: string
}

export const FREQUENCIES: readonly FrequencyOption[] = [
  { label: 'Hourly', value: 'hourly', hint: 'Every 1 hour' },
  { label: 'Daily', value: 'daily', hint: 'Every 24 hours' },
  { label: 'Weekly', value: 'weekly', hint: 'Every 7 days' },
  { label: 'Monthly', value: 'monthly', hint: 'Every 30 days' },
  { label: 'Custom', value: 'custom', hint: 'Custom interval' },
] as const

export interface FrequencySelectorProps {
  selected: ReminderFrequency
  onSelect: (freq: ReminderFrequency) => void
}

function FrequencySelectorComponent({ selected, onSelect }: FrequencySelectorProps) {
  return (
    <View>
      <Text style={styles.sectionLabel}>REMINDER FREQUENCY</Text>
      <View style={styles.frequencyRow}>
        {FREQUENCIES.map((item) => {
          const isSelected = selected === item.value
          return (
            <TouchableOpacity
              key={item.value}
              style={[styles.freqChip, isSelected && styles.freqChipSelected]}
              onPress={() => onSelect(item.value)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} frequency`}
            >
              <Text style={[styles.freqChipText, isSelected && styles.freqChipTextSelected]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

export const FrequencySelector = React.memo(FrequencySelectorComponent)
