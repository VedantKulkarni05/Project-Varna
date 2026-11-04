import { COLORS, FONTS } from '@/styles/theme'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native'

interface MedicalDisclaimerProps {
  text?: string
  compact?: boolean
  style?: StyleProp<ViewStyle>
}

const DEFAULT_DISCLAIMER =
  'Project Varna is a pre-screening support tool and cannot replace a clinical biopsy, professional dermatological assessment, or medical diagnosis. Always consult a certified healthcare professional for suspicious skin lesions.'

export default function MedicalDisclaimer({
  text = DEFAULT_DISCLAIMER,
  compact = false,
  style,
}: MedicalDisclaimerProps) {
  if (compact) {
    return (
      <View style={[styles.compactContainer, style]}>
        <Ionicons name="information-circle-outline" size={14} color={COLORS.textSubtle} />
        <Text style={styles.compactText}>{text}</Text>
      </View>
    )
  }

  return (
    <View style={[styles.card, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
      </View>
      <View style={styles.content}>
        <Text style={styles.heading}>CLINICAL SCREENING DISCLAIMER</Text>
        <Text style={styles.body}>{text}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#F7F9FA',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E4EAEC',
    gap: 12,
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  heading: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: COLORS.primary,
    marginBottom: 4,
  },
  body: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  compactText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textSubtle,
    textAlign: 'center',
  },
})

