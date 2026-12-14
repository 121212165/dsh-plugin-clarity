import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoragePort, clearPersisted } from '../../src/storage.mjs';

test('quota and security errors remain explicit', () => {
  const port = createStoragePort({ getItem(){ throw new DOMException('denied','SecurityError'); }, setItem(){ throw new DOMException('quota','QuotaExceededError'); }, removeItem(){ throw new DOMException('denied','SecurityError'); } });
  assert.equal(port.read().error.code, 'READ_FAILED');
  assert.equal(port.write('x').error.code, 'WRITE_FAILED');
  assert.equal(clearPersisted(port).error.code, 'DELETE_FAILED');
});

test('clear detects a key that survives remove', () => {
  const port = createStoragePort({ getItem(){ return 'still here'; }, setItem(){}, removeItem(){} });
  assert.equal(clearPersisted(port).error.code, 'VERIFY_FAILED');
});
