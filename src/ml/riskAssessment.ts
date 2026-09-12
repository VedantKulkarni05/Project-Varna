/**
 * Risk Assessment Logic
 *
 * Evaluates model predictions against clinical thresholds to determine
 * whether the user should seek professional dermatological consultation.
 *
 * Uses the 0.272 (27.2%) malignancy threshold from model training,
 * with additional confidence checks to reduce false positives.
 */

import { getClinicalThreshold } from './inference.ts'
import type { ModelOutput, RiskAssessment, RiskLevel } from './types'

/**
 * Confidence threshold for uncertain classifications.
 * If the model's top prediction is below this confidence, we flag it as uncertain
 * even if malignant probability is high (to avoid false alarms).
 */
const CONFIDENCE_THRESHOLD = 0.45

/**
 * Evaluates model output and returns a clinical risk assessment.
 *
 * Decision Logic:
 * 1. If malignant probability >= 27.2% (clinical threshold):
 *    - If top confidence < 45%: Flag as UNCERTAIN (model isn't confident enough)
 *    - If top confidence >= 45%: Flag as HIGH RISK (strong malignant signal)
 * 2. If malignant probability < 27.2%:
 *    - Flag as LOW RISK (likely benign)
 *
 * Why this logic?
 * - The 0.272 threshold was optimized during training to achieve 96% sensitivity
 * - The 0.45 confidence check reduces false positives from ambiguous images
 * - Better to suggest "retake photo" than give a false high-risk alarm
 *
 * @param modelOutput - Predictions from the TensorFlow model
 * @returns Risk assessment with user-facing message
 */
export function assessRisk(modelOutput: ModelOutput): RiskAssessment {
  const threshold = getClinicalThreshold()
  const { malignantProbability, topConfidence, topClass } = modelOutput

  console.log('[Risk Assessment] Evaluating risk...')
  console.log(`[Risk Assessment] Malignant probability: ${(malignantProbability * 100).toFixed(1)}% (threshold: ${(threshold * 100).toFixed(1)}%)`)
  console.log(`[Risk Assessment] Top confidence: ${(topConfidence * 100).toFixed(1)}% (threshold: ${(CONFIDENCE_THRESHOLD * 100).toFixed(1)}%)`)

  // High malignant probability detected
  if (malignantProbability >= threshold) {
    // Model is confident in its prediction
    if (topConfidence >= CONFIDENCE_THRESHOLD) {
      console.log('[Risk Assessment] Result: HIGH RISK')
      return {
        riskLevel: 'high',
        message: `High risk detected. The analysis suggests possible ${topClass}. Please consult a dermatologist for professional evaluation.`,
        recommendConsultation: true
      }
    }

    // Model detected risk but isn't confident enough
    console.log('[Risk Assessment] Result: UNCERTAIN')
    return {
      riskLevel: 'uncertain',
      message: 'The image quality or lesion characteristics make it difficult to provide a confident assessment. Please retake the photo in better lighting, or consult a dermatologist if concerned.',
      recommendConsultation: true
    }
  }

  // Low malignant probability - likely benign
  console.log('[Risk Assessment] Result: LOW RISK')
  return {
    riskLevel: 'low',
    message: `Low risk detected. The analysis suggests ${topClass}, which is typically benign. Continue monitoring and consult a doctor if you notice changes.`,
    recommendConsultation: false
  }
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
