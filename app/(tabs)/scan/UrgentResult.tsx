import {
  IS_MALIGNANT,
  RISK_ICON,
  RISK_PALETTE,
  fmt,
  toBarWidth,
} from '@/src/ml/resultHelpers'
import type { ModelOutput, RiskAssessment } from '@/src/ml/types'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export interface UrgentResultProps {
  modelOutput: ModelOutput
  riskAssessment: RiskAssessment
  processingTimeMs?: number
  onSave: () => void
  onRetake: () => void
  isSaving: boolean
}

export default function UrgentResult({
  modelOutput,
  riskAssessment,
  processingTimeMs,
  onSave,
  onRetake,
  isSaving,
}: UrgentResultProps) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const palette = RISK_PALETTE[riskAssessment.riskLevel]
  const isMalignant = IS_MALIGNANT[modelOutput.topClass]
  const isHighRisk = riskAssessment.riskLevel === 'high'

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onRetake} style={styles.backButton} accessibilityLabel="Back to scan">
          <Ionicons name="arrow-back" size={22} color="#263238" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Result</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom + 24, 40) }]}
      >
        <View style={[styles.hero, { backgroundColor: palette.heroBg, borderColor: palette.border }]}>
          <View style={[styles.heroIcon, { backgroundColor: palette.accent }]}>
            <Ionicons name={RISK_ICON[riskAssessment.riskLevel]} size={34} color="#FFFFFF" />
          </View>
          <Text style={[styles.heroTitle, { color: palette.accent }]}>{palette.label}</Text>
          <Text style={styles.heroMessage}>{riskAssessment.message}</Text>
          {processingTimeMs != null && (
            <Text style={styles.processing}>Analyzed in {processingTimeMs}ms</Text>
          )}
        </View>

        <View style={styles.detailsCard}>
          <DetailRow label="DETECTION TYPE">
            <Text style={styles.value} numberOfLines={2}>{modelOutput.topClass}</Text>
            <View style={[styles.tag, isMalignant ? styles.malignantTag : styles.benignTag]}>
              <Text style={[styles.tagText, { color: isMalignant ? '#C62828' : '#168447' }]}>
                {isMalignant ? 'MALIGNANT CLASS' : 'BENIGN CLASS'}
              </Text>
            </View>
          </DetailRow>
          <View style={styles.divider} />
          <DetailRow label="CONFIDENCE LEVEL">
            <Text style={styles.value}>{modelOutput.topConfidence >= 0.45 ? 'High' : 'Low'}</Text>
            <View style={[styles.confidence, { backgroundColor: palette.accent }]}>
              <Text style={styles.confidenceText}>{fmt(modelOutput.topConfidence)}</Text>
            </View>
          </DetailRow>
          <View style={styles.divider} />
          <View style={styles.probabilityRow}>
            <View style={styles.probabilityHeader}>
              <Text style={styles.label}>MALIGNANT PROBABILITY</Text>
              <Text style={[styles.probabilityValue, { color: palette.accent }]}>
                {fmt(modelOutput.malignantProbability)}
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${toBarWidth(modelOutput.malignantProbability)}%`, backgroundColor: palette.accent },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={[styles.adviceCard, { borderLeftColor: palette.accent }]}>
          <Ionicons
            name={isHighRisk ? 'medical-outline' : 'information-circle-outline'}
            size={22}
            color={palette.accent}
          />
          <View style={styles.adviceCopy}>
            <Text style={styles.adviceTitle}>
              {riskAssessment.recommendConsultation ? 'Next step: speak with a dermatologist' : 'Keep monitoring your skin'}
            </Text>
            <Text style={styles.adviceText}>
              {riskAssessment.recommendConsultation
                ? 'This screening result is not a diagnosis. Arrange a professional evaluation as soon as possible.'
                : 'Take another photo if the spot changes in size, shape, colour, or begins to itch or bleed.'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: palette.accent }]}
          onPress={() => router.push('/(tabs)/learn')}
          activeOpacity={0.85}
        >
          <Ionicons name={isHighRisk ? 'medical-outline' : 'book-outline'} size={19} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>{isHighRisk ? 'Find a Dermatologist' : 'View Skin Care Advice'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.saveButton, isSaving && styles.disabled]}
          onPress={onSave}
          disabled={isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? <ActivityIndicator size="small" color="#191C1D" /> : <Ionicons name="bookmark-outline" size={19} color="#191C1D" />}
          <Text style={styles.saveButtonText}>{isSaving ? 'Saving...' : 'Save to History'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.retakeButton} onPress={onRetake} disabled={isSaving}>
          <Ionicons name="refresh-outline" size={16} color="#526166" />
          <Text style={styles.retakeText}>Retake photo</Text>
        </TouchableOpacity>
        <Text style={styles.disclaimer}>
          This screening tool does not constitute a medical diagnosis. Always consult a qualified dermatologist for clinical evaluation.
        </Text>
      </ScrollView>
    </View>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.detailValue}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  backButton: { width: 36, height: 36, alignItems: 'flex-start', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 18, color: '#191C1D' },
  headerSpacer: { width: 36 },
  scroll: { paddingHorizontal: 20, paddingTop: 10 },
  hero: { alignItems: 'center', padding: 22, borderRadius: 20, borderWidth: 1, marginBottom: 16 },
  heroIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroTitle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 25, marginBottom: 8 },
  heroMessage: { color: '#3D494D', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  processing: { color: '#728085', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, marginTop: 10 },
  detailsCard: { backgroundColor: '#F7F9FA', borderColor: '#E4EAEC', borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, marginBottom: 16 },
  detailRow: { paddingVertical: 14 },
  label: { color: '#728085', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10, letterSpacing: 0.8, marginBottom: 6 },
  detailValue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { flex: 1, color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  tag: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  malignantTag: { backgroundColor: '#FDECEC' },
  benignTag: { backgroundColor: '#E8F7EE' },
  tagText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10 },
  divider: { height: 1, backgroundColor: '#E1E8EA' },
  confidence: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  confidenceText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  probabilityRow: { paddingVertical: 14 },
  probabilityHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  probabilityValue: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  track: { height: 7, backgroundColor: '#E2E7E8', borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', borderRadius: 4 },
  adviceCard: { flexDirection: 'row', gap: 12, borderLeftWidth: 3, backgroundColor: '#F7F9FA', borderRadius: 12, padding: 14, marginBottom: 18 },
  adviceCopy: { flex: 1 },
  adviceTitle: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, marginBottom: 4 },
  adviceText: { color: '#526166', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  primaryButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderRadius: 14, paddingVertical: 15, marginBottom: 10 },
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderColor: '#191C1D', borderRadius: 14, borderWidth: 1.5, paddingVertical: 14 },
  saveButtonText: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  disabled: { opacity: 0.5 },
  retakeButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, paddingVertical: 16 },
  retakeText: { color: '#526166', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13 },
  disclaimer: { color: '#8A969A', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 8 },
})
