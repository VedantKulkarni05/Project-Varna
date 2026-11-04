/**
 * ResultCard
 *
 * Displays the full scan result after a successful assessment:
 *   • Risk hero section — colour-coded banner with icon, level, and message
 *   • Prediction row — top class, confidence badge, malignant/benign tag
 *   • Expandable probability breakdown — animated bar chart for all 8 classes
 *   • Save / Retake action buttons
 *   • Clinical disclaimer
 *
 * DESIGN DECISIONS
 * ─────────────────
 * • Pure StyleSheet — no NativeWind.  The card sits on top of the camera
 *   (dark overlay) so it uses the dark-on-dark design language from the
 *   existing scan screen, not the light bg-primary theme used by other tabs.
 * • All display constants (colours, labels, icons) come from resultHelpers.ts.
 *   Nothing is hard-coded here.
 * • The probability breakdown is behind a toggle so the card stays compact
 *   by default — matching the "Urgent Result" design in the mockups.
 * • The component is fully controlled: the parent (ScanScreen) owns save
 *   state and passes callbacks down. ResultCard has zero async logic.
 */

import { resultCardStyles as styles } from '@/styles/resultCard.styles'
import {
    CLASS_ABBREVIATION,
    CLASS_BAR_COLOR,
    CLASS_DISPLAY_ORDER,
    IS_MALIGNANT,
    RISK_ICON,
    RISK_PALETTE,
    fmt,
    toBarWidth,
} from '@/src/ml/resultHelpers'
import type { ModelOutput, RiskAssessment } from '@/src/ml/types'
import { Ionicons } from '@expo/vector-icons'
import React, { useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ResultCardProps {
  /** Inference result — always present when this card is shown. */
  modelOutput: ModelOutput
  /** Risk assessment — always present when this card is shown. */
  riskAssessment: RiskAssessment
  /** Inference time shown next to the badge (optional). */
  processingTimeMs?: number
  /** Called when the user taps "Save to History". */
  onSave: () => void
  /** Called when the user taps "Retake". */
  onRetake: () => void
  /** True while the save operation is in flight. */
  isSaving: boolean
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ResultCard({
  modelOutput,
  riskAssessment,
  processingTimeMs,
  onSave,
  onRetake,
  isSaving,
}: ResultCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false)

  const palette = RISK_PALETTE[riskAssessment.riskLevel]
  const iconName = RISK_ICON[riskAssessment.riskLevel]
  const isMalignantTop = IS_MALIGNANT[modelOutput.topClass]

  return (
    <View style={styles.card}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Hero Section ──────────────────────────────────────────────────── */}
        <View style={[styles.hero, { backgroundColor: palette.heroBg, borderColor: palette.border }]}>
          {/* Icon */}
          <View style={[styles.heroIconWrap, { backgroundColor: palette.accent }]}>
            <Ionicons name={iconName} size={28} color="#FFFFFF" />
          </View>

          {/* Risk level label */}
          <Text style={[styles.heroLabel, { color: palette.accent }]}>
            {palette.label}
          </Text>

          {/* Clinical message */}
          <Text style={styles.heroMessage}>{riskAssessment.message}</Text>

          {/* Latency chip */}
          {processingTimeMs != null && (
            <View style={styles.latencyChip}>
              <Text style={styles.latencyText}>{processingTimeMs}ms</Text>
            </View>
          )}
        </View>

        {/* ── Prediction Row ────────────────────────────────────────────────── */}
        <View style={styles.section}>
          {/* Detection type */}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>DETECTION TYPE</Text>
            <View style={styles.detailValueRow}>
              <Text style={styles.detailValue}>{modelOutput.topClass}</Text>
              {/* Malignant / Benign tag */}
              <View
                style={[
                  styles.classTag,
                  isMalignantTop ? styles.classTagMalignant : styles.classTagBenign,
                ]}
              >
                <Text
                  style={[
                    styles.classTagText,
                    isMalignantTop ? styles.classTagTextMalignant : styles.classTagTextBenign,
                  ]}
                >
                  {isMalignantTop ? 'MALIGNANT CLASS' : 'BENIGN CLASS'}
                </Text>
              </View>
            </View>
          </View>

          {/* Confidence level */}
          <View style={[styles.detailRow, styles.detailRowLast]}>
            <Text style={styles.detailLabel}>CONFIDENCE LEVEL</Text>
            <View style={styles.detailValueRow}>
              <Text style={styles.detailValue}>
                {modelOutput.topConfidence >= 0.45 ? 'High' : 'Low'}
              </Text>
              <View style={[styles.confidenceBadge, { backgroundColor: palette.accent }]}>
                <Text style={styles.confidenceBadgeText}>
                  {fmt(modelOutput.topConfidence)}
                </Text>
              </View>
            </View>
          </View>

          {/* Malignant aggregate probability */}
          <View style={[styles.detailRow, styles.detailRowLast]}>
            <Text style={styles.detailLabel}>MALIGNANT PROBABILITY</Text>
            <View style={styles.probBarWrap}>
              <View style={styles.probBarTrack}>
                <View
                  style={[
                    styles.probBarFill,
                    {
                      width: `${toBarWidth(modelOutput.malignantProbability)}%` as `${number}%`,
                      backgroundColor: palette.accent,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.probBarLabel, { color: palette.accent }]}>
                {fmt(modelOutput.malignantProbability)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Expandable Class Breakdown ────────────────────────────────────── */}
        <TouchableOpacity
          style={styles.breakdownToggle}
          onPress={() => setShowBreakdown((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={styles.breakdownToggleText}>
            {showBreakdown ? 'Hide class probabilities' : 'Show all class probabilities'}
          </Text>
          <Ionicons
            name={showBreakdown ? 'chevron-up' : 'chevron-down'}
            size={16}
            color="rgba(255,255,255,0.6)"
          />
        </TouchableOpacity>

        {showBreakdown && (
          <View style={styles.breakdownSection}>
            {/* Divider labels */}
            <View style={styles.breakdownDivider}>
              <View style={styles.breakdownDividerLine} />
              <Text style={styles.breakdownDividerLabel}>MALIGNANT</Text>
              <View style={styles.breakdownDividerLine} />
            </View>

            {CLASS_DISPLAY_ORDER.filter((c) => IS_MALIGNANT[c]).map((cls) => {
              const idx = CLASS_DISPLAY_ORDER.indexOf(cls)
              const prob = modelOutput.probabilities[idx] ?? 0
              return (
                <ClassRow
                  key={cls}
                  cls={cls}
                  prob={prob}
                  isTop={cls === modelOutput.topClass}
                />
              )
            })}

            <View style={[styles.breakdownDivider, { marginTop: 12 }]}>
              <View style={styles.breakdownDividerLine} />
              <Text style={styles.breakdownDividerLabel}>BENIGN</Text>
              <View style={styles.breakdownDividerLine} />
            </View>

            {CLASS_DISPLAY_ORDER.filter((c) => !IS_MALIGNANT[c]).map((cls) => {
              const idx = CLASS_DISPLAY_ORDER.indexOf(cls)
              const prob = modelOutput.probabilities[idx] ?? 0
              return (
                <ClassRow
                  key={cls}
                  cls={cls}
                  prob={prob}
                  isTop={cls === modelOutput.topClass}
                />
              )
            })}
          </View>
        )}

        {/* ── Action Buttons ────────────────────────────────────────────────── */}
        <View style={styles.actionRow}>
          {/* Retake */}
          <TouchableOpacity
            style={[styles.actionBtn, styles.retakeBtn]}
            onPress={onRetake}
            disabled={isSaving}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
            <Text style={styles.retakeBtnText}>Retake</Text>
          </TouchableOpacity>

          {/* Save to History */}
          <TouchableOpacity
            style={[styles.actionBtn, styles.saveBtn, isSaving && styles.saveBtnDisabled]}
            onPress={onSave}
            disabled={isSaving}
            activeOpacity={0.8}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#191C1D" />
            ) : (
              <Ionicons name="bookmark-outline" size={18} color="#191C1D" />
            )}
            <Text style={styles.saveBtnText}>
              {isSaving ? 'Saving…' : 'Save to History'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Clinical Disclaimer ───────────────────────────────────────────── */}
        <Text style={styles.disclaimer}>
          This assessment is a screening tool only and does not constitute a medical
          diagnosis. Always consult a qualified dermatologist for clinical evaluation.
        </Text>
      </ScrollView>
    </View>
  )
}

// ─── ClassRow sub-component ───────────────────────────────────────────────────

interface ClassRowProps {
  cls: (typeof CLASS_DISPLAY_ORDER)[number]
  prob: number
  isTop: boolean
}

function ClassRow({ cls, prob, isTop }: ClassRowProps) {
  const barColor = CLASS_BAR_COLOR[cls]
  const abbr = CLASS_ABBREVIATION[cls]

  return (
    <View style={[styles.classRow, isTop && styles.classRowHighlighted]}>
      <Text style={[styles.classRowAbbr, isTop && { color: barColor }]}>{abbr}</Text>
      <View style={styles.classRowBarWrap}>
        <View style={styles.classRowTrack}>
          <View
            style={[
              styles.classRowFill,
              {
                width: `${toBarWidth(prob)}%` as `${number}%`,
                backgroundColor: barColor,
                opacity: isTop ? 1 : 0.65,
              },
            ]}
          />
        </View>
      </View>
      <Text style={[styles.classRowPct, isTop && { color: barColor, fontWeight: '700' }]}>
        {fmt(prob)}
      </Text>
    </View>
  )
}

