import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, parseStored, serializeState, addCheckin, addSession, deleteRecord, truncateText, validateState, LIMITS } from '../../src/domain.mjs';
import { createStoragePort, loadState, saveState, clearPersisted } from '../../src/storage.mjs';
import { recommend } from '../../src/recommendation.mjs';

test('invalid stored JSON never throws', () => {
  assert.equal(parseStored('{bad').ok, false);
  assert.equal(parseStored('null').ok, false);
  assert.equal(parseStored('{}').ok, false);
});

test('legacy state can be read without overwriting raw data', () => {
  const result = parseStored(JSON.stringify({ checkins: [], sessions: [] }), { idFactory: () => 'x', now: '2025-01-01T00:00:00.000Z' });
  assert.equal(result.ok, true);
  assert.equal(result.value.schemaVersion, 2);
  assert.ok(result.warnings.length > 0);
});

test('unicode text is limited by code points', () => {
  assert.equal(truncateText('😀😀a', 2), '😀😀');
});

test('domain records use stable method ids and explicit nullable scores', () => {
  const state = emptyState('2025-01-01T00:00:00.000Z');
  const result = addCheckin(state, { focus: '情绪波动', distress: null }, '2025-01-01T00:00:00.000Z', () => 'one');
  assert.equal(result.ok, true);
  assert.equal(result.value.checkins[0].distress, null);
  const session = addSession(result.value, { methodId: 'grounding', before: null, after: 7, feedback: 'neutral' }, '2025-01-01T00:00:00.000Z', () => 'two');
  assert.equal(session.value.sessions[0].methodId, 'grounding');
});

test('legacy migration recognizes the former acceptance card title alias',()=>{
  const legacy={checkins:[],sessions:[{id:'legacy-acceptance',method:'为感受留空间',date:'2024-05-01T12:00:00.000Z'}]};
  const result=parseStored(JSON.stringify(legacy),{now:'2025-01-01T00:00:00.000Z'});
  assert.equal(result.ok,true);
  assert.equal(result.value.sessions[0].methodId,'acceptance');
  assert.equal(result.value.sessions[0].id,'legacy-acceptance');
});

test('add APIs reject invalid scores while preserving zero and explicit skips',()=>{
  const state=emptyState('2025-01-01T00:00:00.000Z');
  for(const value of [11,-1,'0',NaN,Infinity]){
    assert.equal(addCheckin(state,{focus:'focus',distress:value},'2025-01-01T00:00:00.000Z',()=>`bad-checkin-${String(value)}`).error.code,'INVALID_RECORD');
    assert.equal(addSession(state,{methodId:'grounding',before:value},'2025-01-01T00:00:00.000Z',()=>`bad-session-${String(value)}`).error.code,'INVALID_RECORD');
  }
  const checkin=addCheckin(state,{focus:'focus',distress:0,energy:null,note:undefined},'2025-01-01T00:00:00.000Z',()=> 'valid-checkin');
  assert.equal(checkin.ok,true);
  assert.equal(checkin.value.checkins[0].distress,0);
  assert.equal(checkin.value.checkins[0].energy,null);
  const session=addSession(state,{methodId:'grounding',before:null,after:0,feedback:undefined},'2025-01-01T00:00:00.000Z',()=> 'valid-session');
  assert.equal(session.ok,true);
  assert.equal(session.value.sessions[0].before,null);
  assert.equal(session.value.sessions[0].after,0);
});

test('state validation rejects inherited prototype names as method IDs',()=>{
  const state=emptyState('2025-01-01T00:00:00.000Z');
  for(const methodId of ['constructor','toString']){
    assert.equal(validateState({...state,settings:{...state.settings,excludedMethods:[methodId]}}).error.code,'CORRUPT_DATA');
    const session={id:`bad-${methodId}`,methodId,startedAt:'2025-01-01T00:00:00.000Z',completedAt:'2025-01-01T00:00:00.000Z',before:null,after:null,status:'completed',feedback:null,reflection:''};
    assert.equal(validateState({...state,sessions:[session]}).error.code,'CORRUPT_DATA');
  }
});
test('recommendation is explicit and skippable', () => {
  const result = recommend({ focus: '情绪波动' });
  assert.equal(result.methodId, 'grounding');
  assert.equal(result.canSkip, true);
  assert.match(result.reason, /可选起点/);
  assert.ok(result.alternatives.length > 0);
});

test('storage failure is returned and does not mutate state', () => {
  const state = emptyState();
  const storage = { getItem(){ return null; }, setItem(){ throw new Error('quota'); }, removeItem(){ throw new Error('denied'); } };
  const port = createStoragePort(storage);
  assert.equal(saveState(port, state).ok, false);
  assert.equal(clearPersisted(port).ok, false);
});

