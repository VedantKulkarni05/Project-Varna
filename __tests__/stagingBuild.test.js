'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const makeConfig = require('../app.config.js');
const { expo: config } = require('../app.json');
const { build } = require('../eas.json');

test('only the staging development profile selects the separate Android package and local trust plugin', () => {
  const keys = ['VARNA_STAGING', 'VARNA_HOST', 'VARNA_CLERK_PUBLISHABLE_KEY'];
  const previous = keys.map(key => process.env[key]);
  try {
    delete process.env.VARNA_STAGING;
    assert.equal(makeConfig({ config }), config);
    for (const profile of [build.development, build.preview, build.production]) {
      assert.equal(profile.env?.VARNA_STAGING, undefined);
    }
    assert.equal(build.staging.extends, 'development');
    assert.equal(build.development.developmentClient, true);
    process.env.VARNA_STAGING = build.staging.env.VARNA_STAGING;
    process.env.VARNA_HOST = '192.0.2.5';
    process.env.VARNA_CLERK_PUBLISHABLE_KEY = 'pk_test_fixture';
    const staging = makeConfig({ config });
    assert.equal(staging.android.package, config.android.package + '.staging');
    assert.ok(staging.plugins.includes('./staging/withLocalTrust.js'));
    assert.equal(staging.extra.syncStaging, true);
    assert.equal(staging.extra.syncUrl, 'https://192.0.2.5:8443');
    process.env.VARNA_CLERK_PUBLISHABLE_KEY = 'pk_live_fixture';
    assert.throws(() => makeConfig({ config }), /Clerk test/);
    process.env.VARNA_CLERK_PUBLISHABLE_KEY = 'pk_test_fixture';
    process.env.VARNA_HOST = '999.0.0.1';
    assert.throws(() => makeConfig({ config }), /IPv4/);
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
});

test('standalone preview requires an explicit HTTPS Render service and isolates demo installs', () => {
  const before = process.env;
  try {
    process.env = { ...build.preview.env };
    assert.equal(build.preview.android.buildType, 'apk');
    assert.equal(build.preview.developmentClient, false);
    assert.throws(() => makeConfig({ config }), /Select demo/);
    process.env.VARNA_SYNC_MODE = 'demo';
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
