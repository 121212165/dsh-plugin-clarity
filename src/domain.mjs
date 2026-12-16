import { methodsById } from './content.mjs';

export const SCHEMA_VERSION = 2;
export const LIMITS = Object.freeze({maxCheckins:90,maxSessions:90,maxTextChars:1000,maxBytes:200000});
export const FEEDBACK = ['helpful-enough','neutral','uncomfortable','not-a-fit','stopped-early','prefer-not-to-say'];
export const ok = (value, warnings=[]) => ({ok:true,value,warnings});
export const fail = (code,details) => ({ok:false,error:{code,...(details===undefined?{}:{details})}});
export const emptyState = (now=new Date().toISOString()) => ({schemaVersion:2,revision:0,updatedAt:now,settings:{preferences:{},excludedMethods:[]},checkins:[],sessions:[]});
export const truncateText = (value,max=LIMITS.maxTextChars) => typeof value === 'string' ? Array.from(value).slice(0,max).join('') : '';
export const score = value => typeof value === 'number' && Number.isFinite(value) && value>=0 && value<=10 ? value : null;
const object = value => value!==null && typeof value==='object' && !Array.isArray(value);
const date = value => typeof value==='string' && Number.isFinite(Date.parse(value));
const text = value => typeof value==='string';
const within = (value,max) => text(value) && Array.from(value).length<=max;
const nullableScore = value => value===null || (typeof value==='number' && score(value)!==null);
const exact = (value,keys) => Object.keys(value).every(key=>keys.includes(key));
const validMethodId = value => typeof value==='string' && Object.hasOwn(methodsById,value);
const validScoreInput = value => value===undefined || value===null || (typeof value==='number' && Number.isFinite(value) && value>=0 && value<=10);
const validPreferences = p => object(p) && exact(p,['sensoryPreference','writingPreference']) && (p.sensoryPreference===undefined || ['any','external-only'].includes(p.sensoryPreference)) && (p.writingPreference===undefined || ['any','avoid'].includes(p.writingPreference));
const validCheckin = c => object(c) && exact(c,['id','createdAt','focus','distress','energy','note']) && within(c.id,100) && c.id.length>0 && date(c.createdAt) && within(c.focus,100) && c.focus.length>0 && nullableScore(c.distress) && nullableScore(c.energy) && within(c.note,LIMITS.maxTextChars);
const validSession = s => object(s) && exact(s,['id','methodId','startedAt','completedAt','before','after','status','feedback','reflection']) && within(s.id,100) && s.id.length>0 && within(s.methodId,80) && validMethodId(s.methodId) && date(s.startedAt) && (s.completedAt===null || date(s.completedAt)) && nullableScore(s.before) && nullableScore(s.after) && ['completed','stopped'].includes(s.status) && (s.status!=='completed' || s.completedAt!==null) && (s.feedback===null || FEEDBACK.includes(s.feedback)) && within(s.reflection,LIMITS.maxTextChars);
export function validateState(s) {
  if (!object(s)) return fail('CORRUPT_DATA');
  if (s.schemaVersion!==2) return fail('UNKNOWN_VERSION');
  if (!exact(s,['schemaVersion','revision','updatedAt','settings','checkins','sessions']) || !Number.isSafeInteger(s.revision) || s.revision<0 || !date(s.updatedAt) || !object(s.settings) || !exact(s.settings,['preferences','excludedMethods']) || !validPreferences(s.settings.preferences) || !Array.isArray(s.settings.excludedMethods) || s.settings.excludedMethods.length>50 || !s.settings.excludedMethods.every(v=>within(v,80)&&v.length>0&&validMethodId(v)) || new Set(s.settings.excludedMethods).size!==s.settings.excludedMethods.length || !Array.isArray(s.checkins) || s.checkins.length>LIMITS.maxCheckins || !Array.isArray(s.sessions) || s.sessions.length>LIMITS.maxSessions || !s.checkins.every(validCheckin) || !s.sessions.every(validSession)) return fail('CORRUPT_DATA');
  for (const list of [s.checkins,s.sessions]) if (new Set(list.map(x=>x.id)).size!==list.length) return fail('CORRUPT_DATA');
  return ok(s);
}
export function parseStored(raw, options={}) {
  if (raw===null || raw===undefined) return ok(emptyState(options.now));
  if (typeof raw!=='string') return fail('CORRUPT_DATA');
  if (new TextEncoder().encode(raw).byteLength>LIMITS.maxBytes) return fail('STORAGE_TOO_LARGE');
  let s; try { s=JSON.parse(raw); } catch {return fail('CORRUPT_DATA');}
  if (!object(s)) return fail('CORRUPT_DATA');
  if (s.schemaVersion===2) return validateState(s);
  if (s.schemaVersion!==undefined && s.schemaVersion!==1) return fail('UNKNOWN_VERSION');
  // Supported v1 contract: arrays checkins/sessions, date timestamps, method title or id.
  if (!exact(s,['schemaVersion','checkins','sessions','settings','revision','updatedAt']) || !Array.isArray(s.checkins) || !Array.isArray(s.sessions)) return fail('CORRUPT_DATA');
  if ((s.revision!==undefined && (!Number.isSafeInteger(s.revision)||s.revision<0)) || (s.updatedAt!==undefined && !date(s.updatedAt))) return fail('CORRUPT_DATA');
  if (!s.checkins.every(c=>object(c)&&exact(c,['id','createdAt','date','focus','distress','mood','energy','note']))) return fail('CORRUPT_DATA');
  if (!s.sessions.every(x=>object(x)&&exact(x,['id','methodId','method','startedAt','date','completedAt','before','after','status','feedback','reflection','note']))) return fail('CORRUPT_DATA');
  const now=options.now ?? new Date().toISOString();
  const titleIds={'扎根当下':'grounding','与想法拉开距离':'unhooking','为感受留空间':'acceptance','为困难感受留空间':'acceptance','价值导向小行动':'values','自我友善':'kindness','舒适呼吸':'breathing'};
  const legacyScore = v => v===undefined ? null : v;
  const migrated={...emptyState(now),checkins:s.checkins.map((c,i)=>object(c)?{id:c.id??`legacy-checkin-${i}`,createdAt:c.createdAt??c.date,focus:c.focus,distress:legacyScore(c.distress===undefined?c.mood:c.distress),energy:legacyScore(c.energy),note:c.note??''}:c),sessions:s.sessions.map((x,i)=>object(x)?{id:x.id??`legacy-session-${i}`,methodId:x.methodId??(Object.hasOwn(titleIds,x.method)?titleIds[x.method]:x.method),startedAt:x.startedAt??x.date,completedAt:x.completedAt===undefined?(x.status==='stopped'?null:x.date??x.startedAt):x.completedAt,before:legacyScore(x.before),after:legacyScore(x.after),status:x.status??'completed',feedback:x.feedback??null,reflection:x.reflection??x.note??''}:x)};
  if (s.settings!==undefined) migrated.settings=s.settings;
  const result=validateState(migrated);
  return result.ok ? ok(result.value,['LEGACY_IN_MEMORY']) : result;
}
export function serializeState(state, limits=LIMITS) {
  const checked=validateState(state); if (!checked.ok) return checked;
  const raw=JSON.stringify(state);
  return new TextEncoder().encode(raw).byteLength>limits.maxBytes ? fail('STORAGE_TOO_LARGE') : ok(raw);
}
export function addCheckin(state,input,now=new Date().toISOString(),factory=()=>`${Date.now()}-${Math.random().toString(36).slice(2)}`) {
  if (!text(input?.focus) || !input.focus || !validScoreInput(input?.distress) || !validScoreInput(input?.energy)) return fail('INVALID_RECORD');
  const c={id:`checkin-${factory()}`,createdAt:now,focus:input.focus,distress:score(input.distress),energy:score(input.energy),note:truncateText(input.note)};
  const next={...state,revision:state.revision+1,updatedAt:now,checkins:[...state.checkins,c].slice(-LIMITS.maxCheckins)};
  return validateState(next);
}
export function addSession(state,input,now=new Date().toISOString(),factory=()=>`${Date.now()}-${Math.random().toString(36).slice(2)}`) {
  if (!input || !validScoreInput(input.before) || !validScoreInput(input.after)) return fail('INVALID_RECORD');
  const s={id:`session-${factory()}`,methodId:input?.methodId,startedAt:input?.startedAt??now,completedAt:input?.status==='stopped'?null:now,before:score(input?.before),after:score(input?.after),status:input?.status??'completed',feedback:input?.feedback??null,reflection:truncateText(input?.reflection)};
  const next={...state,revision:state.revision+1,updatedAt:now,sessions:[...state.sessions,s].slice(-LIMITS.maxSessions)};
  return validateState(next);
}
export function deleteRecord(state,collection,id,now=new Date().toISOString()) {
  if (!['checkins','sessions'].includes(collection)) return fail('INVALID_RECORD');
  if (!state[collection].some(x=>x.id===id)) return fail('NOT_FOUND');
  return validateState({...state,revision:state.revision+1,updatedAt:now,[collection]:state[collection].filter(x=>x.id!==id)});
}
export const clearState = (_state,now) => ok(emptyState(now));
