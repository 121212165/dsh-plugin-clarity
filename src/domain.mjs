export const SCHEMA_VERSION = 2;
export const LIMITS = Object.freeze({ maxCheckins: 90, maxSessions: 90, maxTextChars: 1000, maxBytes: 200_000 });

const ok = (value, warnings = []) => ({ ok: true, value, warnings });
const fail = (code, message, retryable = false, details = undefined) => ({ ok: false, error: { code, message, retryable, ...(details ? { details } : {}) } });

export function emptyState(now = new Date().toISOString()) {
  return { schemaVersion: SCHEMA_VERSION, revision: 0, updatedAt: now, settings: { preferences: {}, excludedMethods: [] }, checkins: [], sessions: [] };
}

export function truncateText(value, maxChars = LIMITS.maxTextChars) {
  if (typeof value !== 'string') return '';
  return Array.from(value).slice(0, maxChars).join('');
}

function validIso(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function score(value) { return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10) ? value : null; }
function id(value, fallback) { return typeof value === 'string' && value.trim() ? value.trim() : fallback(); }
function defaultId(prefix, factory) { return `${prefix}-${factory()}`; }

function normalizeCheckin(item, factory, warnings) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) { warnings.push('dropped invalid check-in'); return null; }
  const createdAt = validIso(item.createdAt ?? item.date) ? (item.createdAt ?? item.date) : new Date().toISOString();
  const focus = typeof item.focus === 'string' ? truncateText(item.focus, 80) : '';
  if (!focus) { warnings.push('dropped check-in without focus'); return null; }
  const mood = score(item.distress ?? item.mood);
  const energy = score(item.energy);
  return { id: id(item.id, () => defaultId('checkin', factory)), createdAt, focus, distress: mood, energy, note: truncateText(item.note) };
}

function normalizeSession(item, factory, warnings) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) { warnings.push('dropped invalid session'); return null; }
  const methodId = typeof item.methodId === 'string' ? item.methodId.trim() : '';
  if (!methodId) { warnings.push('dropped session without methodId'); return null; }
  const startedAt = validIso(item.startedAt ?? item.date) ? (item.startedAt ?? item.date) : new Date().toISOString();
  const completedAt = item.completedAt === null || item.completedAt === undefined || validIso(item.completedAt) ? (item.completedAt ?? null) : null;
  const validFeedback = ['helpful-enough','neutral','uncomfortable','not-a-fit','stopped-early','prefer-not-to-say'];
  const feedback = validFeedback.includes(item.feedback) ? item.feedback : null;
  return { id: id(item.id, () => defaultId('session', factory)), methodId, startedAt, completedAt, before: score(item.before), after: score(item.after), status: item.status === 'stopped' ? 'stopped' : 'completed', feedback, reflection: truncateText(item.reflection ?? item.note) };
}

export function validateState(value, limits = LIMITS, factory = () => Math.random().toString(36).slice(2)) {
  const warnings = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('CORRUPT_DATA', '保存的记录格式无效，已使用空记录；原始数据未覆盖。');
  if (value.schemaVersion !== SCHEMA_VERSION) return fail('UNKNOWN_VERSION', '记录版本无法识别，未覆盖原始数据。');
  const settings = value.settings && typeof value.settings === 'object' ? value.settings : { preferences: {}, excludedMethods: [] };
  const checkins = Array.isArray(value.checkins) ? value.checkins.slice(-limits.maxCheckins).map(item => normalizeCheckin(item, factory, warnings)).filter(Boolean) : [];
  const sessions = Array.isArray(value.sessions) ? value.sessions.slice(-limits.maxSessions).map(item => normalizeSession(item, factory, warnings)).filter(Boolean) : [];
  if (!Array.isArray(value.checkins) || !Array.isArray(value.sessions)) warnings.push('invalid history arrays were reset');
  const excludedMethods = Array.isArray(settings.excludedMethods) ? settings.excludedMethods.filter(x => typeof x === 'string').slice(0, 50) : [];
  const preferences = settings.preferences && typeof settings.preferences === 'object' ? settings.preferences : {};
  return ok({ schemaVersion: SCHEMA_VERSION, revision: Number.isInteger(value.revision) && value.revision >= 0 ? value.revision : 0, updatedAt: validIso(value.updatedAt) ? value.updatedAt : new Date().toISOString(), settings: { preferences, excludedMethods }, checkins, sessions }, warnings);
}

export function parseStored(raw, options = {}) {
  const factory = options.idFactory ?? (() => Math.random().toString(36).slice(2));
  if (raw === null || raw === undefined || raw === '') return ok(emptyState(options.now), []);
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return fail('CORRUPT_DATA', '保存的记录无法读取，原始数据未覆盖。'); }
  if (parsed?.schemaVersion === SCHEMA_VERSION) return validateState(parsed, options.limits ?? LIMITS, factory);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.schemaVersion === undefined && ('checkins' in parsed || 'sessions' in parsed)) {
    const migrated = { ...parsed, schemaVersion: SCHEMA_VERSION, settings: parsed.settings ?? { preferences: {}, excludedMethods: [] }, revision: 0, updatedAt: parsed.updatedAt ?? options.now ?? new Date().toISOString() };
    const result = validateState(migrated, options.limits ?? LIMITS, factory);
    if (result.ok) result.warnings.unshift('旧版本记录已在内存中兼容读取，保存成功后才完成迁移');
    return result;
  }
  return fail('UNKNOWN_VERSION', '记录版本无法识别，原始数据未覆盖。');
}

export function serializeState(state, limits = LIMITS) {
  const checked = validateState(state, limits, () => 'serialize');
  if (!checked.ok) return checked;
  const raw = JSON.stringify(checked.value);
  if (new TextEncoder().encode(raw).byteLength > limits.maxBytes) return fail('STORAGE_TOO_LARGE', '记录超过本地保存上限，请先删除部分记录。', true);
  return ok(raw, checked.warnings);
}

export function addCheckin(state, input, now = new Date().toISOString(), factory = () => Math.random().toString(36).slice(2), limits = LIMITS) {
  const checkin = normalizeCheckin({ ...input, id: input?.id ?? defaultId('checkin', factory), createdAt: now }, factory, []);
  if (!checkin) return fail('INVALID_RECORD', '签到内容不完整。');
  return ok({ ...state, revision: state.revision + 1, updatedAt: now, checkins: [...state.checkins, checkin].slice(-limits.maxCheckins) });
}

export function addSession(state, input, now = new Date().toISOString(), factory = () => Math.random().toString(36).slice(2), limits = LIMITS) {
  const session = normalizeSession({ ...input, id: input?.id ?? defaultId('session', factory), startedAt: input?.startedAt ?? now, completedAt: input?.completedAt ?? now }, factory, []);
  if (!session) return fail('INVALID_RECORD', '练习记录不完整。');
  return ok({ ...state, revision: state.revision + 1, updatedAt: now, sessions: [...state.sessions, session].slice(-limits.maxSessions) });
}

export function deleteRecord(state, collection, recordId, now = new Date().toISOString()) {
  if (!['checkins', 'sessions'].includes(collection)) return fail('INVALID_RECORD', '记录类型无效。');
  const next = state[collection].filter(item => item.id !== recordId);
  if (next.length === state[collection].length) return fail('NOT_FOUND', '记录不存在。');
  return ok({ ...state, revision: state.revision + 1, updatedAt: now, [collection]: next });
}
export function clearState(state, now = new Date().toISOString()) { return ok({ ...emptyState(now), revision: state.revision + 1 }); }
export { ok, fail };
