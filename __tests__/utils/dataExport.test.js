'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildExportFileName,
  buildScanExportPayload,
  formatExportFileName,
  formatExportLocationLabel,
  isPickerCancelledError,
  isProtectedAndroidFolderError,
} = require('../../src/utils/dataExport.ts');

describe('Data Export Helpers', () => {
  test('buildExportFileName appends .json extension deterministically', () => {
    assert.equal(buildExportFileName(1730000000000), 'varna_export_1730000000000.json');
  });

  test('buildScanExportPayload parses probabilities JSON cleanly and defaults guest owner', () => {
    const payload = buildScanExportPayload({
      ownerId: '',
      exportedAt: '2026-11-11T12:00:00.000Z',
      scans: [
        {
          id: 'scan_1',
          createdAt: '2026-11-10T10:00:00.000Z',
          updatedAt: '2026-11-10T10:00:00.000Z',
          deletedAt: null,
          syncState: 'local-only',
          ownerId: '',
          modelVersion: 'ProjectVarnaNet_v1',
          imagePath: 'photos/s1.jpg',
          thumbnailPath: 'photos/t1.jpg',
          riskLevel: 'low',
          topClass: 'Melanocytic Nevus',
          malignantProbability: 0.04,
          allProbabilities: JSON.stringify([0.01, 0.02, 0.01, 0.0, 0.9, 0.04, 0.01, 0.01]),
          bodySite: 'Left Arm',
          symptomNotes: 'Stable',
          lesionId: null,
        },
      ],
    });

    assert.equal(payload.ownerId, 'guest');
    assert.equal(payload.totalScans, 1);
    assert.equal(payload.exportedAt, '2026-11-11T12:00:00.000Z');
    assert.deepEqual(payload.scans[0].probabilities, [0.01, 0.02, 0.01, 0.0, 0.9, 0.04, 0.01, 0.01]);
  });

  test('formatExportLocationLabel decodes Android external storage and downloads provider URIs', () => {
    assert.equal(
      formatExportLocationLabel('content://com.android.externalstorage.documents/tree/primary%3ADownload%2FVarna'),
      'Download/Varna',
    );
    assert.equal(
      formatExportLocationLabel('content://com.android.externalstorage.documents/tree/primary%3ADocuments'),
      'Documents',
    );
    assert.equal(
      formatExportLocationLabel('content://com.android.providers.downloads.documents/tree/downloads'),
      'Downloads',
    );
    assert.equal(
      formatExportLocationLabel('file:///data/user/0/app/files/export.json'),
      'App Documents storage',
    );
  });

  test('formatExportFileName extracts display name from SAF URI or falls back cleanly', () => {
    assert.equal(
      formatExportFileName(
        'content://com.android.externalstorage.documents/tree/primary%3ADownload%2FVarna/document/primary%3ADownload%2FVarna%2Fvarna_export_123.json',
        'varna_export_fallback.json',
      ),
      'varna_export_123.json',
    );
    assert.equal(
      formatExportFileName('content://com.android.providers.downloads.documents/document/42', 'varna_export_123.json'),
      'varna_export_123.json',
    );
  });

  test('error classifiers distinguish user picker cancellation from protected folder errors', () => {
    assert.equal(isPickerCancelledError(new Error('The file picker was cancelled by the user')), true);
    assert.equal(isPickerCancelledError(new Error('file could not be created')), false);
    assert.equal(isProtectedAndroidFolderError(new Error('Unable to create file or directory: file could not be created')), true);
    assert.equal(isProtectedAndroidFolderError(new Error('SecurityException: Location not writable')), true);
  });
});

