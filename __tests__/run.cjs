/* global __dirname */
const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');

const files = readdirSync(__dirname, { recursive: true })
  .filter(name => name.endsWith('.test.js'))
  .sort()
  .map(name => join(__dirname, name));

if (!files.length) throw new Error('No mobile tests found');

const result = spawnSync(process.execPath, [
  '--no-warnings=MODULE_TYPELESS_PACKAGE_JSON',
  '--test',
  ...process.argv.slice(2),
  ...files,
], { stdio: 'inherit' });

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
