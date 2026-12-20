import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {generateClient} from '../../scripts/build-client.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const required=['index.js','client.js','cordis.patch.yml','README.md','IMPLEMENTATION.md','TEST_CATALOG.md','LICENSE','scripts/build-client.mjs','src/content.mjs','src/domain.mjs','src/locales.mjs','src/recommendation.mjs','src/storage.mjs','src/ui.js'];
assert.equal(manifest.license,'MIT','package license must be MIT');
assert.equal(manifest.repository?.url,'https://github.com/121212165/dsh-plugin-clarity.git','package repository must point to the published repo');
for(const file of required)assert.ok(manifest.files.some(entry=>file===entry||file.startsWith(`${entry}/`)),`package allowlist omits ${file}`);
assert.equal(fs.readFileSync(path.join(root,'client.js'),'utf8'),await generateClient(),'client artifact drifted from source');
const banned=/(^|\/)(?:\.env(?:\.[^/]*)?|\.npmrc|node_modules|\.git|\.npm-cache|coverage|profiles?|session-records?)(?:\/|$)/i;
const unsafeExt=/\.(?:sqlite|db|log|har|jsonl)$/i;
function walk(dir=''){
  for(const item of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
    if(item.name==='.git')continue;
    const rel=path.posix.join(dir,item.name);
    assert.doesNotMatch(rel,banned,`blocked private/build path: ${rel}`);
    if(item.isDirectory())walk(rel);
    else if(item.isFile())assert.doesNotMatch(rel,unsafeExt,`blocked user/local artifact: ${rel}`);
  }
}
walk();
console.log(`PASS static package allowlist: ${required.length} required files; no blocked secret/cache/user-data paths.`);
console.log('NOTE static manifest/content check only; run npm pack --dry-run --json to inspect the tarball file list.');
