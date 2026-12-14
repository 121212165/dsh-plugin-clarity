import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyState, parseStored, serializeState, addCheckin, addSession, deleteRecord, truncateText } from '../src/domain.mjs';
import { createStoragePort, loadState, saveState, clearPersisted } from '../src/storage.mjs';
import { methods } from '../src/content.mjs';
import { recommend } from '../src/recommendation.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check('client ModuleLoader contract', () => { assert.equal((client.match(/__ModuleLoader__\.load\(/g) || []).length, 1); assert.match(client, /require\(['"]react['"]\)/); assert.doesNotMatch(client, /fetch\(|XMLHttpRequest|ctx\.sessions|ctx\.conversation/); });
check('manifest contract', () => { assert.equal(manifest.dsh.client.platform, 'web'); assert.equal(manifest.dsh.client.immediately, true); assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation')); });
check('bad JSON never throws', () => { assert.equal(parseStored('{bad').ok, false); assert.equal(parseStored('null').ok, false); assert.equal(parseStored('{}').ok, false); });
check('legacy read is versioned', () => { const r = parseStored(JSON.stringify({checkins:[],sessions:[]}), { idFactory:()=> 'x', now:'2025-01-01T00:00:00.000Z' }); assert.equal(r.ok, true); assert.equal(r.value.schemaVersion, 2); });
check('unicode limit uses code points', () => assert.equal(truncateText('😀😀a', 2), '😀😀'));
check('domain records preserve nullable score and method id', () => { const a = addCheckin(emptyState(), {focus:'情绪波动', distress:null}, '2025-01-01T00:00:00.000Z', ()=>'one'); assert.equal(a.value.checkins[0].distress, null); const b = addSession(a.value,{methodId:'grounding',before:null,after:7,feedback:'neutral'},'2025-01-01T00:00:00.000Z',()=>'two'); assert.equal(b.value.sessions[0].methodId,'grounding'); });
check('recommendation is explicit and skippable', () => { const r = recommend({focus:'情绪波动'}); assert.equal(r.methodId,'grounding'); assert.equal(r.canSkip,true); assert.match(r.reason,/可选起点/); });
check('storage failures are explicit', () => { const p=createStoragePort({getItem(){throw new Error('read')},setItem(){throw new Error('write')},removeItem(){throw new Error('delete')}}); assert.equal(p.read().error.code,'READ_FAILED'); assert.equal(p.write('x').error.code,'WRITE_FAILED'); assert.equal(clearPersisted(p).error.code,'DELETE_FAILED'); });
check('clear verifies deletion', () => { const s=new Map([['dsh-plugin-clarity.v2','{}']]); const p=createStoragePort({getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v),removeItem:k=>s.delete(k)}); assert.equal(clearPersisted(p).ok,true); assert.equal(loadState(p).ok,true); });
check('delete missing is not success', () => { const r=deleteRecord(emptyState(),'sessions','missing'); assert.equal(r.error.code,'NOT_FOUND'); });
check('six content cards have boundaries', () => { assert.equal(methods.length,6); for(const m of methods){assert.ok(m.sourceRefs?.length&&m.stop&&m.alternative);assert.match(m.evidenceLabel,/简化改编/)} });
check('packed manifest files', () => { for(const f of ['index.js','client.js','cordis.patch.yml','README.md']) assert.ok(manifest.files.includes(f)); });
console.log(`PASS ${checks.length} manual checks`);
