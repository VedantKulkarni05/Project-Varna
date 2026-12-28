'use strict';

require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createScanWorkflow } = require('../../src/features/scan/services/scanWorkflow.ts');

function setup(overrides = {}) {
  const removed = [];
  const state = {};
  const workflow = createScanWorkflow({
    isCurrentOwner: () => true,
    crop: async file => file + '.crop',
    assess: async () => ({ success: true }),
    remove: async uri => { removed.push(uri); },
    setCapturing: value => { state.capturing = value; },
    setLoading: value => { state.loading = value; },
    setSaving: value => { state.saving = value; },
    setResult: value => { state.result = value; },
    setError: value => { state.error = value; },
    ...overrides,
  });
  return { workflow, removed, state, unmount: workflow.mount() };
}

const takePhoto = async () => 'photo';

test('a cancelled picker and a failed camera release the capture lock', async () => {
  const { workflow, state, removed } = setup();
  await workflow.capture(async () => undefined);
  await assert.rejects(workflow.capture(async () => { throw new Error('camera'); }), /camera/);
  assert.equal(state.capturing, false);
  assert.deepEqual(removed, []);
  await workflow.capture(takePhoto);
  assert.equal(state.result.success, true);
});

test('duplicate capture is ignored and retake releases the successful crop once', async () => {
  const { workflow, removed, state, unmount } = setup();
  const first = workflow.capture(takePhoto);
  await workflow.capture(() => assert.fail('second capture'));
  await first;
  assert.deepEqual(removed, ['photo']);
  workflow.reset();
  unmount();
  assert.equal(state.result, null);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
});

test('rejection returns the assessment and removes both temporary images', async () => {
  const rejection = { success: false, error: 'rejected' };
  const { workflow, removed, state } = setup({ assess: async () => rejection });
  await workflow.capture(takePhoto);
  assert.equal(state.result, rejection);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
  assert.equal(await workflow.save(() => assert.fail('no crop')), 'missing');
});

test('processing errors clean up the crop and allow a retry', async () => {
  const { workflow, state, removed } = setup({
    assess: async () => { throw new Error('processing'); },
  });
  await workflow.capture(takePhoto);
  assert.equal(state.loading, false);
  assert.match(state.error, /Could not process/);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
  workflow.reset();
  assert.equal(state.error, null);
});

test('owner change during cropping skips inference and releases both files', async () => {
  let owner = true;
  let calls = 0;
  const { workflow, removed, state } = setup({
    isCurrentOwner: () => owner,
    crop: async () => { owner = false; return 'crop'; },
    assess: async () => { calls++; },
  });
  await workflow.capture(takePhoto);
  assert.equal(calls, 0);
  assert.equal(state.result, undefined);
  assert.deepEqual(removed, ['photo', 'crop']);
});

test('leaving during inference discards a late success', async () => {
  const { workflow, unmount, state, removed } = setup({
    assess: async () => { unmount(); return { success: true }; },
  });
  await workflow.capture(takePhoto);
  assert.equal(state.result, undefined);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
});

test('a failed save retains its crop for retry and a successful retry clears it', async () => {
  const { workflow, removed, state } = setup();
  await workflow.capture(takePhoto);
  await assert.rejects(workflow.save(async () => { throw new Error('disk'); }), /disk/);
  assert.equal(state.saving, false);
  assert.deepEqual(removed, ['photo']);
  const status = await workflow.save(async uri => {
    assert.equal(uri, 'photo.crop');
    return 'id';
  });
  assert.equal(status, 'saved');
  assert.deepEqual(removed, ['photo', 'photo.crop']);
});

test('save keeps the file through unmount and prevents duplicate writes and retakes', async () => {
  const { workflow, removed, unmount } = setup();
  await workflow.capture(takePhoto);
  let finish;
  const pending = workflow.save(() => new Promise(resolve => { finish = resolve; }));
  await workflow.save(() => assert.fail('duplicate write'));
  workflow.reset();
  unmount();
  assert.deepEqual(removed, ['photo']);
  finish('id');
  assert.equal(await pending, undefined);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
});

test('failed save after sign-out discards the previous owner’s photo', async () => {
  let owner = true;
  const { workflow, removed } = setup({ isCurrentOwner: () => owner });
  await workflow.capture(takePhoto);
  await assert.rejects(workflow.save(async () => {
    owner = false;
    throw new Error('signed out');
  }), /signed out/);
  assert.deepEqual(removed, ['photo', 'photo.crop']);
});
