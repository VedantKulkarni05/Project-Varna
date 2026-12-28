'use strict';

const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');

for (const consumer of ['expo-router', '@react-navigation/core']) {
  test(`${consumer} can parse and stringify navigation query parameters`, () => {
    const requireFromConsumer = createRequire(require.resolve(`${consumer}/package.json`));
    const queryString = requireFromConsumer('query-string');

    const query = 'city=S%C3%A3o+Paulo&tag=first&tag=second&notes=A%2BB';
    const params = queryString.parse(query);

    assert.equal(params.city, 'São Paulo');
    assert.deepEqual(params.tag, ['first', 'second']);
    assert.equal(params.notes, 'A+B');
    assert.deepEqual(queryString.parse(queryString.stringify(params)), params);
  });
}
