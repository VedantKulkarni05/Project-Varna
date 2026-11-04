'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateConfidence,
  validateSkinCoverageWithAgreement,
  validateStructuralMetrics,
} = require('../src/ml/gatekeeperPolicy.ts');
const { assessRiskAtThreshold } = require('../src/ml/riskLogic.ts');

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

  test('rejects model confidence below the 45% assessment boundary', () => {
    const result = validateConfidence([0.449, 0.12, 0.11, 0.1, 0.09, 0.08, 0.07, 0.031]);
    assert.equal(result.passed, false);
    assert.match(result.reasons.join(' '), /need >=45%/);
  });

  test('rejects malformed model output', () => {
    assert.equal(validateConfidence([1, 0]).passed, false);
    assert.equal(validateConfidence([NaN, 0, 0, 0, 0, 0, 0, 0]).passed, false);
  });
});

describe('gatekeeper structural policy', () => {
  test('accepts metrics at the documented boundaries', () => {
    assert.equal(validateStructuralMetrics(150, 0.0001).passed, true);
    assert.equal(validateStructuralMetrics(150, 0.20).passed, true);
  });

  test('reports the correct rejection reason for each failed metric', () => {
    assert.match(validateStructuralMetrics(149.9, 0.01).reasons[0], /need >=150/);
    assert.match(validateStructuralMetrics(160, 0.00009).reasons[0], /need >=0.0%/);
    assert.match(validateStructuralMetrics(160, 0.201).reasons[0], /need <=20%/);
  });
});

describe('gatekeeper colour agreement policy', () => {
  test('requires meaningful agreement from both colour spaces', () => {
    assert.equal(validateSkinCoverageWithAgreement(0.18, 0.17, 0.16).passed, true);
    assert.equal(validateSkinCoverageWithAgreement(0.08, 0.07, 0.01).passed, false);
  });

  test('rejects strong single-detector signals without agreement', () => {
    assert.equal(validateSkinCoverageWithAgreement(0.30, 0.01, 0.14).passed, false);
    assert.equal(validateSkinCoverageWithAgreement(0.149, 0.20, 0.149).passed, false);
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