test('clear verifies the key is gone', () => {
  const store = new Map([['dsh-plugin-clarity.v2', '{}']]);
  const port = createStoragePort({ getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k) });
  assert.equal(clearPersisted(port).ok, true);
  assert.equal(loadState(port).ok, true);
});

test('delete returns not found instead of silently changing state', () => {
  const result = deleteRecord(emptyState(), 'sessions', 'missing');
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'NOT_FOUND');
});

test('strict v2 validation rejects unknown fields, malformed entries and oversized history',()=>{
  const state=emptyState('2025-01-01T00:00:00.000Z');
  assert.equal(validateState({...state,extra:'unknown'}).error.code,'CORRUPT_DATA');
  assert.equal(validateState({...state,checkins:[null]}).error.code,'CORRUPT_DATA');
  assert.equal(validateState({...state,settings:{...state.settings,excludedMethods:['unknown']}}).error.code,'CORRUPT_DATA');
  const sessionState=addSession(state,{methodId:'grounding'},'2025-01-01T00:00:00.000Z',()=> 'id').value;
  assert.equal(validateState({...sessionState,sessions:[{...sessionState.sessions[0],methodId:'unknown'}]}).error.code,'CORRUPT_DATA');
  assert.equal(validateState({...state,checkins:Array.from({length:91},(_,i)=>({id:String(i),createdAt:'2025-01-01T00:00:00.000Z',focus:'x',distress:null,energy:null,note:''}))}).error.code,'CORRUPT_DATA');
  assert.equal(parseStored('x'.repeat(LIMITS.maxBytes+1)).error.code,'STORAGE_TOO_LARGE');
});

test('records cap history, truncate by code point and preserve zero distinct from null',()=>{
  let state=emptyState('2025-01-01T00:00:00.000Z');
  for(let i=0;i<95;i++){
    const result=addCheckin(state,{focus:'focus',distress:0,note:'😀'.repeat(1001)},'2025-01-01T00:00:00.000Z',()=>String(i));
    assert.equal(result.ok,true);state=result.value;
  }
  assert.equal(state.checkins.length,90);
  assert.equal(state.checkins[0].distress,0);
  assert.equal(Array.from(state.checkins[0].note).length,1000);
  const stopped=addSession(state,{methodId:'grounding',status:'stopped',before:null,after:null,feedback:'stopped-early'},'2025-01-01T00:00:00.000Z',()=> 'stop');
  assert.equal(stopped.value.sessions[0].completedAt,null);
  assert.equal(stopped.value.sessions[0].after,null);
});

test('migration cleanup failure retains verified v2 and untouched legacy bytes',()=>{
  const raw=JSON.stringify({checkins:[],sessions:[]});
  const store=new Map([['dsh-plugin-clarity.v1',raw]]);
  const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>{if(key==='dsh-plugin-clarity.v1')throw new Error('denied');store.delete(key);}};
  const port=createStoragePort(storage),loaded=loadState(port);
  assert.equal(loaded.ok,true);assert.equal(port.legacySource,raw);
  const changed=addCheckin(loaded.value,{focus:'focus'},'2025-01-01T00:00:00.000Z',()=> 'x');
  const saved=saveState(port,changed.value);
  assert.equal(saved.ok,false);
  assert.equal(saved.error.code,'MIGRATION_CLEANUP_FAILED');
  assert.equal(saved.error.details?.state,'current-written-legacy-retained-or-unknown');
  assert.equal(store.get('dsh-plugin-clarity.v1'),raw,'legacy source remains intact when cleanup fails');
  assert.ok(store.has('dsh-plugin-clarity.v2'),'verified migration output must not be rolled back');
  assert.equal(store.get('dsh-plugin-clarity.v2'),serializeState(changed.value).value,'the verified v2 bytes must remain untouched');
  assert.equal(parseStored(store.get('dsh-plugin-clarity.v2')).ok,true);
  assert.equal(JSON.parse(store.get('dsh-plugin-clarity.v2')).checkins[0].id,'checkin-x');
});

test('preferences and exclusions affect only explicit recommendation choices',()=>{
  assert.equal(recommend({}).methodId,null);
  assert.deepEqual(recommend({}).alternatives,[]);
  assert.equal(recommend({focus:'情绪波动'}).methodId,'grounding');
  assert.equal(recommend({focus:'情绪波动',excludedIds:['grounding']}).methodId,'unhooking');
  assert.equal(recommend({focus:'情绪波动',excludedIds:['grounding'],preferences:{writingPreference:'avoid'}}).methodId,'acceptance');
  assert.equal(recommend({focus:'情绪波动',excludedIds:['grounding','unhooking','acceptance','values','kindness','breathing']}).methodId,null);
});
