import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '@/src/theme/theme'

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
    <View className="mb-4">
      <Text className="text-text-muted font-body-semibold text-caption tracking-[0.8px] mb-2">CUSTOM INTERVAL PRESETS</Text>
      <View className="flex-row flex-wrap gap-2">
        {CUSTOM_OFFSETS.map((item) => {
          const isSelected = days === item.days
          return (
            <TouchableOpacity
              key={item.days}
              className={`px-3 py-2 rounded-card-sm border ${
                isSelected
                  ? 'bg-primary-light border-cyan'
                  : 'bg-surface-alt border-border'
              }`}
              onPress={() => onChangeDays(item.days)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} preset`}
            >
              <Text
                className={`text-xs ${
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

      <View className="flex-row items-center justify-between mt-2.5 bg-surface-alt px-3 py-2 rounded-card-sm border border-border">
        <Text className="text-text-secondary font-body-semibold text-xs">Fine-tune interval:</Text>
        <View className="flex-row items-center gap-2.5">
          <TouchableOpacity
            className="w-7 h-7 rounded-full bg-surface border border-border items-center justify-center"
            onPress={() => onChangeDays(Math.max(1, days - 1))}
            accessibilityLabel="Decrease days"
            accessibilityRole="button"
          >
            <Ionicons name="remove" size={16} color={COLORS.primary} />
          </TouchableOpacity>
          <Text className="text-text-primary font-body-semibold text-sublabel min-w-[56px] text-center">
            {days} {days === 1 ? 'day' : 'days'}
          </Text>
          <TouchableOpacity
            className="w-7 h-7 rounded-full bg-surface border border-border items-center justify-center"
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
