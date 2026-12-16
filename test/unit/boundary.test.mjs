import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
test('generated runtime stays within approved client boundaries and verified themes',()=>{
  const source=fs.readFileSync(path.join(root,'client.js'),'utf8');
  assert.doesNotMatch(source,/ctx\.(?:sessions|conversation)\b|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon\s*\(/);
  assert.match(source,/id: 'dsh-plugin-clarity'/);
  assert.match(source,/require\('react'\)/);
  assert.match(source,/dsh-plugin-clarity\.v2/);
  assert.match(source,/No conversations are read and no AI is used/);
  assert.doesNotMatch(source,/#[0-9a-f]{3,8}\b|rgba?\(/i);
  const aliases=[...new Set(source.match(/--dsw-alias-[\w-]+/g)??[])].sort();
  assert.deepEqual(aliases,['--dsw-alias-bg-base','--dsw-alias-bg-layer-1','--dsw-alias-border-l1','--dsw-alias-brand-primary','--dsw-alias-label-primary','--dsw-alias-label-secondary']);
});
