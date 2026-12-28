'use strict';
/* global __dirname */

require('ts-node/register/transpile-only');

const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const manifest = require('../../assets/models/model_manifest.json');
const fixtureManifest = require('../fixtures/ml/manifest.json');
const {
  createNormalizedTensor,
  IMAGENET_MEAN,
  IMAGENET_STD,
  MODEL_INPUT_LAYOUT,
  MODEL_INPUT_SIZE,
  normalizePixel,
} = require('../../src/ml/preprocessingPolicy.ts');
const { validateModelOutput } = require('../../src/ml/modelContract.ts');

const modelPath = join(__dirname, '..', '..', 'assets', 'models', manifest.model_file);
const fixtureDirectory = join(__dirname, '..', 'fixtures', 'ml');

describe('Phase 1 model contract', () => {
  test('matches the checked-in model artifact hash and output contract', () => {
    const hash = createHash('sha256').update(readFileSync(modelPath)).digest('hex');
    assert.equal(hash, manifest.sha256);
    assert.deepEqual(manifest.input_shape, [1, 224, 224, 3]);
    assert.deepEqual(manifest.output_shape, [1, 8]);
    assert.equal(manifest.input_layout, 'NHWC');
    assert.equal(manifest.input_dtype, 'float32');
    assert.equal(manifest.labels.length, manifest.output_shape[1]);
    assert.deepEqual(manifest.malignant_indices, [0, 1, 2, 3]);
  });

  test('rejects malformed or non-finite model outputs', () => {
    assert.throws(() => validateModelOutput([0, 1], manifest), /expected 8/i);
    assert.throws(() => validateModelOutput([0, 0, 0, 0, 0, 0, 0, NaN], manifest), /non-finite/i);
    assert.doesNotThrow(() => validateModelOutput(Array(8).fill(0), manifest));
  });
});

describe('Phase 1 preprocessing contract', () => {
  test('matches the documented RGB ImageNet normalization and NHWC layout', () => {
    assert.deepEqual(IMAGENET_MEAN, [0.485, 0.456, 0.406]);
    assert.deepEqual(IMAGENET_STD, [0.229, 0.224, 0.225]);
    assert.equal(MODEL_INPUT_SIZE, 224);
    assert.equal(MODEL_INPUT_LAYOUT, 'NHWC');
    assert.ok(Math.abs(normalizePixel(255, 0) - ((1 - 0.485) / 0.229)) < 1e-7);

    const tensor = createNormalizedTensor(new Uint8Array([255, 0, 128, 0, 64, 255]), 2, 1);
    assert.equal(tensor.length, 6);
    assert.ok(Math.abs(tensor[0] - normalizePixel(255, 0)) < 1e-6);
    assert.ok(Math.abs(tensor[1] - normalizePixel(0, 1)) < 1e-6);
    assert.ok(Math.abs(tensor[2] - normalizePixel(128, 2)) < 1e-6);
  });
});

describe('Phase 1 deterministic image fixtures', () => {
  test('fixtures are present, valid PNGs, and reproducible', () => {
    const fixtureNames = Object.keys(fixtureManifest).sort();
    assert.deepEqual(
      readdirSync(fixtureDirectory).filter((name) => name.endsWith('.png')).sort(),
      fixtureNames,
    );

    for (const [name, metadata] of Object.entries(fixtureManifest)) {
      const contents = readFileSync(join(fixtureDirectory, name));
      assert.deepEqual([...contents.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
      assert.equal(createHash('sha256').update(contents).digest('hex'), metadata.sha256);
    }
  });
});
