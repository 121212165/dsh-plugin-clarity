import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const client=fs.readFileSync(path.join(root,'client.js'),'utf8');

test('header close button stays on one line in narrow panels',()=>{
  assert.match(client,/\.cl-head>button\{flex-shrink:0;white-space:nowrap\}/);
});

test('repository enforces LF checkout so generated client comparison survives Windows autocrlf',()=>{
  assert.match(fs.readFileSync(path.join(root,'.gitattributes'),'utf8'),/^\* text=auto eol=lf$/m);
});