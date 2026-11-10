import React from 'react'
import { Switch, Text, View } from 'react-native'
import { COLORS } from '@/styles/theme'
import { setReminderModalStyles as styles } from '@/styles/setReminderModal.styles'

export interface PrivacyModeRowProps {
  enabled: boolean
  onToggle: (value: boolean) => void
}

function PrivacyModeRowComponent({ enabled, onToggle }: PrivacyModeRowProps) {
  return (
    <View style={styles.privacyRow}>
      <View style={styles.privacyTextWrap}>
        <Text style={styles.privacyTitle}>Privacy Mode</Text>
        <Text style={styles.privacySubtitle}>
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

