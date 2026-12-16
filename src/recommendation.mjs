import { focusMap, methods, methodsById } from './content.mjs';

// Only explicit selections enter this function. It never accepts or reads record history.
export function recommend({focus,excludedIds=[],preferences={}}={}) {
  const excluded=new Set(Array.isArray(excludedIds)?excludedIds:[]);
  const candidates=methods.map(method=>method.id).filter(id=>!excluded.has(id))
    .filter(id=>preferences.sensoryPreference!=='external-only'||!['breathing','acceptance'].includes(id))
    .filter(id=>preferences.writingPreference!=='avoid'||!['unhooking','kindness','values'].includes(id));
  const desired=typeof focus==='string'?focusMap[focus]:undefined;
  const primary=desired?(candidates.includes(desired)?desired:candidates[0]??null):null;
  return {
    methodId:primary,
    reason:primary ? '根据你主动选择的关注方向、显式偏好和排除提供可选起点；这不是诊断或临床推荐。' : '当前没有符合显式选择的可选起点，可以只查看方法库或今天不练。',
    alternatives:primary?candidates.filter(id=>id!==primary&&methodsById[id]).slice(0,2):[],
    canSkip:true,
    basis:{focus:focus??null,preferences:{...preferences},excludedIds:[...excluded]},
  };
}
