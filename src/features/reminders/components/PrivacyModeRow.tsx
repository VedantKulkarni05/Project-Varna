import React from 'react'
import { Switch, Text, View } from 'react-native'
import { COLORS } from '@/src/theme/theme'

export interface PrivacyModeRowProps {
  enabled: boolean
  onToggle: (value: boolean) => void
}

function PrivacyModeRowComponent({ enabled, onToggle }: PrivacyModeRowProps) {
  return (
    <View className="flex-row items-center justify-between py-3 border-t border-b border-border mb-4.5">
      <View className="flex-1 pr-4">
        <Text className="text-text-primary font-body-semibold text-sm">Privacy Mode</Text>
        <Text className="text-text-muted font-body text-disclaimer mt-0.5">
          Conceals lesion site and class from lockscreen notifications.
        </Text>
      </View>
      <Switch
        value={enabled}
        onValueChange={onToggle}
        trackColor={{ false: '#D8E2DF', true: COLORS.cyan }}
        thumbColor={enabled ? COLORS.primary : '#FFFFFF'}
        accessibilityLabel="Privacy Mode switch"
      />
    </View>
  )
}

export const PrivacyModeRow = React.memo(PrivacyModeRowComponent)
