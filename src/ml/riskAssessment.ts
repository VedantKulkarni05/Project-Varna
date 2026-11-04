/**
 * Risk Assessment Logic
 *
 * Evaluates model predictions against clinical thresholds to determine
 * whether the user should seek professional dermatological consultation.
 *
 * Uses the 0.2550 (25.5%) malignancy threshold from model training,
 * with additional confidence checks to reduce false positives.
 */

import { getClinicalThreshold } from './inference.ts'
import { assessRiskAtThreshold, RISK_CONFIDENCE_THRESHOLD } from './riskLogic'
import type { ModelOutput, RiskAssessment, RiskLevel } from './types'

/**
 * Confidence threshold for uncertain classifications.
 * If the model's top prediction is below this confidence, we flag it as uncertain
 * even if malignant probability is high (to avoid false alarms).
 */
const CONFIDENCE_THRESHOLD = RISK_CONFIDENCE_THRESHOLD

/**
 * Evaluates model output and returns a clinical risk assessment.
 *
 * Decision Logic:
 * 1. If top confidence < 45%, flag as UNCERTAIN regardless of malignant probability.
 * 2. If top confidence >= 45% and malignant probability >= 27.2%, flag as HIGH RISK.
 * 3. If top confidence >= 45% and malignant probability < 27.2%, flag as LOW RISK.
 *
 * Why this logic?
 * - The 0.2550 threshold was selected to prioritize sensitivity during screening
 * - The 0.45 confidence check prevents ambiguous images from receiving a definitive label
 * - Better to suggest "retake photo" than give a false high- or low-risk result
 *
 * @param modelOutput - Predictions from the TensorFlow model
 * @returns Risk assessment with user-facing message
 */
export function assessRisk(modelOutput: ModelOutput): RiskAssessment {
  const threshold = getClinicalThreshold()
  const { malignantProbability, topConfidence } = modelOutput

  if (__DEV__) {
    console.log('[Risk Assessment] Evaluating risk...')
    console.log(`[Risk Assessment] Malignant probability: ${(malignantProbability * 100).toFixed(1)}% (threshold: ${(threshold * 100).toFixed(1)}%)`)
    console.log(`[Risk Assessment] Top confidence: ${(topConfidence * 100).toFixed(1)}% (threshold: ${(CONFIDENCE_THRESHOLD * 100).toFixed(1)}%)`)
  }

  const assessment = assessRiskAtThreshold(modelOutput, threshold)
  if (__DEV__) {
    console.log(`[Risk Assessment] Result: ${assessment.riskLevel.toUpperCase()}`)
  }
  return assessment
}

/**
 * Generates a user-friendly explanation of the risk level.
 *
 * @param riskLevel - The assessed risk category
 * @returns Plain English explanation
 */
export function getRiskLevelDescription(riskLevel: RiskLevel): string {
  switch (riskLevel) {
    case 'high':
      return 'High Risk: Professional evaluation recommended'
    case 'uncertain':
      return 'Uncertain: Retake photo or consult doctor'
    case 'low':
      return 'Low Risk: Continue monitoring'
  }
}

/**
 * Determines the UI color theme based on risk level.
 *
 * @param riskLevel - The assessed risk category
 * @returns Tailwind color class name
 */
export function getRiskColor(riskLevel: RiskLevel): string {
  switch (riskLevel) {
    case 'high':
      return 'text-red-600'
    case 'uncertain':
      return 'text-yellow-600'
    case 'low':
      return 'text-green-600'
  }
}

/**
 * Formats malignant probability as a percentage string.
 *
 * @param probability - Malignant probability (0.0 to 1.0)
 * @returns Formatted percentage (e.g., "34.5%")
 */
export function formatProbability(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`
}
