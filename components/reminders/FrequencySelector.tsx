import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import type { ReminderFrequency } from '@/src/storage/types'

export type FrequencyOptionValue = ReminderFrequency | 'test_5s'

export interface FrequencyOption {
  label: string
  value: FrequencyOptionValue
  hint: string
}

export const FREQUENCIES: readonly FrequencyOption[] = [
  { label: '5s (Test)', value: 'test_5s', hint: 'Fires in 5 seconds for quick testing' },
  { label: 'Hourly', value: 'hourly', hint: 'Every 1 hour' },
  { label: 'Daily', value: 'daily', hint: 'Every 24 hours' },
  { label: 'Weekly', value: 'weekly', hint: 'Every 7 days' },
  { label: 'Monthly', value: 'monthly', hint: 'Every 30 days' },
  { label: 'Custom', value: 'custom', hint: 'Custom interval' },
] as const

export interface FrequencySelectorProps {
  selected: FrequencyOptionValue
  onSelect: (freq: FrequencyOptionValue) => void
}

function FrequencySelectorComponent({ selected, onSelect }: FrequencySelectorProps) {
  return (
    <View>
      <Text className="text-text-muted font-body-semibold text-caption tracking-[0.8px] mb-2">REMINDER FREQUENCY</Text>
      <View className="flex-row flex-wrap gap-2 mb-4">
        {FREQUENCIES.map((item) => {
          const isSelected = selected === item.value
          return (
            <TouchableOpacity
              key={item.value}
              className={`px-3.5 py-2.5 rounded-card-sm border ${
                isSelected
                  ? 'bg-primary-light border-cyan'
                  : 'bg-surface-alt border-border'
              }`}
              onPress={() => onSelect(item.value)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} frequency`}
            >
              <Text
                className={`text-sublabel ${
                  isSelected
                    ? 'text-primary font-body-semibold'
                    : 'text-text-secondary font-heading-medium'
                }`}
              >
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
