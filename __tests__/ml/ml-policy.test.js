'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateConfidence,
  validateFocalContrast,
  validateSkinCoverageWithAgreement,
  validateStructuralMetrics,
} = require('../../src/ml/gatekeeperPolicy.ts');
const { assessRiskAtThreshold } = require('../../src/ml/riskLogic.ts');
const { clinical_threshold: mobileThreshold } = require('../../assets/models/model_manifest.json');

test('mobile manifest keeps the inclusive 0.575 boundary independent of training fixtures', () => {
  assert.equal(mobileThreshold, 0.575);
  for (const [score, expected] of [[0.5749, 'low'], [0.575, 'high'], [0.5751, 'high']]) {
    const output = { ...baseOutput, malignantProbability: score, topConfidence: score,
      probabilities: [score, 0, 0, 0, 1 - score, 0, 0, 0] };
    assert.equal(assessRiskAtThreshold(output, mobileThreshold).riskLevel, expected);
  }
});

const threshold = 0.2550;
const baseOutput = {
  logits: Array(8).fill(0),
  probabilities: Array(8).fill(0.125),
  topClass: 'Melanoma',
  topConfidence: 0.5,
  malignantProbability: 0.1,
};

describe('gatekeeper confidence policy', () => {
  test('passes a confident eight-class distribution', () => {
    const result = validateConfidence([0.72, 0.08, 0.05, 0.03, 0.03, 0.03, 0.03, 0.03]);
    assert.equal(result.passed, true);
    assert.equal(result.topClassIdx, 0);
    assert.equal(result.topConfidence, 0.72);
  });

  test('rejects low-confidence and high-entropy output', () => {
    const result = validateConfidence(Array(8).fill(0.125));
    assert.equal(result.passed, false);
    assert.match(result.reasons.join(' '), /Low prediction confidence/);
    assert.match(result.reasons.join(' '), /High prediction uncertainty/);
  });

  test('rejects model confidence below the 35% assessment boundary', () => {
    const result = validateConfidence([0.349, 0.15, 0.12, 0.1, 0.09, 0.08, 0.07, 0.041]);
    assert.equal(result.passed, false);
    assert.match(result.reasons.join(' '), /need >=35%/);
  });

  test('rejects malformed model output', () => {
    assert.equal(validateConfidence([1, 0]).passed, false);
    assert.equal(validateConfidence([NaN, 0, 0, 0, 0, 0, 0, 0]).passed, false);
  });
});

describe('gatekeeper structural policy', () => {
  test('accepts metrics at the documented boundaries', () => {
    assert.equal(validateStructuralMetrics(120, 0.0003).passed, true);
    assert.equal(validateStructuralMetrics(120, 0.25).passed, true);
  });

  test('reports the correct rejection reason for each failed metric', () => {
    assert.match(validateStructuralMetrics(119.9, 0.01).reasons[0], /need >=120/);
    assert.match(validateStructuralMetrics(130, 0.00029).reasons[0], /need >=0.03%/);
    assert.match(validateStructuralMetrics(130, 0.251).reasons[0], /need <=25%/);
  });

  test('validates focal contrast between central lesion and surrounding skin', () => {
    // Distinct central lesion passes with moderate focal contrast
    assert.equal(validateFocalContrast(5.5, 45.0).passed, true);
    // Large or nodular lesion passes with central variance
    assert.equal(validateFocalContrast(2.0, 75.0).passed, true);
    // Flat unmarked healthy skin fails both
    const clearSkin = validateFocalContrast(1.2, 25.0);
    assert.equal(clearSkin.passed, false);
    assert.match(clearSkin.reasons[0], /unmarked skin/);

    // Integrated into validateStructuralMetrics
    assert.equal(validateStructuralMetrics(130, 0.005, 5.0, 50.0).passed, true);
    assert.equal(validateStructuralMetrics(130, 0.005, 1.5, 30.0).passed, false);
  });
});

describe('gatekeeper colour agreement policy', () => {
  test('requires meaningful agreement from both colour spaces or clear skin signal', () => {
    assert.equal(validateSkinCoverageWithAgreement(0.20, 0.18, 0.16).passed, true);
    assert.equal(validateSkinCoverageWithAgreement(0.25, 0.10, 0.12).passed, true);
    assert.equal(validateSkinCoverageWithAgreement(0.08, 0.05, 0.03).passed, false);
  });

  test('rejects non-skin objects without sufficient coverage', () => {
    // Car / hotwheels / toy levels
    assert.equal(validateSkinCoverageWithAgreement(0.12, 0.05, 0.04).passed, false);
    assert.equal(validateSkinCoverageWithAgreement(0.00, 0.00, 0.00).passed, false);
  });
});

describe('clinical risk policy', () => {
  test('returns high risk at the malignant threshold with adequate confidence', () => {
    const result = assessRiskAtThreshold({ ...baseOutput, malignantProbability: threshold, topConfidence: 0.45 }, threshold);
    assert.equal(result.riskLevel, 'high');
    assert.equal(result.recommendConsultation, true);
  });

  test('returns uncertain for a malignant signal below the clinical confidence threshold', () => {
    const result = assessRiskAtThreshold({ ...baseOutput, malignantProbability: threshold, topConfidence: 0.449 }, threshold);
    assert.equal(result.riskLevel, 'uncertain');
  });

  test('returns uncertain for a low-confidence result below the malignant threshold', () => {
    const result = assessRiskAtThreshold({ ...baseOutput, malignantProbability: 0.1, topConfidence: 0.4 }, threshold);
    assert.equal(result.riskLevel, 'uncertain');
    assert.equal(result.recommendConsultation, false);
  });

  test('returns low risk below the malignant threshold', () => {
    const result = assessRiskAtThreshold({ ...baseOutput, malignantProbability: 0.2549 }, threshold);
    assert.equal(result.riskLevel, 'low');
    assert.equal(result.recommendConsultation, false);
  });
});
