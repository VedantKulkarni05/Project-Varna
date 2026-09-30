import type { ModelOutput, RiskAssessment } from './types'

export const RISK_CONFIDENCE_THRESHOLD = 0.45

export function assessRiskAtThreshold(modelOutput: ModelOutput, clinicalThreshold: number): RiskAssessment {
  const { malignantProbability, topConfidence, topClass } = modelOutput

  if (topConfidence < RISK_CONFIDENCE_THRESHOLD) {
    return {
      riskLevel: 'uncertain',
      message: 'The image does not provide enough reliable information for an assessment. Please retake the photo in better lighting with the lesion centered and in focus.',
      recommendConsultation: malignantProbability >= clinicalThreshold,
    }
  }

  if (malignantProbability >= clinicalThreshold) {
    return {
      riskLevel: 'high',
      message: `High risk detected. The analysis suggests possible ${topClass}. Please consult a dermatologist for professional evaluation.`,
      recommendConsultation: true,
    }
  }

  return {
    riskLevel: 'low',
    message: `Low risk detected. The analysis suggests ${topClass}, which is typically benign. Continue monitoring and consult a doctor if you notice changes.`,
    recommendConsultation: false,
  }
}
