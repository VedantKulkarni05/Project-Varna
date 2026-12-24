'use strict';

require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getScanPhotoUris } = require('../../src/storage/photos/scanPhotoUris.ts');

const root = 'file:///data/user/0/com.example.varna/files/';
const scan = { id: 'scan-1', imagePath: 'scans/scan-1/image.jpg', thumbnailPath: 'scans/scan-1/thumbnail.jpg' };

test('list thumbnails fall back to the saved photo for the same scan', () => {
  assert.deepEqual(getScanPhotoUris(root, scan, 'thumbnail'), [root + scan.thumbnailPath, root + scan.imagePath]);
  assert.deepEqual(getScanPhotoUris(root, scan, 'full'), [root + scan.imagePath, root + scan.thumbnailPath]);
});

test('rebuilds legacy photo paths against the current app directory', () => {
  const oldPath = 'file:///old/sandbox/documents/scans/scan-1/small.jpg';
  const [uri] = getScanPhotoUris(root, { ...scan, thumbnailPath: oldPath }, 'thumbnail');
  assert.equal(uri, root + 'scans/scan-1/small.jpg');
});

test('never resolves photo references into another scan folder or outside app storage', () => {
  const uris = getScanPhotoUris(root, {
    ...scan,
    thumbnailPath: 'scans/scan-1/../scan-2/thumbnail.jpg',
    imagePath: 'https://example.com/scans/scan-2/image.jpg',
  }, 'thumbnail');
  assert.deepEqual(uris, [root + scan.thumbnailPath, root + scan.imagePath]);
  assert.deepEqual(getScanPhotoUris(root, { ...scan, id: '../scan-2' }, 'thumbnail'), []);
  assert.deepEqual(getScanPhotoUris(null, scan, 'thumbnail'), []);
});

test('restored results show the placeholder without trying local folders', () => {
  assert.deepEqual(getScanPhotoUris(root, { ...scan, imagePath: '', thumbnailPath: '' }, 'full'), []);
});
