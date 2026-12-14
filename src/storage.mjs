import { emptyState, parseStored, serializeState, fail, ok } from './domain.mjs';

export function createStoragePort(storage = globalThis.localStorage, key = 'dsh-plugin-clarity.v2') {
  return {
    read() { try { return ok(storage.getItem(key)); } catch { return fail('READ_FAILED', '无法读取本地记录。', true); } },
    write(raw) { try { storage.setItem(key, raw); return ok(null); } catch { return fail('WRITE_FAILED', '无法保存本地记录；原内容和当前输入已保留。', true); } },
    remove() { try { storage.removeItem(key); return ok(null); } catch { return fail('DELETE_FAILED', '无法清除本地记录，请稍后重试。', true); } },
    key,
  };
}

export function loadState(port, options = {}) {
  const read = port.read();
  if (!read.ok) return read;
  const parsed = parseStored(read.value, options);
  if (!parsed.ok) return parsed;
  return ok(parsed.value, parsed.warnings);
}

export function saveState(port, state, limits) {
  const serial = serializeState(state, limits);
  if (!serial.ok) return serial;
  const written = port.write(serial.value);
  return written.ok ? ok(state, serial.warnings) : written;
}

export function clearPersisted(port) {
  const removed = port.remove();
  if (!removed.ok) return removed;
  const verify = port.read();
  if (!verify.ok) return fail('VERIFY_FAILED', '清除状态无法验证；请不要把记录视为已删除。', true);
  if (verify.value !== null) return fail('VERIFY_FAILED', '清除状态无法验证；记录可能仍然存在。', true);
  return ok(null);
}

export function ensurePort(storage = globalThis.localStorage, key = 'dsh-plugin-clarity.v2') {
  try { return createStoragePort(storage, key); } catch { return { read: () => fail('READ_FAILED', '浏览器本地存储不可用。'), write: () => fail('WRITE_FAILED', '浏览器本地存储不可用。'), remove: () => fail('DELETE_FAILED', '浏览器本地存储不可用。'), key }; }
}

export { emptyState };
