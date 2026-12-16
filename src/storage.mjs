import { parseStored, serializeState, fail, ok } from './domain.mjs';

export const CURRENT_KEY = 'dsh-plugin-clarity.v2';
export const LEGACY_KEY = 'dsh-plugin-clarity.v1';

export function createStoragePort(storage, key = CURRENT_KEY, legacyKey = LEGACY_KEY) {
  const resolveStorage = () => storage ?? globalThis.localStorage;
  return {
    read(which = key) { try { return ok(resolveStorage().getItem(which)); } catch { return fail('READ_FAILED'); } },
    write(raw, which = key) { try { resolveStorage().setItem(which, raw); return ok(null); } catch { return fail('WRITE_FAILED'); } },
    remove(which = key) { try { resolveStorage().removeItem(which); return ok(null); } catch { return fail('DELETE_FAILED'); } },
    key, legacyKey, legacySource: null, snapshot: null,
  };
}

export function loadState(port, options = {}) {
  const current = port.read(port.key);
  if (!current.ok) return current;
  const legacy = port.read(port.legacyKey);
  if (!legacy.ok) return legacy;
  port.snapshot = { current: current.value, legacy: legacy.value };

  if (current.value !== null) return parseStored(current.value, options);
  if (legacy.value === null) return parseStored(null, options);
  const parsed = parseStored(legacy.value, options);
  if (!parsed.ok) return parsed;
  port.legacySource = legacy.value;
  return ok(parsed.value, [...parsed.warnings, 'LEGACY_SOURCE_RETAINED']);
}

function readSnapshot(port) {
  const current = port.read(port.key);
  if (!current.ok) return current;
  const legacy = port.read(port.legacyKey);
  if (!legacy.ok) return legacy;
  return ok({ current: current.value, legacy: legacy.value });
}

function sameSnapshot(a, b) {
  return a !== null && a !== undefined && a.current === b.current && a.legacy === b.legacy;
}

export function saveState(port, state, limits) {
  const serialized = serializeState(state, limits);
  if (!serialized.ok) return serialized;

  const observed = readSnapshot(port);
  if (!observed.ok) return observed;
  if (port.snapshot === null || port.snapshot === undefined) port.snapshot = observed.value;
  else if (!sameSnapshot(port.snapshot, observed.value)) return fail('CONFLICT', { state: 'unchanged', message: 'Storage changed since this panel loaded; reload before saving.' });

  if (port.legacySource !== null && port.legacySource !== undefined && observed.value.legacy !== port.legacySource) {
    return fail('CONFLICT', { state: 'unchanged', message: 'Legacy source changed since migration was loaded.' });
  }

  const written = port.write(serialized.value, port.key);
  if (!written.ok) return written;
  const verify = port.read(port.key);
  if (!verify.ok) return fail('STATE_UNKNOWN', { state: 'unknown', message: 'Write may have completed, but read-back failed.' });
  if (verify.value !== serialized.value) return fail('STATE_UNKNOWN', { state: 'unknown', message: 'Stored value differs from the requested value; no rollback was attempted.' });

  // Read-back is a best-effort verification, not an atomic compare-and-swap.
  port.snapshot = { current: serialized.value, legacy: observed.value.legacy };

  if (port.legacySource !== null && port.legacySource !== undefined) {
    const legacy = port.read(port.legacyKey);
    if (!legacy.ok || legacy.value !== port.legacySource) {
      return fail('MIGRATION_CLEANUP_FAILED', { state: 'current-written-legacy-retained', message: 'The v2 value is verified; the legacy key was retained because its value changed or could not be read.' });
    }
    const removed = port.remove(port.legacyKey);
    const confirm = port.read(port.legacyKey);
    if (!removed.ok || !confirm.ok || confirm.value !== null) {
      return fail('MIGRATION_CLEANUP_FAILED', { state: 'current-written-legacy-retained-or-unknown', message: 'The v2 value is verified, but legacy-key removal failed or could not be verified. No old value was restored.' });
    }
    port.legacySource = null;
    port.snapshot = { current: serialized.value, legacy: null };
  }
  return ok(state, serialized.warnings);
}

export function clearPersisted(port) {
  const observed = readSnapshot(port);
  if (!observed.ok) return observed;
  if (port.snapshot !== null && port.snapshot !== undefined && !sameSnapshot(port.snapshot, observed.value)) {
    return fail('CONFLICT', { state: 'unchanged', message: 'Storage changed since this panel loaded; clear was not started.' });
  }

  const keys = [port.key, port.legacyKey];
  const removedKeys = [];
  for (const key of keys) {
    const result = port.remove(key);
    if (!result.ok) {
      const remaining = readSnapshot(port);
      return fail('PARTIAL_CLEAR', {
        state: 'unknown',
        removedKeys,
        failedKey: key,
        remaining: remaining.ok ? remaining.value : null,
        message: 'Clear stopped after a deletion error. No removed value was restored; some data may remain.',
      });
    }
    removedKeys.push(key);
  }

  const verify = readSnapshot(port);
  if (!verify.ok || verify.value.current !== null || verify.value.legacy !== null) {
    return fail('PARTIAL_CLEAR', {
      state: 'unknown',
      removedKeys,
      remaining: verify.ok ? verify.value : null,
      message: 'Clear could not be verified. No old value was restored; data may remain or may have been rewritten concurrently.',
    });
  }

  port.snapshot = { current: null, legacy: null };
  port.legacySource = null;
  return ok(null);
}

export function ensurePort(storage, key = CURRENT_KEY, legacyKey = LEGACY_KEY) {
  return createStoragePort(storage, key, legacyKey);
}
