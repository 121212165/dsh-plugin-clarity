import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
test('runtime client has no external data or model access', () => {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
  assert.doesNotMatch(source, /ctx\.sessions|ctx\.conversation|model|fetch\(|XMLHttpRequest/);
  assert.match(source, /不读取会话/);
  assert.match(source, /不会监测、识别风险/);
});
