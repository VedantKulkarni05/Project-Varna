/**
 * Clinical Screening Report Formatter
 *
 * Formats on-device AI screening results and longitudinal evolution comparisons
 * into clean, highly structured, professional text messages suitable for sharing
 * with physicians, dermatologists, or personal records via native share channels
 * (WhatsApp, SMS, Telegram, Gmail, Apple Notes).
 *
 * Follows strict medical ethics:
 * - Clear separation of patient-reported information from objective AI findings.
 * - Explicitly frames predictions as differential screening considerations, not a biopsy diagnosis.
 * - Prominent dual timestamps (Scan time and Export time).
 * - Visible, responsible clinical disclaimer.
 */

import {
  CLASS_ABBREVIATION,
  CLASS_DISPLAY_ORDER,
  fmt,
  IS_MALIGNANT,
} from '../ml/resultHelpers.ts'
import type { LesionClass, ModelOutput, RiskAssessment, RiskLevel } from '../ml/types.ts'
import type { ScanRecord } from '../storage/types.ts'

// ─── Formatting Utilities ──────────────────────────────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Formats a Date or ISO timestamp deterministically without locale discrepancies.
 * Format: "06 Nov 2026, 02:15 PM" (or with seconds when `includeSeconds` is true).
 */
export function formatReportDate(
  input: Date | string,
  options?: { includeSeconds?: boolean },
): string {
  const d = typeof input === 'string' ? new Date(input) : input
  if (isNaN(d.getTime())) return 'Unknown Date'

  const day = String(d.getDate()).padStart(2, '0')
  const month = MONTHS[d.getMonth()]
  const year = d.getFullYear()

  let hours = d.getHours()
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  const ampm = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12
  hours = hours ? hours : 12
  const strHours = String(hours).padStart(2, '0')

  const timeStr = options?.includeSeconds
    ? `${strHours}:${minutes}:${seconds} ${ampm}`
    : `${strHours}:${minutes} ${ampm}`

  return `${day} ${month} ${year}, ${timeStr}`
}

function getRiskLevelLabel(level: RiskLevel): string {
  switch (level) {
    case 'high':
      return 'HIGH RISK'
    case 'uncertain':
      return 'UNCERTAIN RISK'
    case 'low':
      return 'LOW RISK'
    default:
      return 'UNKNOWN'
  }
}

function getClinicalRecommendation(level: RiskLevel): string {
  switch (level) {
    case 'high':
      return 'A formal dermoscopic evaluation by a board-certified dermatologist is strongly recommended. Clinical biopsy and histopathology are required for a definitive diagnosis. Do not attempt self-treatment or delay clinical review.'
    case 'uncertain':
      return 'A formal dermoscopic evaluation by a board-certified dermatologist is recommended due to borderline clinical features. Monitor closely for changes in asymmetry, borders, or pigmentation.'
    case 'low':
      return 'Routine self-monitoring recommended. Re-scan immediately if you observe noticeable changes in size, shape, borders, elevation, or color, or if the spot begins to itch or bleed.'
    default:
      return 'Consult a qualified dermatologist for clinical evaluation.'
  }
}

interface RankedClass {
  name: LesionClass
  abbr: string
  prob: number
}

