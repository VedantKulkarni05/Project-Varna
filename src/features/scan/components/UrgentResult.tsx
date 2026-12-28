import {
  IS_MALIGNANT,
  RISK_ICON,
  RISK_PALETTE,
  fmt,
  toBarWidth,
} from '@/src/ml/resultHelpers'
import type { ModelOutput, RiskAssessment } from '@/src/ml/types'
import { COLORS } from '@/src/theme/theme'
import { Ionicons } from '@expo/vector-icons'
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
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="h-[58px] flex-row items-center px-5">
        <TouchableOpacity onPress={onRetake} className="w-9 h-9 items-start justify-center" accessibilityLabel="Back to scan">
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text className="flex-1 text-center font-body-semibold text-lg text-text-primary">Scan Result</Text>
        <View className="w-9" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pt-2.5"
        // The result is rendered within a tab route, beneath the floating tab bar.
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 140, 160) }}
      >
        <View
          className="items-center p-5.5 rounded-2xl border mb-4"
          style={{ backgroundColor: palette.heroBg, borderColor: palette.border }}
        >
          <View
            className="w-[68px] h-[68px] rounded-full items-center justify-center mb-3"
            style={{ backgroundColor: palette.accent }}
          >
            <Ionicons name={RISK_ICON[riskAssessment.riskLevel]} size={34} color="#FFFFFF" />
          </View>
          <Text className="font-body-semibold text-[25px] mb-2" style={{ color: palette.accent }}>{palette.label}</Text>
          <Text className="text-[#3D494D] font-body text-sm leading-[21px] text-center">{riskAssessment.message}</Text>
          {processingTimeMs != null && (
            <Text className="text-text-muted font-body text-[11px] mt-2.5">Analyzed in {processingTimeMs}ms</Text>
          )}
        </View>

        <View className="bg-surface border border-border rounded-2xl px-4 mb-4">
          <DetailRow label="DETECTION TYPE">
            <Text className="flex-1 text-text-primary font-body-semibold text-[15px]" numberOfLines={2}>{modelOutput.topClass}</Text>
            <View className={`rounded-md px-2 py-1 ${isMalignant ? 'bg-[#FDECEC]' : 'bg-[#E8F7EE]'}`}>
              <Text className="font-body-semibold text-[10px]" style={{ color: isMalignant ? '#C62828' : '#168447' }}>
                {isMalignant ? 'MALIGNANT CLASS' : 'BENIGN CLASS'}
              </Text>
            </View>
          </DetailRow>
          <View className="h-[1px] bg-[#E1E8EA]" />
          <DetailRow label="CONFIDENCE LEVEL">
            <Text className="flex-1 text-text-primary font-body-semibold text-[15px]">{modelOutput.topConfidence >= 0.45 ? 'High' : 'Low'}</Text>
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: palette.accent }}>
              <Text className="text-text-white font-body-semibold text-xs">{fmt(modelOutput.topConfidence)}</Text>
            </View>
          </DetailRow>
          <View className="h-[1px] bg-[#E1E8EA]" />
          <View className="py-3.5">
            <View className="flex-row justify-between">
              <Text className="text-text-muted font-body-semibold text-[10px] tracking-[0.8px] mb-1.5">MALIGNANT PROBABILITY</Text>
              <Text className="font-body-semibold text-[13px]" style={{ color: palette.accent }}>
                {fmt(modelOutput.malignantProbability)}
              </Text>
            </View>
            <View className="h-[7px] bg-[#E2E7E8] rounded-full overflow-hidden mt-1">
              <View
                className="h-full rounded-full"
                style={{
                  width: `${toBarWidth(modelOutput.malignantProbability)}%`,
                  backgroundColor: palette.accent,
                }}
              />
            </View>
          </View>
        </View>

        <View className="flex-row gap-3 border-l-[3px] bg-surface rounded-xl p-3.5 mb-4.5" style={{ borderLeftColor: palette.accent }}>
          <Ionicons
            name={isHighRisk ? 'medical-outline' : 'information-circle-outline'}
            size={22}
            color={palette.accent}
          />
          <View className="flex-1">
            <Text className="text-text-primary font-body-semibold text-[13px] mb-1">
              {riskAssessment.recommendConsultation ? 'Next step: speak with a dermatologist' : 'Keep monitoring your skin'}
            </Text>
            <Text className="text-text-secondary font-body text-xs leading-[18px]">
              {riskAssessment.recommendConsultation
                ? 'This screening result is not a diagnosis. Arrange a professional evaluation as soon as possible.'
                : 'Take another photo if the spot changes in size, shape, colour, or begins to itch or bleed.'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          className="flex-row justify-center items-center gap-2 rounded-[14px] py-[15px] mb-2.5"
          style={{ backgroundColor: palette.accent }}
          onPress={() => router.push(isHighRisk ? '/find-dermatologist' : '/(tabs)/learn')}
          activeOpacity={0.85}
        >
          <Ionicons name={isHighRisk ? 'medical-outline' : 'book-outline'} size={19} color="#FFFFFF" />
          <Text className="text-text-white font-body-semibold text-sm">{isHighRisk ? 'Find a Dermatologist' : 'View Skin Care Advice'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`flex-row justify-center items-center gap-2 border-[1.5px] border-text-primary rounded-[14px] py-3.5 ${
            isSaving ? 'opacity-50' : ''
          }`}
          onPress={onSave}
          disabled={isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? <ActivityIndicator size="small" color={COLORS.textPrimary} /> : <Ionicons name="bookmark-outline" size={19} color={COLORS.textPrimary} />}
          <Text className="text-text-primary font-body-semibold text-sm">{isSaving ? 'Saving...' : 'Save to History'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className="flex-row justify-center items-center gap-2 bg-surface border border-cyan rounded-[14px] py-3.5 mt-2.5"
          onPress={handleShare}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          <Ionicons name="share-social-outline" size={18} color={COLORS.primary} />
          <Text className="text-primary font-body-semibold text-sm">Share Assessment Summary</Text>
        </TouchableOpacity>

        <TouchableOpacity className="flex-row justify-center items-center gap-1.5 py-4" onPress={onRetake} disabled={isSaving}>
          <Ionicons name="refresh-outline" size={16} color={COLORS.textSecondary} />
          <Text className="text-text-secondary font-body text-[13px]">Retake photo</Text>
        </TouchableOpacity>
        <Text className="text-text-subtle font-body text-[11px] leading-4 text-center px-2">
          This screening tool does not constitute a medical diagnosis. Always consult a qualified dermatologist for clinical evaluation.
        </Text>
      </ScrollView>
    </View>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="py-3.5">
      <Text className="text-text-muted font-body-semibold text-[10px] tracking-[0.8px] mb-1.5">{label}</Text>
      <View className="flex-row items-center gap-2">{children}</View>
    </View>
  )
}

