import {
  IS_MALIGNANT,
  RISK_ICON,
  RISK_PALETTE,
  fmt,
  toBarWidth,
} from '@/src/ml/resultHelpers'
import type { ModelOutput, RiskAssessment } from '@/src/ml/types'
import { Ionicons } from '@expo/vector-icons'
import { urgentResultStyles as styles } from '@/styles/urgentResult.styles'
import { formatAssessmentResult } from '@/src/utils/reportFormatter'
import { useSession } from '@/src/context/SessionContext'
import { useRouter } from 'expo-router'
import React from 'react'
import {
  ActivityIndicator,
  ScrollView,
  Share,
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
  bodySite?: string | null
  symptomNotes?: string | null
}

export default function UrgentResult({
  modelOutput,
  riskAssessment,
  processingTimeMs,
  onSave,
  onRetake,
  isSaving,
  bodySite,
  symptomNotes,
}: UrgentResultProps) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { session, isGuest } = useSession()
  const palette = RISK_PALETTE[riskAssessment.riskLevel]
  const isMalignant = IS_MALIGNANT[modelOutput.topClass]
  const isHighRisk = riskAssessment.riskLevel === 'high'

  const handleShare = async () => {
    try {
      const message = formatAssessmentResult(modelOutput, riskAssessment, {
        patientName: session?.fullName || (isGuest ? 'Self-Screening (Guest)' : null),
        bodySite,
        symptomNotes,
      })
      await Share.share(
        {
          title: `Project Varna Assessment — ${modelOutput.topClass}`,
          message,
        },
        {
          dialogTitle: 'Share Assessment Summary with Doctor / Friend',
        },
      )
    } catch (error) {
      console.warn('[UrgentResult] Share failed or cancelled:', error)
    }
  }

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
          onPress={() => router.push(isHighRisk ? '/find-dermatologist' : '/(tabs)/learn')}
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

        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          <Ionicons name="share-social-outline" size={18} color="#087C94" />
          <Text style={styles.shareButtonText}>Share Assessment Summary</Text>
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