function getTopProbabilities(probs: number[], count = 3): RankedClass[] {
  return CLASS_DISPLAY_ORDER.map((name, index) => ({
    name,
    abbr: CLASS_ABBREVIATION[name] ?? '',
    prob: probs[index] ?? 0,
  }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, count)
}

function parseProbabilities(jsonOrArray: string | readonly number[]): number[] {
  if (Array.isArray(jsonOrArray)) {
    return jsonOrArray as number[]
  }
  if (typeof jsonOrArray === 'string') {
    try {
      const parsed = JSON.parse(jsonOrArray)
      return Array.isArray(parsed) ? (parsed as number[]) : []
    } catch {
      return []
    }
  }
  return []
}

// ─── Single Scan Report Formatter ─────────────────────────────────────────────

export interface ReportOptions {
  patientName?: string | null
  exportDate?: Date
}

/**
 * Formats a single saved ScanRecord into a professional clinical text summary.
 */
export function formatClinicalSummary(scan: ScanRecord, options?: ReportOptions): string {
  const scanDateStr = formatReportDate(scan.createdAt)
  const exportDateStr = formatReportDate(options?.exportDate ?? new Date())
  const patient = options?.patientName?.trim() || 'Self-Screening (Unregistered / Guest)'

  const bodySite = scan.bodySite?.trim() || 'Not specified'
  const symptomNotes = scan.symptomNotes?.trim() || 'None recorded'

  const riskLabel = getRiskLevelLabel(scan.riskLevel)
  const isMalignant = IS_MALIGNANT[scan.topClass]
  const topClassAbbr = CLASS_ABBREVIATION[scan.topClass] ?? ''
  const categoryLabel = isMalignant ? 'Malignant Class' : 'Benign Class'

  const probs = parseProbabilities(scan.allProbabilities)
  const topDifferentials = getTopProbabilities(probs, 3)

  const diffSection = topDifferentials.length > 0
    ? topDifferentials.map((item, idx) => `${idx + 1}. ${item.name} (${item.abbr}): ${fmt(item.prob)}`).join('\n')
    : `1. ${scan.topClass} (${topClassAbbr}): ${fmt(scan.malignantProbability)}`

  const recommendation = getClinicalRecommendation(scan.riskLevel)

  return `========================================
PROJECT VARNA | CLINICAL SCREENING SUMMARY
========================================

REPORT TIMESTAMPS
• Scanned At:   ${scanDateStr}
• Exported At:  ${exportDateStr}
• Patient/User: ${patient}

[1] PATIENT-REPORTED INFORMATION
• Anatomical Site:    ${bodySite}
• Reported Symptoms:  ${symptomNotes}

[2] AI SCREENING ASSESSMENT (ON-DEVICE)
• Triage Risk Level:      ${riskLabel}
• Primary Pattern Match:  ${scan.topClass} (${topClassAbbr})
• Malignant Probability:  ${fmt(scan.malignantProbability)}
• Category:               ${categoryLabel}
• Model Version:          ${scan.modelVersion.slice(0, 24)}

[3] DIFFERENTIAL SCREENING CONSIDERATIONS
(Algorithmic statistical likelihood across 8 trained lesion classes. This is a model probability distribution, NOT a histological or definitive diagnosis.)
${diffSection}

[4] CLINICAL RECOMMENDATION
${recommendation}

========================================
IMPORTANT MEDICAL NOTICE
This report is generated by Project Varna, an on-device mobile AI screening companion. It is engineered strictly as a triage and educational reference to support patient-physician discussions. It DOES NOT provide a definitive diagnosis and CANNOT replace professional evaluation by a qualified medical practitioner.
========================================`
}

// ─── Longitudinal Evolution Report Formatter ──────────────────────────────────

/**
 * Formats a two-scan evolution comparison into a longitudinal clinical summary.
 */
export function formatEvolutionSummary(
  baseline: ScanRecord,
  followup: ScanRecord,
  options?: ReportOptions,
): string {
  // Ensure chronological order
  const t1 = new Date(baseline.createdAt).getTime()
  const t2 = new Date(followup.createdAt).getTime()
  const [older, newer] = t1 <= t2 ? [baseline, followup] : [followup, baseline]

  const baselineDateStr = formatReportDate(older.createdAt)
  const followupDateStr = formatReportDate(newer.createdAt)
  const exportDateStr = formatReportDate(options?.exportDate ?? new Date())
  const patient = options?.patientName?.trim() || 'Self-Screening (Unregistered / Guest)'

  const elapsedMs = Math.abs(new Date(newer.createdAt).getTime() - new Date(older.createdAt).getTime())
  const elapsedDays = Math.max(0, Math.round(elapsedMs / (1000 * 60 * 60 * 24)))

  const bodySite = newer.bodySite?.trim() || older.bodySite?.trim() || 'Not specified'

  const pDelta = (newer.malignantProbability - older.malignantProbability) * 100
  const sign = pDelta > 0 ? '+' : ''
  const deltaStr = `${sign}${pDelta.toFixed(1)}%`

  let evolutionNote = 'No significant change in malignant probability over the monitoring interval.'
  if (pDelta > 5) {
    evolutionNote = `Noticeable increase in malignant probability (${deltaStr}) over ${elapsedDays} days.`
  } else if (pDelta < -5) {
    evolutionNote = `Observed decrease in malignant probability (${deltaStr}) over ${elapsedDays} days.`
  }

  const recommendation = newer.riskLevel === 'high' || pDelta > 10
    ? 'The lesion demonstrates noticeable change or persistent high risk across follow-up intervals. Immediate clinical review with dermoscopy is strongly advised.'
    : 'Continue regular visual monitoring. Consult a dermatologist if you detect asymmetrical growth, border irregularities, or color darkening.'

  return `========================================
PROJECT VARNA | LESION EVOLUTION SUMMARY
========================================

REPORT TIMESTAMPS
• Baseline Scan:  ${baselineDateStr}
• Follow-up Scan: ${followupDateStr}
• Elapsed Time:   ${elapsedDays} days
• Exported At:    ${exportDateStr}
• Patient/User:   ${patient}

[1] LESION CONTEXT
• Anatomical Site: ${bodySite}

[2] LONGITUDINAL AI COMPARISON
• Baseline Risk:     ${getRiskLevelLabel(older.riskLevel)} (${fmt(older.malignantProbability)})
• Follow-up Risk:    ${getRiskLevelLabel(newer.riskLevel)} (${fmt(newer.malignantProbability)})
• Probability Delta: ${deltaStr} Malignant Change
• Evolution Note:    ${evolutionNote}

[3] CLINICAL RECOMMENDATION
${recommendation}

========================================
IMPORTANT MEDICAL NOTICE
This evolution tracking comparison is an algorithmic aid to observe visual and statistical changes over time. It is not a clinical diagnosis. Always consult a dermatologist.
========================================`
}

// ─── Immediate Pre-Save Assessment Formatter ──────────────────────────────────

export interface AssessmentReportOptions extends ReportOptions {
  bodySite?: string | null
  symptomNotes?: string | null
  scanDate?: Date
}

/**
 * Formats an in-memory assessment result (e.g. from UrgentResult) before it is saved.
 */
export function formatAssessmentResult(
  modelOutput: ModelOutput,
  riskAssessment: RiskAssessment,
  options?: AssessmentReportOptions,
): string {
  const scanDateStr = formatReportDate(options?.scanDate ?? new Date())
  const exportDateStr = formatReportDate(options?.exportDate ?? new Date())
  const patient = options?.patientName?.trim() || 'Self-Screening (Unregistered / Guest)'

  const bodySite = options?.bodySite?.trim() || 'Not specified'
  const symptomNotes = options?.symptomNotes?.trim() || 'None recorded'

  const riskLabel = getRiskLevelLabel(riskAssessment.riskLevel)
  const isMalignant = IS_MALIGNANT[modelOutput.topClass]
  const topClassAbbr = CLASS_ABBREVIATION[modelOutput.topClass] ?? ''
  const categoryLabel = isMalignant ? 'Malignant Class' : 'Benign Class'

  const topDifferentials = getTopProbabilities(modelOutput.probabilities, 3)
  const diffSection = topDifferentials
    .map((item, idx) => `${idx + 1}. ${item.name} (${item.abbr}): ${fmt(item.prob)}`)
    .join('\n')

  const recommendation = getClinicalRecommendation(riskAssessment.riskLevel)

  return `========================================
PROJECT VARNA | CLINICAL SCREENING SUMMARY
========================================

REPORT TIMESTAMPS
• Scanned At:   ${scanDateStr}
• Exported At:  ${exportDateStr}
• Patient/User: ${patient}

[1] PATIENT-REPORTED INFORMATION
• Anatomical Site:    ${bodySite}
• Reported Symptoms:  ${symptomNotes}

[2] AI SCREENING ASSESSMENT (ON-DEVICE)
• Triage Risk Level:      ${riskLabel}
• Primary Pattern Match:  ${modelOutput.topClass} (${topClassAbbr})
• Malignant Probability:  ${fmt(modelOutput.malignantProbability)}
• Category:               ${categoryLabel}
• Model Engine:           On-Device TFLite (MobileNetV2)

[3] DIFFERENTIAL SCREENING CONSIDERATIONS
(Algorithmic statistical likelihood across 8 trained lesion classes. This is a model probability distribution, NOT a histological or definitive diagnosis.)
${diffSection}

[4] CLINICAL RECOMMENDATION
${recommendation}

========================================
IMPORTANT MEDICAL NOTICE
This report is generated by Project Varna, an on-device mobile AI screening companion. It is engineered strictly as a triage and educational reference to support patient-physician discussions. It DOES NOT provide a definitive diagnosis and CANNOT replace professional evaluation by a qualified medical practitioner.
========================================`
}
