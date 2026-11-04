/**
 * Canonical policy for the mobile gatekeeper and its reference implementation.
 *
 * Keep the numeric values in sync with `temp/test_model.py` and validate any
 * future calibration change against the fixture suite before releasing it.
 */
export const GATEKEEPER_POLICY = {
  // Both detectors must agree across a meaningful part of the crop. Accepting
  // either detector independently lets warm objects and backgrounds through.
  minAgreedSkinFraction: 0.15,
  minVariance: 150,
  minEdgeDensity: 0.0001,
  maxEdgeDensity: 0.2,
  minTopConfidence: 0.45,
  maxNormalizedEntropy: 0.92,
  expectedClassCount: 8,
  cannyThreshold1: 100,
  cannyThreshold2: 200,
} as const

export type ConfidenceValidation = {
  passed: boolean
  topConfidence: number
  entropy: number
  topClassIdx: number
  reasons: string[]
}

export function validateSkinCoverageWithAgreement(
  ycrcbFraction: number,
  hsvFraction: number,
  agreedSkinFraction: number,
) {
  const skinFraction = Math.max(ycrcbFraction, hsvFraction)
  const passed = agreedSkinFraction >= GATEKEEPER_POLICY.minAgreedSkinFraction
  const reasons = passed ? [] : [
    `Low skin-tone coverage (agreement ${(agreedSkinFraction * 100).toFixed(1)}%, strongest detector ${(skinFraction * 100).toFixed(1)}%; need >=${(GATEKEEPER_POLICY.minAgreedSkinFraction * 100).toFixed(0)}% agreement from both detectors).`,
  ]
  return { passed, skinFraction, agreedSkinFraction, reasons }
}

export function validateConfidence(probabilities: readonly number[]): ConfidenceValidation {
  if (probabilities.length !== GATEKEEPER_POLICY.expectedClassCount) {
    return {
      passed: false,
      topConfidence: 0,
      entropy: 1,
      topClassIdx: -1,
      reasons: [`Expected ${GATEKEEPER_POLICY.expectedClassCount} model probabilities, received ${probabilities.length}.`],
    }
  }

  const total = probabilities.reduce((sum, probability) => sum + probability, 0)
  if (!Number.isFinite(total) || probabilities.some((probability) => probability < 0 || !Number.isFinite(probability))) {
    return {
      passed: false,
      topConfidence: 0,
      entropy: 1,
      topClassIdx: -1,
      reasons: ['Model returned invalid probabilities.'],
    }
  }

  let topConfidence = probabilities[0]
  let topClassIdx = 0
  for (let index = 1; index < probabilities.length; index += 1) {
    if (probabilities[index] > topConfidence) {
      topConfidence = probabilities[index]
      topClassIdx = index
    }
  }

  const entropy = probabilities.reduce(
    (sum, probability) => probability > 0 ? sum - probability * Math.log(probability) : sum,
    0,
  ) / Math.log(probabilities.length)

  const reasons: string[] = []
  if (topConfidence < GATEKEEPER_POLICY.minTopConfidence) {
    reasons.push(`Low prediction confidence (${(topConfidence * 100).toFixed(1)}%, need >=${(GATEKEEPER_POLICY.minTopConfidence * 100).toFixed(0)}%)`)
  }
  if (entropy > GATEKEEPER_POLICY.maxNormalizedEntropy) {
    reasons.push(`High prediction uncertainty (entropy ${entropy.toFixed(2)}, need <=${GATEKEEPER_POLICY.maxNormalizedEntropy.toFixed(2)})`)
  }

  return {
    passed: reasons.length === 0,
    topConfidence,
    entropy,
    topClassIdx,
    reasons,
  }
}

export function validateStructuralMetrics(variance: number, edgeDensity: number): { passed: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (variance < GATEKEEPER_POLICY.minVariance) {
    reasons.push(`Low variance (${variance.toFixed(1)}, need >=${GATEKEEPER_POLICY.minVariance}) - image may be too uniform or out of focus.`)
  }
  if (edgeDensity < GATEKEEPER_POLICY.minEdgeDensity) {
    reasons.push(`Low edge density (${(edgeDensity * 100).toFixed(2)}%, need >=${(GATEKEEPER_POLICY.minEdgeDensity * 100).toFixed(1)}%) - image may lack lesion detail.`)
  }
  if (edgeDensity > GATEKEEPER_POLICY.maxEdgeDensity) {
    reasons.push(`High edge density (${(edgeDensity * 100).toFixed(2)}%, need <=${(GATEKEEPER_POLICY.maxEdgeDensity * 100).toFixed(0)}%) - image may contain a complex artificial object.`)
  }
  return { passed: reasons.length === 0, reasons }
}
