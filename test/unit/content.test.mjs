import test from 'node:test';
import assert from 'node:assert/strict';
import { methods } from '../../src/content.mjs';

test('MVP has exactly six source-labelled methods', () => {
  assert.equal(methods.length, 6);
  for (const method of methods) {
    assert.ok(method.id && method.source && method.url && method.stop && method.alternative);
    assert.match(method.evidenceLabel, /简化改编/);
  }
});
