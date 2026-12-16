import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateClient } from '../../scripts/build-client.mjs';

test('actual client artifact exactly matches all current source modules',async()=>{
  const client=await readFile(new URL('../../client.js',import.meta.url),'utf8');
  assert.equal(client,await generateClient());
});
