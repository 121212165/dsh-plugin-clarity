// Bundled after domain, storage, content, recommendation and locales. React is host-owned.
function createUI(React) {
  const {createElement:h,useState,useMemo,useRef,useEffect,useCallback}=React;
  const css=`
.cl-trigger,.cl-panel{font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base)}
.cl-trigger,.cl-panel button{font:inherit;cursor:pointer;min-height:44px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.cl-trigger:focus-visible,.cl-panel :focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.cl-trigger:disabled,.cl-panel button:disabled{cursor:default}
.cl-panel::backdrop{background:color-mix(in srgb,var(--dsw-alias-bg-base) 75%,transparent)}
.cl-panel{position:fixed;inset:0 0 0 auto;margin:0 0 0 auto;padding:0;max-width:100vw;width:min(32rem,100vw);height:100dvh;max-height:100dvh;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);box-sizing:border-box}
.cl-head{display:flex;align-items:start;gap:12px;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.cl-head>button{flex-shrink:0;white-space:nowrap}
.cl-head h1{font-size:1rem;margin:0}.cl-head p{font-size:.8rem;margin:6px 0;color:var(--dsw-alias-label-secondary)}
.cl-nav{display:flex;gap:8px;overflow:auto;padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-shrink:0}.cl-nav button{white-space:nowrap}
.cl-panel button[aria-pressed="true"],.cl-nav button[aria-current]{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-label-secondary)}
.cl-body{padding:12px 16px calc(20px + env(safe-area-inset-bottom));overflow:auto;flex:1;min-height:0;overflow-wrap:anywhere}
.cl-body h2{font-size:1.3rem}.cl-body h3{font-size:1rem}.cl-muted,.cl-small{color:var(--dsw-alias-label-secondary);line-height:1.7}.cl-small{font-size:.85rem}
.cl-card,.cl-banner,.cl-status{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);padding:12px;border-radius:10px;margin:12px 0;line-height:1.6}
.cl-row{display:flex;gap:8px;flex-wrap:wrap}.cl-field{display:block;margin:12px 0 6px}.cl-text{box-sizing:border-box;width:100%;min-height:80px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);padding:10px;font:inherit;resize:vertical}
.cl-range{width:100%;min-height:44px;accent-color:var(--dsw-alias-brand-primary)}.cl-panel a{color:var(--dsw-alias-label-primary);text-decoration:underline;display:inline-block;min-height:44px;padding:8px 0;box-sizing:border-box}
.cl-full{width:100%;margin-top:8px}.cl-list{padding-left:22px}.cl-body fieldset{border:1px solid var(--dsw-alias-border-l1);min-width:0;margin:12px 0}
@media(max-width:360px){.cl-head,.cl-body{padding-left:10px;padding-right:10px}.cl-nav{padding:8px}}
`;
  const translate=(t,key,vars={})=>{
    const translated=t?.(key);
    const value=typeof translated==='string' && translated!==key ? translated : dictionaries.zh[key]??key;
    return value.replace(/\{(\w+)\}/g,(_,name)=>String(vars[name]??`{${name}}`));
  };
  const focuses=[['情绪波动','focus.emotion'],['反复想','focus.thoughts'],['行动启动','focus.action'],['自我关系','focus.self'],['关系沟通','focus.relationships'],['压力与节律','focus.stress']];
  function FocusDialog({children,close}) {
    const rootRef=useRef(null);
    useEffect(()=>{
      const previous=document.activeElement,oldOverflow=document.body.style.overflow,root=rootRef.current;
      if(root && !root.open)root.showModal();
      document.body.style.overflow='hidden';
      const focusables=()=>root?[...root.querySelectorAll('button,input,textarea,select,a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.disabled && !el.hidden && el.getClientRects().length>0):[];
      const frame=requestAnimationFrame(()=>{(focusables()[0]??root)?.focus();});
      const keydown=event=>{
        if(event.isComposing || event.defaultPrevented)return;
        if(event.key==='Escape' && !event.altKey && !event.ctrlKey && !event.metaKey){event.preventDefault();event.stopPropagation();close();return;}
        if(event.key!=='Tab')return;
        const list=focusables(),first=list[0],last=list[list.length-1],active=document.activeElement;
        if(!first){event.preventDefault();root?.focus();return;}
        if(event.shiftKey&&(active===first||!root.contains(active))){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&(active===last||!root.contains(active))){event.preventDefault();first.focus();}
      };
      const focusin=event=>{if(root && !root.contains(event.target))(focusables()[0]??root).focus();};
      document.addEventListener('keydown',keydown,true);
      document.addEventListener('focusin',focusin,true);
      return ()=>{
        cancelAnimationFrame(frame);
        document.removeEventListener('keydown',keydown,true);document.removeEventListener('focusin',focusin,true);
        if(root?.open)root.close();
        document.body.style.overflow=oldOverflow;
        if(previous?.isConnected)previous.focus();
      };
    },[close]);
    return h('dialog',{ref:rootRef,className:'cl-panel',role:'dialog','aria-modal':true,'aria-labelledby':'cl-dialog-title','aria-describedby':'cl-dialog-description',tabIndex:-1,onCancel:event=>{event.preventDefault();close();}},children);
  }
  function App({close,t}) {
    const port=useMemo(()=>ensurePort(),[]);
    const initial=useMemo(()=>loadState(port),[port]);
    const [data,setData]=useState(()=>initial.ok?initial.value:emptyState());
    const [blocked,setBlocked]=useState(!initial.ok),[tab,setTab]=useState('home');
    const [focus,setFocus]=useState(''),[note,setNote]=useState('');
    const [preferences,setPreferences]=useState(()=>data.settings.preferences);
    const [activeId,setActiveId]=useState(null),[phase,setPhase]=useState('idle'),[step,setStep]=useState(0),[startedAt,setStartedAt]=useState(null);
    const [before,setBefore]=useState(null),[after,setAfter]=useState(null),[feedback,setFeedback]=useState(null),[reflection,setReflection]=useState('');
    const [status,setStatus]=useState(!initial.ok?'blocked':initial.warnings.length?'loadedWarning':'');
    const tr=(key,vars)=>translate(t,key,vars);
    const active=methodsById[activeId];
    const card=(method,field)=>tr(`card.${method.id}.${field}`);
    const result=useMemo(()=>focus?recommend({focus,preferences,excludedIds:data.settings.excludedMethods}):{methodId:null,alternatives:[]},[focus,preferences,data.settings.excludedMethods]);
    const dirty=Boolean(note||activeId||reflection||focus||JSON.stringify(preferences)!==JSON.stringify(data.settings.preferences));
    const closeRef=useRef(null);
    closeRef.current=()=>{if(!dirty||window.confirm(tr('confirm.close')))close();};
    const requestClose=useCallback(()=>closeRef.current(),[]);
    const commit=(next,onSuccess)=>{
      if(blocked){setStatus('blocked');return false;}
      if(!next.ok){setStatus('failed');return false;}
      const written=saveState(port,next.value);
      if(!written.ok){setStatus('failed');return false;}
      setData(next.value);setStatus('saved');onSuccess?.();return true;
    };
    const reset=()=>{setActiveId(null);setPhase('idle');setStep(0);setStartedAt(null);setBefore(null);setAfter(null);setFeedback(null);setReflection('');};
    const start=method=>{reset();setActiveId(method.id);setPhase('boundary');setTab('practice');};
    const finish=stopped=>{
      if(!active || phase==='boundary' || phase==='idle')return;
      commit(addSession(data,{methodId:active.id,startedAt,before,after:stopped?null:after,status:stopped?'stopped':'completed',feedback,reflection}),()=>{reset();setTab('review');});
    };
    const toggleExcluded=method=>{
      const excluded=new Set(data.settings.excludedMethods);
      if(excluded.has(method.id))excluded.delete(method.id);else excluded.add(method.id);
      commit(validateState({...data,revision:data.revision+1,updatedAt:new Date().toISOString(),settings:{...data.settings,excludedMethods:[...excluded]}}));
    };
    const clear=()=>{
      if(!window.confirm(tr('confirm.clear')))return;
      const removed=clearPersisted(port);
      if(!removed.ok){setStatus('clearFailed');return;}
      port.legacySource=null;setData(emptyState());setPreferences({});setBlocked(false);setNote('');setFocus('');reset();setStatus('cleared');
    };
    const button=(key,onClick,props={})=>h('button',{type:'button',onClick,...props},tr(key));
    const range=(key,value,setter,id)=>h('div',null,
      h('label',{className:'cl-field',htmlFor:id},tr(key)),
      h('p',{className:'cl-small',id:`${id}-description`},tr('rating.anchors')),
      h('input',{type:'range',id,className:'cl-range',min:0,max:10,step:1,value:value??5,'aria-label':tr(key),'aria-describedby':`${id}-description`,'aria-valuemin':0,'aria-valuemax':10,'aria-valuenow':value??5,'aria-valuetext':value===null?tr('rating.empty'):`${value}/10`,onChange:event=>setter(Number(event.target.value))}),
      h('div',{className:'cl-small'},value===null?tr('rating.empty'):`${value}/10`),button('rating.clear',()=>setter(null)));
    const source=method=>h('div',null,...method.sourceRefs.map(ref=>h('a',{key:ref.id,href:ref.url,target:'_blank',rel:'noopener noreferrer'},`${ref.title} · ${tr('button.openSource')}`)),h('p',{className:'cl-small'},tr('library.evidence')),h('p',{className:'cl-small'},tr('library.pending')));
    const details=method=>h(React.Fragment,null,h('p',{className:'cl-muted'},card(method,'desc')),
      h('h3',null,tr('practice.when')),h('p',null,card(method,'whenToTry')),
      ...method.cautions.map((_,i)=>h('p',{key:i,className:'cl-small'},card(method,`caution.${i}`))),
      source(method),h('h3',null,tr('practice.alternative')),h('p',null,card(method,'alternative')),
      h('h3',null,tr('practice.stop')),h('p',null,card(method,'stop')));
    const methodCard=method=>h('article',{className:'cl-card',key:method.id,'data-method':method.id},
      h('h3',null,card(method,'title')),h('p',{className:'cl-small'},`${tr('library.category')} · ${card(method,'time')}`),details(method),
      h('div',{className:'cl-row'},button('button.start',()=>start(method)),button(data.settings.excludedMethods.includes(method.id)?'button.include':'button.exclude',()=>toggleExcluded(method),{'aria-pressed':data.settings.excludedMethods.includes(method.id),disabled:blocked})));
    const leave=()=>{reset();setTab('library');};
    const pause=()=>{setPhase('paused');setTab('library');};
    const resume=()=>{if(phase==='paused')setPhase(step>=active.steps.length?'reflection':'running');setTab('practice');};
    const safetyButton=()=>button('button.safety',()=>setTab('safety'),{className:'cl-full'});
    const catalogLink=(source,key)=>h('a',{key,href:source.url,target:'_blank',rel:'noopener noreferrer'},source.label??source.url);
    const catalogCard=(entry,key)=>h('article',{className:'cl-card',key,'data-questionnaire':entry.id},h('h3',null,entry.title),h('p',{className:'cl-small'},`${tr('catalog.construct')}: ${entry.construct}`),h('p',{className:'cl-small'},`${tr('catalog.author')}: ${entry.author}`),h('p',{className:'cl-small'},`${tr('catalog.window')}: ${entry.window}`),h('p',{className:'cl-small'},`${tr('catalog.language')}: ${entry.language}`),h('p',{className:'cl-small'},`${tr('catalog.permission')}: ${entry.permission}`),entry.decision?h('p',{className:'cl-small'},`${tr('catalog.decision')}: ${tr(`catalog.decision.${entry.decision}`)}`):null,entry.alias?h('p',{className:'cl-small'},`目录别名：${entry.alias}`):null,entry.overlap?h('p',{className:'cl-small'},`${tr('catalog.overlap')}: ${entry.overlap}`):null,...entry.sources.map((ref,i)=>catalogLink(ref,`${key}-source-${i}`)));
    const questionnaireDirectory=()=>h(React.Fragment,null,h('h2',null,tr('catalog.title')),h('p',{className:'cl-muted'},tr('catalog.notice')),h('h3',null,tr('catalog.ahcEn')),...ahcQuestionnairesEn.map((entry,i)=>catalogCard(entry,`ahc-en-${i}`)),h('h3',null,tr('catalog.ahcZh')),...ahcQuestionnairesZh.map((entry,i)=>catalogCard(entry,`ahc-zh-${i}`)),h('h3',null,tr('catalog.research')),...researcherQuestionnaires.map((entry,i)=>catalogCard(entry,`research-${i}`)),h('h3',null,tr('catalog.clinical')),h('p',{className:'cl-small'},tr('catalog.clinicalBoundary')),...clinicalInfoLinks.map((entry,i)=>h('article',{className:'cl-card',key:`clinical-${i}`},h('h3',null,entry.title),h('p',null,entry.construct),h('a',{href:entry.url,target:'_blank',rel:'noopener noreferrer'},tr('button.openSource')))),h('h3',null,tr('catalog.seligman')),...seligmanBooks.map((book,i)=>h('article',{className:'cl-card',key:`book-${i}`},h('h3',null,book.title),h('p',{className:'cl-small'},`${book.publicationStatus} · ${book.authorshipStatus}`),book.editionNotes?h('p',{className:'cl-small'},`${tr('catalog.editions')}: ${book.editionNotes}`):null,h('p',{className:'cl-small'},`${tr('catalog.bookEvidence')}: ${tr(`catalog.evidence.${book.bookContentEvidence}`)}`),...book.sourceUrls.map((url,j)=>h('a',{key:`book-${i}-${j}`,href:url,target:'_blank',rel:'noopener noreferrer'},tr('button.openSource'))))));
    let content;
    if(tab==='home')content=h(React.Fragment,null,h('h2',null,tr('home.title')),h('p',{className:'cl-muted'},tr('home.description')),h('p',{className:'cl-small'},tr('home.selfReport')),
      h('fieldset',null,h('legend',null,tr('home.focus')),h('div',{className:'cl-row'},button('home.noFocus',()=>setFocus(''),{'aria-pressed':focus===''}),...focuses.map(([value,key])=>button(key,()=>setFocus(value),{key:value,'aria-pressed':focus===value})))),
      h('fieldset',null,h('legend',null,tr('home.preference')),...[['sensoryPreference','external-only','preference.external'],['writingPreference','avoid','preference.noWriting']].map(([key,value,label])=>h('label',{key,className:'cl-field'},h('input',{type:'checkbox',checked:preferences[key]===value,onChange:event=>setPreferences({...preferences,[key]:event.target.checked?value:'any'})}),tr(label)))),
      h('label',{className:'cl-field',htmlFor:'cl-note'},tr('home.note')),h('textarea',{id:'cl-note',className:'cl-text',value:note,placeholder:tr('home.notePlaceholder'),onChange:event=>setNote(truncateText(event.target.value))}),
      button('home.save',()=>{const next=addCheckin({...data,settings:{...data.settings,preferences}},{focus:focus||'unspecified',note,distress:null,energy:null});commit(next,()=>setNote(''));},{disabled:blocked,className:'cl-full'}),
      h('p',{className:'cl-small'},tr('home.reason')),result.methodId?methodCard(methodsById[result.methodId]):h('p',null,tr('home.noPractice')),
      ...result.alternatives.map(methodId=>methodCard(methodsById[methodId])),button('button.other',()=>setTab('library'),{className:'cl-full'}),button('button.skip',()=>{reset();setStatus('');},{className:'cl-full'}));
    if(tab==='library')content=h(React.Fragment,null,h('h2',null,tr('library.title')),...methods.map(methodCard));
    if(tab==='practice') {
      if(!active)content=h('p',null,tr('practice.notSelected'));
      else content=h(React.Fragment,null,h('h2',null,card(active,'title')),
        h('div',{className:'cl-banner'},h('h3',null,tr('practice.boundary')),h('p',null,tr('practice.pause'))),details(active),
        phase==='boundary'?h(React.Fragment,null,range('practice.before',before,setBefore,'cl-before'),button('button.begin',()=>{setStartedAt(new Date().toISOString());setPhase('running');setStep(0);},{className:'cl-full'})):
        phase==='paused'?button('button.resume',resume,{className:'cl-full'}):h(React.Fragment,null,
          step<active.steps.length?h('div',{className:'cl-card'},h('h3',null,tr('practice.step',{current:step+1,total:active.steps.length})),h('p',null,card(active,`step.${step}`)),button('button.next',()=>{setStep(step+1);if(step+1>=active.steps.length)setPhase('reflection');}),button('button.skipStep',()=>{setStep(step+1);if(step+1>=active.steps.length)setPhase('reflection');})):h('p',null,tr('practice.ready')),
          range('practice.after',after,setAfter,'cl-after'),h('fieldset',null,h('legend',null,tr('practice.feedback')),...FEEDBACK.map(value=>button(`feedback.${value}`,()=>setFeedback(feedback===value?null:value),{key:value,'aria-pressed':feedback===value}))),
          h('label',{className:'cl-field',htmlFor:'cl-reflection'},tr('practice.reflection')),h('textarea',{id:'cl-reflection',className:'cl-text',value:reflection,placeholder:tr('home.notePlaceholder'),onChange:event=>setReflection(truncateText(event.target.value))}),
          button('practice.done',()=>finish(false),{className:'cl-full',disabled:blocked||step<active.steps.length}),button('button.stop',()=>finish(true),{className:'cl-full',disabled:blocked}),button('button.pause',pause,{className:'cl-full'})),
        button('button.exit',leave,{className:'cl-full'}),button('button.skip',leave,{className:'cl-full'}),safetyButton());
    }
    if(tab==='review')content=h(React.Fragment,null,h('h2',null,tr('review.title')),h('p',{className:'cl-muted'},tr('review.description')),h('p',{className:'cl-small'},tr('review.storage')),
      h('h3',null,tr('review.checkins',{count:data.checkins.length})),...data.checkins.slice().reverse().map(record=>h('article',{className:'cl-card',key:record.id},h('p',null,record.createdAt),h('p',null,tr(focuses.find(([value])=>value===record.focus)?.[1]??'home.noFocus')),h('p',null,record.note),button('button.delete',()=>commit(deleteRecord(data,'checkins',record.id)),{disabled:blocked,'aria-label':`${tr('button.delete')} ${record.id}`}))),
      h('h3',null,tr('review.sessions',{count:data.sessions.length})),data.sessions.length===0?h('p',null,tr('review.empty')):null,
      ...data.sessions.slice().reverse().map(record=>h('article',{className:'cl-card',key:record.id},h('h3',null,methodsById[record.methodId]?card(methodsById[record.methodId],'title'):record.methodId),h('p',null,record.startedAt),h('p',null,tr(`record.${record.status}`)),h('p',null,`${tr('practice.before')}: ${record.before??tr('rating.empty')} / ${tr('practice.after')}: ${record.after??tr('rating.empty')}`),h('p',null,record.feedback?tr(`feedback.${record.feedback}`):tr('feedback.empty')),h('p',null,record.reflection),button('button.delete',()=>commit(deleteRecord(data,'sessions',record.id)),{disabled:blocked,'aria-label':`${tr('button.delete')} ${record.id}`}))),button('button.clear',clear,{className:'cl-full'}));
    if(tab==='safety')content=h(React.Fragment,null,h('h2',null,tr('safety.title')),h('div',{className:'cl-banner'},tr('safety.crisis')),h('p',{className:'cl-muted'},tr('safety.capability')),h('p',{className:'cl-muted'},tr('safety.adult')),h('p',{className:'cl-small'},tr('review.storage')),source(methods[0]),source(methods[5]));
    if(tab==='questionnaires')content=questionnaireDirectory();
    const errors=['blocked','failed','clearFailed'];
    return h(FocusDialog,{close:requestClose},
      h('header',{className:'cl-head'},h('div',null,h('h1',{id:'cl-dialog-title'},tr('app.title')),h('p',{id:'cl-dialog-description'},tr('app.description')),h('p',null,tr('app.draft'))),button('button.close',requestClose,{'aria-label':tr('button.close')})),
      h('nav',{className:'cl-nav','aria-label':tr('nav.label')},...['home','library','practice','review','safety','questionnaires'].map(value=>button(`nav.${value}`,()=>setTab(value),{key:value,'aria-current':tab===value?'page':undefined}))),
      h('main',{className:'cl-body'},status?h('div',{className:'cl-status',role:errors.includes(status)?'alert':'status'},tr(`status.${status}`)):null,
        h('p',{className:'cl-small'},tr('review.storage')),active && tab!=='practice'?button(phase==='paused'?'button.resume':'button.returnPractice',resume,{className:'cl-full'}):null,
        content,tab!=='review'&&tab!=='questionnaires'?button('button.clear',clear,{className:'cl-full'}):null));
  }
  function Dock({t}) {
    const [open,setOpen]=useState(false);
    const close=useCallback(()=>setOpen(false),[]);
    return h(React.Fragment,null,h('style',null,css),h('button',{type:'button',className:'cl-trigger',onClick:()=>setOpen(true),'aria-label':translate(t,'button.open')},translate(t,'button.trigger')),open?h(App,{close,t}):null);
  }
  return Dock;
}
