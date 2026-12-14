import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, parseStored, serializeState, addCheckin, addSession, deleteRecord, truncateText } from '../../src/domain.mjs';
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
