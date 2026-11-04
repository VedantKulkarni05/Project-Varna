/**
 * ML Pipeline Main API
 *
 * This is the main entry point for the ML inference pipeline.
 * Import this file in your screens and call runSkinAssessment() to analyze an image.
 *
 * Example usage:
 * ```typescript
 * import { runSkinAssessment } from '@/src/ml'
 *
 * const result = await runSkinAssessment('file:///path/to/image.jpg')
 * console.log(result.riskAssessment?.riskLevel) // 'high', 'low', or 'uncertain'
 * ```
 */

import { validateGatekeeper, validateModelConfidence } from './gatekeeper.ts'
import { loadModel, runInference } from './inference.ts'
import { preprocessImage } from './preprocessing.ts'
import { assessRisk } from './riskAssessment.ts'
import type { SkinAssessmentResult } from './types'

/**
 * Runs the complete skin lesion assessment pipeline on an image.
 *
 * Pipeline flow:
 * 1. Gatekeeper validation (Phase 1.4)
 * 2. Preprocess image (resize to 224×224, normalize)
 * 3. Run TensorFlow Lite inference
 * 4. Assess clinical risk
 *
 * @param imageUri - Local file path to the image (e.g., 'file:///...')
 * @returns Complete assessment result with risk level and recommendations
 */
export async function runSkinAssessment(imageUri: string): Promise<SkinAssessmentResult> {
  const startTime = Date.now()

  try {
    if (__DEV__) {
      console.log('[ML Pipeline] Starting assessment for:', imageUri)
      console.log('[ML Pipeline] Running gatekeeper validation...')
    }
    const gatekeeperResult = await validateGatekeeper(imageUri)

    if (__DEV__) {
      console.log('[ML Pipeline] Gatekeeper validation result:', gatekeeperResult.passed ? 'PASSED' : 'FAILED')
    }

    if (!gatekeeperResult.passed) {
      if (__DEV__) {
        console.log('[ML Pipeline] Gatekeeper rejected image:', gatekeeperResult.failureReason)
      }
      return {
        success: false,
        error: getGatekeeperErrorMessage(gatekeeperResult.failureReason!),
        gatekeeper: gatekeeperResult,
        processingTimeMs: Date.now() - startTime
      }
    }

    // Step 1: Preprocess image
    if (__DEV__) {
      console.log('[ML Pipeline] Preprocessing image...')
    }
    const inputTensor = await preprocessImage(imageUri)

    // Step 2: Run inference
    if (__DEV__) {
      console.log('[ML Pipeline] Running inference...')
    }
    const modelOutput = await runInference(inputTensor)

    // Step 3: Validate model confidence after inference. This is necessarily
    // post-inference because entropy and confidence require model output.
    const confidenceResult = validateModelConfidence(modelOutput.probabilities)
    if (!confidenceResult.passed) {
      return {
        success: false,
        error: getGatekeeperErrorMessage('low_confidence'),
        gatekeeper: {
          ...gatekeeperResult,
          passed: false,
          failureReason: 'low_confidence',
          metrics: {
            ...gatekeeperResult.metrics!,
            entropy: confidenceResult.entropy,
          },
        },
        processingTimeMs: Date.now() - startTime,
      }
    }

    // Step 4: Assess risk
    if (__DEV__) {
      console.log('[ML Pipeline] Assessing risk...')
    }
    const riskAssessment = assessRisk(modelOutput)

    const processingTime = Date.now() - startTime
    if (__DEV__) {
      console.log(`[ML Pipeline] Assessment complete in ${processingTime}ms`)
    }

    return {
      success: true,
      gatekeeper: gatekeeperResult,
      modelOutput,
      riskAssessment,
      processingTimeMs: processingTime
    }
  } catch (error) {
    console.error('[ML Pipeline] Assessment failed:', error)

    return {
      success: false,
      error: `Assessment failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      gatekeeper: { passed: false, failureReason: 'structural_invalid' },
      processingTimeMs: Date.now() - startTime
    }
  }
}

/**
 * Preloads the TensorFlow Lite model to speed up first inference.
 * Call this when the app starts or when navigating to the Scan screen.
 *
 * @returns Promise that resolves when model is loaded
 */
export async function preloadModel(): Promise<void> {
  if (__DEV__) {
    console.log('[ML Pipeline] Preloading model...')
  }
  await loadModel()
  if (__DEV__) {
    console.log('[ML Pipeline] Model preloaded successfully')
  }
}

/**
 * Converts gatekeeper failure reasons to user-friendly error messages.
 *
 * @param reason - Gatekeeper failure reason
 * @returns User-facing error message
 */
function getGatekeeperErrorMessage(reason: string): string {
  switch (reason) {
    case 'no_skin_detected':
      return 'No skin detected in the image. Please ensure you are photographing a skin lesion.'
    case 'poor_quality':
      return 'Image quality is too poor. Please retake the photo in better lighting and ensure it is in focus.'
    case 'low_confidence':
      return 'The image characteristics make it difficult to provide a reliable assessment. Please try a clearer photo.'
    case 'structural_invalid':
      return 'No focused lesion was detected. Please center a visible spot or lesion inside the guide and retake the photo.'
    default:
      return 'Image validation failed. Please retake the photo.'
  }
}

// Re-export types for convenience
export type {
  GatekeeperResult, LesionClass, ModelOutput,
  RiskAssessment,
  RiskLevel, SkinAssessmentResult
} from './types'

// Re-export utility functions
export { getClinicalThreshold, runInferenceStressTest } from './inference.ts'
export { validateModelOutput } from './modelContract'
export { formatProbability, getRiskColor, getRiskLevelDescription } from './riskAssessment.ts'
