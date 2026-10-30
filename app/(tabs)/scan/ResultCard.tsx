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
    Platform,
    ScrollView,
    StyleSheet,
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    maxHeight: '88%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.35,
        shadowRadius: 16,
      },
      android: { elevation: 12 },
    }),
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 8,
  },

  // Hero
  hero: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroLabel: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  heroMessage: {
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
  latencyChip: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  latencyText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.45)',
  },

  // Detail rows
  section: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 12,
    overflow: 'hidden',
  },
  detailRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  detailRowLast: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: 'rgba(255,255,255,0.4)',
    marginBottom: 5,
  },
  detailValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
  },
  classTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  classTagMalignant: {
    backgroundColor: 'rgba(220,38,38,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.3)',
  },
  classTagBenign: {
    backgroundColor: 'rgba(22,163,74,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(22,163,74,0.3)',
  },
  classTagText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  classTagTextMalignant: { color: '#F87171' },
  classTagTextBenign:    { color: '#4ADE80' },

  confidenceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  confidenceBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Malignant probability bar
  probBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  probBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  probBarFill: {
    height: 6,
    borderRadius: 3,
  },
  probBarLabel: {
    fontSize: 13,
    fontWeight: '700',
    minWidth: 44,
    textAlign: 'right',
  },

  // Breakdown toggle
  breakdownToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
    marginBottom: 2,
  },
  breakdownToggleText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '500',
  },

  // Breakdown section
  breakdownSection: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    padding: 14,
    marginBottom: 14,
  },
  breakdownDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  breakdownDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  breakdownDividerLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.3)',
  },

  // Class rows
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 5,
  },
  classRowHighlighted: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 8,
    paddingHorizontal: 6,
  },
  classRowAbbr: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.5)',
    width: 36,
    letterSpacing: 0.3,
  },
  classRowBarWrap: {
    flex: 1,
  },
  classRowTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  classRowFill: {
    height: 5,
    borderRadius: 3,
  },
  classRowPct: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    width: 40,
    textAlign: 'right',
  },

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    gap: 6,
  },
  retakeBtn: {
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  retakeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#49CBEB',
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    color: '#191C1D',
    fontSize: 14,
    fontWeight: '700',
  },

  // Disclaimer
  disclaimer: {
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
    paddingBottom: 4,
  },
})
