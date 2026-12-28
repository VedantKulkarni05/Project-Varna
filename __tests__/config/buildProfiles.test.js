'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const makeConfig = require('../../app.config.js');
const { expo: config } = require('../../app.json');
const { build } = require('../../eas.json');

test('development and production use the regular app without local trust settings', () => {
  const before = process.env;
  try {
    assert.equal(build.staging, undefined);
    assert.equal(build.development.developmentClient, true);
    assert.equal(build.production.android.buildType, 'app-bundle');
    for (const profile of [build.development, build.production]) {
      process.env = { ...profile.env, VARNA_STAGING: '1' };
      assert.equal(makeConfig({ config }), config);
      assert.equal(config.extra?.syncStaging, undefined);
      assert.doesNotMatch(JSON.stringify(config.plugins), /withLocalTrust/);
    }
  } finally {
    process.env = before;
  }
});

test('standalone preview requires an explicit HTTPS Render service and isolates demo installs', () => {
  const before = process.env;
  try {
    process.env = { ...build.preview.env };
    assert.equal(build.preview.android.buildType, 'apk');
    assert.equal(build.preview.developmentClient, false);
    // EAS resolves the project ID from the profile before fetching hosted variables.
    const initial = makeConfig({ config });
    assert.equal(initial.extra.eas.projectId, config.extra.eas.projectId);
    assert.equal(initial.android.package, config.android.package);
    assert.equal(initial.extra.syncMode, 'preview');
    assert.equal(initial.extra.syncUrl, 'https://varna-sync.onrender.com');
    delete process.env.VARNA_SYNC_MODE;
    assert.throws(() => makeConfig({ config }), /Select demo/);
    process.env.VARNA_SYNC_MODE = 'demo';
    delete process.env.VARNA_API_URL;
    assert.throws(() => makeConfig({ config }), /Render/);
    for (const invalid of ['http://test.onrender.com', 'https://test.onrender.com.evil.com', 'https://localhost']) {
      process.env.VARNA_API_URL = invalid;
      assert.throws(() => makeConfig({ config }), /Render/);
    }
    process.env.VARNA_API_URL = 'https://varna-test.onrender.com';
    const demo = makeConfig({ config });
    assert.equal(demo.android.package, config.android.package + '.demo');
    assert.equal(demo.extra.syncMode, 'demo');
    process.env.VARNA_SYNC_MODE = 'preview';
    const preview = makeConfig({ config });
    assert.equal(preview.android.package, config.android.package);
    assert.equal(preview.extra.syncMode, 'preview');
    assert.equal(preview.extra.syncUrl, process.env.VARNA_API_URL);
    assert.equal(preview.extra.syncStaging, undefined);
    assert.deepEqual(preview.plugins, config.plugins);
  } finally {
    process.env = before;
  }
});
