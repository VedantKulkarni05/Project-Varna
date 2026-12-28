require('ts-node/register/transpile-only');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getPreviewControls } = require('../../src/camera/previewControls.ts');

const camera = { active: true, deviceId: 'back', readyDeviceId: null, zoom: 1, minZoom: 1, maxZoom: 4, hasTorch: true, torchOn: false };

test('opening the scan tab sends neither zoom nor torch commands until preview starts', () => {
  assert.deepEqual(getPreviewControls(camera), {});
  assert.deepEqual(getPreviewControls({ ...camera, readyDeviceId: 'back' }), { zoom: 1, torchMode: 'off' });
});

test('blur, background or assessment stop commands even before a stopped event arrives', () => {
  assert.deepEqual(getPreviewControls({ ...camera, readyDeviceId: 'back', active: false, torchOn: true }), {});
});

test('switching cameras ignores the old device readiness and skips unsupported torch', () => {
  const front = { ...camera, deviceId: 'front', readyDeviceId: 'back', hasTorch: false, torchOn: true };
  assert.deepEqual(getPreviewControls(front), {});
  assert.deepEqual(getPreviewControls({ ...front, readyDeviceId: 'front' }), { zoom: 1, torchMode: undefined });
});

test('interruption removes commands; resumed preview restores bounded zoom and torch', () => {
  assert.deepEqual(getPreviewControls({ ...camera, zoom: 10, torchOn: true }), {});
  assert.deepEqual(getPreviewControls({ ...camera, readyDeviceId: 'back', zoom: 10, torchOn: true }), { zoom: 4, torchMode: 'on' });
  assert.equal(getPreviewControls({ ...camera, readyDeviceId: 'back', zoom: 0 }).zoom, 1);
});
