import { focusMap, methods, methodsById } from './content.mjs';

const fallbackIds = methods.map(method => method.id);

export function recommend({ focus, excludedIds = [], preferences = {} } = {}) {
  const excluded = new Set(Array.isArray(excludedIds) ? excludedIds : []);
  const primaryId = focusMap[focus] ?? fallbackIds[0];
  const candidates = fallbackIds.filter(id => !excluded.has(id));
  const primary = excluded.has(primaryId) ? candidates[0] : primaryId;
  const alternatives = candidates.filter(id => id !== primary).slice(0, 2);

  if (!primary || !methodsById[primary]) {
    return {
      methodId: null,
      reason: '当前没有符合你显式选择的可选起点，可以只查看方法库或今天不练。',
      alternatives: [],
      canSkip: true,
      basis: { focus: focus ?? null, preferences, excludedIds: [...excluded] },
    };
  }

  const preferred = [];
  if (preferences.sensoryPreference === 'external-only' && primary === 'acceptance') preferred.push('grounding');
  if (preferences.writingPreference === 'avoid' && ['unhooking', 'kindness'].includes(primary)) preferred.push('grounding');

  const orderedAlternatives = [...preferred, ...alternatives]
    .filter((id, index, array) => id !== primary && !excluded.has(id) && methodsById[id] && array.indexOf(id) === index)
    .slice(0, 2);

  return {
    methodId: primary,
    reason: primary === primaryId
      ? `根据你主动选择的“${focus || '当前关注方向'}”提供一个可选起点；这不是诊断或临床推荐。`
      : `原可选起点被你标记为暂不适合，因此展示另一个可选方法；这不是诊断或临床推荐。`,
    alternatives: orderedAlternatives,
    canSkip: true,
    basis: { focus: focus ?? null, preferences, excludedIds: [...excluded] },
  };
}
