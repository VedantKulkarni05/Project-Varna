'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  formatReportDate,
  formatClinicalSummary,
  formatEvolutionSummary,
  formatAssessmentResult,
} = require('../../src/utils/reportFormatter.ts');

const sampleScan = {
  id: 'scan-1234',
  createdAt: '2026-11-06T14:15:00.000Z',
  updatedAt: '2026-11-06T14:15:00.000Z',
  deletedAt: null,
  syncState: 'local-only',
  ownerId: 'user_123',
  modelVersion: 'ProjectVarnaNet_9279478c711f000c28cf',
  imagePath: 'photos/scan-1234.jpg',
  thumbnailPath: 'photos/thumb-1234.jpg',
  riskLevel: 'high',
  topClass: 'Melanoma',
  malignantProbability: 0.784,
  // 8 classes: MEL, BCC, SCC, AK, NV, BKL, DF, VASC
  allProbabilities: JSON.stringify([0.784, 0.041, 0.012, 0.003, 0.142, 0.010, 0.005, 0.003]),
  bodySite: 'Left Forearm (Anterior)',
  symptomNotes: 'Mild itching, irregular border noticed',
  lesionId: null,
};

describe('Clinical Report Formatter', () => {
  describe('formatReportDate', () => {
    test('formats valid date consistently', () => {
      const fixed = new Date(2026, 10, 6, 14, 15, 7); // Nov 6, 2026, 2:15:07 PM
      const formatted = formatReportDate(fixed);
      assert.equal(formatted, '06 Nov 2026, 02:15 PM');
      assert.equal(
        formatReportDate(fixed, { includeSeconds: true }),
        '06 Nov 2026, 02:15:07 PM',
      );
    });

    test('returns Unknown Date for invalid input', () => {
      assert.equal(formatReportDate('invalid-date-string'), 'Unknown Date');
    });
  });

  describe('formatClinicalSummary', () => {
    test('generates complete structured clinical report with dual timestamps', () => {
      const scanDate = new Date(2026, 10, 6, 14, 15);
      const exportDate = new Date(2026, 10, 6, 14, 30);

      const record = {
        ...sampleScan,
        createdAt: scanDate.toISOString(),
      };

      const report = formatClinicalSummary(record, {
        patientName: 'Vedant Kulkarni',
        exportDate,
      });

      // Headers and structure
      assert.ok(report.includes('PROJECT VARNA | CLINICAL SCREENING SUMMARY'));
      assert.ok(report.includes('• Scanned At:   06 Nov 2026, 02:15 PM'));
      assert.ok(report.includes('• Exported At:  06 Nov 2026, 02:30 PM'));
      assert.ok(report.includes('• Patient/User: Vedant Kulkarni'));

      // Patient-reported section
      assert.ok(report.includes('[1] PATIENT-REPORTED INFORMATION'));
      assert.ok(report.includes('• Anatomical Site:    Left Forearm (Anterior)'));
      assert.ok(report.includes('• Reported Symptoms:  Mild itching, irregular border noticed'));

      // AI assessment section
      assert.ok(report.includes('[2] AI SCREENING ASSESSMENT (ON-DEVICE)'));
      assert.ok(report.includes('• Triage Risk Level:      HIGH RISK'));
      assert.ok(report.includes('• Primary Pattern Match:  Melanoma (MEL)'));
      assert.ok(report.includes('• Malignant Probability:  78.4%'));
      assert.ok(report.includes('• Category:               Malignant Class'));

      // Differential screening section
      assert.ok(report.includes('[3] DIFFERENTIAL SCREENING CONSIDERATIONS'));
      assert.ok(report.includes('NOT a histological or definitive diagnosis'));
      assert.ok(report.includes('1. Melanoma (MEL): 78.4%'));
      assert.ok(report.includes('2. Melanocytic Nevi (NV): 14.2%'));
      assert.ok(report.includes('3. Basal Cell Carcinoma (BCC): 4.1%'));

      // Clinical recommendation & Disclaimer
      assert.ok(report.includes('[4] CLINICAL RECOMMENDATION'));
      assert.ok(report.includes('A formal dermoscopic evaluation by a board-certified dermatologist is strongly recommended'));
      assert.ok(report.includes('IMPORTANT MEDICAL NOTICE'));
      assert.ok(report.includes('DOES NOT provide a definitive diagnosis'));
    });

    test('handles missing patient-reported metadata and guest user cleanly', () => {
      const record = {
        ...sampleScan,
        bodySite: null,
        symptomNotes: null,
      };

      const report = formatClinicalSummary(record, {
        patientName: null,
        exportDate: new Date(2026, 10, 6, 15, 0),
      });

      assert.ok(report.includes('• Patient/User: Self-Screening (Unregistered / Guest)'));
      assert.ok(report.includes('• Anatomical Site:    Not specified'));
      assert.ok(report.includes('• Reported Symptoms:  None recorded'));
    });

    test('renders appropriate recommendations for low and uncertain risk', () => {
      const lowScan = {
        ...sampleScan,
        riskLevel: 'low',
        topClass: 'Melanocytic Nevi',
        malignantProbability: 0.05,
      };
      const lowReport = formatClinicalSummary(lowScan);
      assert.ok(lowReport.includes('• Triage Risk Level:      LOW RISK'));
      assert.ok(lowReport.includes('Routine self-monitoring recommended'));

      const uncertainScan = {
        ...sampleScan,
        riskLevel: 'uncertain',
        malignantProbability: 0.35,
      };
      const uncertainReport = formatClinicalSummary(uncertainScan);
      assert.ok(uncertainReport.includes('• Triage Risk Level:      UNCERTAIN RISK'));
      assert.ok(uncertainReport.includes('recommended due to borderline clinical features'));
    });
  });

  describe('formatEvolutionSummary', () => {
    test('computes elapsed days and probability delta across two scans', () => {
      const baseline = {
        ...sampleScan,
        id: 'scan-base',
        createdAt: new Date(2026, 7, 14, 11, 30).toISOString(), // Aug 14, 2026
        riskLevel: 'uncertain',
        malignantProbability: 0.421,
      };

      const followup = {
        ...sampleScan,
        id: 'scan-follow',
        createdAt: new Date(2026, 10, 6, 14, 15).toISOString(), // Nov 6, 2026 (84 days)
        riskLevel: 'high',
        malignantProbability: 0.586,
      };

      const report = formatEvolutionSummary(baseline, followup, {
        patientName: 'Vedant Kulkarni',
        exportDate: new Date(2026, 10, 6, 14, 30),
      });

      assert.ok(report.includes('PROJECT VARNA | LESION EVOLUTION SUMMARY'));
      assert.ok(report.includes('• Baseline Scan:  14 Aug 2026, 11:30 AM'));
      assert.ok(report.includes('• Follow-up Scan: 06 Nov 2026, 02:15 PM'));
      assert.ok(report.includes('• Elapsed Time:   84 days'));
      assert.ok(report.includes('• Baseline Risk:     UNCERTAIN RISK (42.1%)'));
      assert.ok(report.includes('• Follow-up Risk:    HIGH RISK (58.6%)'));
      assert.ok(report.includes('• Probability Delta: +16.5% Malignant Change'));
      assert.ok(report.includes('Noticeable increase in malignant probability'));
      assert.ok(report.includes('IMPORTANT MEDICAL NOTICE'));
    });
  });

  describe('formatAssessmentResult', () => {
    test('formats immediate in-memory model output before saving', () => {
      const modelOutput = {
        logits: [2.5, 0.1, -1.0, -2.0, 1.2, -0.5, -1.5, -3.0],
        probabilities: [0.65, 0.05, 0.02, 0.01, 0.22, 0.03, 0.01, 0.01],
        topClass: 'Melanoma',
        topConfidence: 0.65,
        malignantProbability: 0.73,
      };

      const riskAssessment = {
        riskLevel: 'high',
        recommendConsultation: true,
        message: 'High malignancy risk pattern detected.',
      };

      const report = formatAssessmentResult(modelOutput, riskAssessment, {
        patientName: 'Aditi Gite',
        bodySite: 'Right Shoulder',
        symptomNotes: 'Rapid growth over 2 months',
      });

      assert.ok(report.includes('• Patient/User: Aditi Gite'));
      assert.ok(report.includes('• Anatomical Site:    Right Shoulder'));
      assert.ok(report.includes('• Reported Symptoms:  Rapid growth over 2 months'));
      assert.ok(report.includes('• Triage Risk Level:      HIGH RISK'));
      assert.ok(report.includes('1. Melanoma (MEL): 65.0%'));
    });
  });
});

