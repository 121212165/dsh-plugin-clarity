import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { dictionaries } from '../../src/locales.mjs';

export function nodes(tree,result=[]){
  if(Array.isArray(tree)){for(const child of tree)nodes(child,result);}
  else if(tree && typeof tree==='object'){result.push(tree);nodes(tree.children,result);}
  return result;
}
export const text=tree=>Array.isArray(tree)?tree.map(text).join(' '):tree && typeof tree==='object'?text(tree.children):typeof tree==='string'?tree:'';

// A deliberately small hook/tree fixture, not React DOM or a browser.
function hookFixture(){
  const stores=new Map();let active,cursor=0;const effects=[];
  function cell(initial){const cells=stores.get(active)??[];stores.set(active,cells);const i=cursor++;if(!(i in cells))cells[i]=initial();return [cells,i];}
  const React={
    Fragment:Symbol('Fragment'),createElement:(type,props,...children)=>({type,props:props??{},children}),
    useState(initial){const [cells,i]=cell(()=>typeof initial==='function'?initial():initial);return [cells[i],value=>{cells[i]=typeof value==='function'?value(cells[i]):value;}];},
    useMemo(factory,deps){const [cells,i]=cell(()=>({deps,value:factory()}));if(deps===undefined||deps.some((v,j)=>!Object.is(v,cells[i].deps?.[j]))){cells[i]={deps,value:factory()};}return cells[i].value;},
    useRef(initial){const [cells,i]=cell(()=>({current:initial}));return cells[i];},
    useEffect(effect,deps){const [cells,i]=cell(()=>null);if(!cells[i]||deps===undefined||deps.some((v,j)=>!Object.is(v,cells[i].deps?.[j]))){effects.push(effect);cells[i]={deps};}},
  };
  React.useCallback=(fn,deps)=>React.useMemo(()=>fn,deps);
  return {React,effects,render(component,props){active=component;cursor=0;return component(props);}};
}

export function createArtifact({initial={},locale='en'}={}){
  const source=fs.readFileSync(new URL('../../client.js',import.meta.url),'utf8');
  const hooks=hookFixture(),store=new Map(Object.entries(initial)),operations=[],hostDisposers=[],listeners=new Map(),frames=new Map();
  let definition,Dock,registered,slot,appElement,tree,language=locale,failWrites=false,failRemoves=false,confirm=true,frameId=0;
  const previous={isConnected:true,focus(){document.activeElement=previous;}};
  const document={activeElement:previous,body:{style:{overflow:'auto'}},addEventListener(type,listener){listeners.set(type,listener);},removeEventListener(type,listener){if(listeners.get(type)===listener)listeners.delete(type);}};
  const localStorage={
    getItem(key){operations.push(['get',key]);return store.get(key)??null;},
    setItem(key,value){operations.push(['set',key]);if(failWrites)throw new Error('quota');store.set(key,value);},
    removeItem(key){operations.push(['remove',key]);if(failRemoves)throw new Error('denied');store.delete(key);},
  };
  const sandbox={window:{__ModuleLoader__:{load(value){assert.equal(definition,undefined);definition=value;}},confirm:()=>confirm},localStorage,TextEncoder,document,requestAnimationFrame(fn){const id=++frameId;frames.set(id,fn);return id;},cancelAnimationFrame(id){frames.delete(id);}};
  vm.runInNewContext(source,sandbox,{filename:'client.js',timeout:2000});
  const plugin=definition.factory(name=>{assert.equal(name,'react');return hooks.React;});
  plugin.apply({
    effect(effect){hostDisposers.push(effect());},
    locale:{register(namespace,value){assert.equal(namespace,'clarity');registered=value;return ()=>{};}},
    slots:{inject(name,callback){assert.equal(name,'conversation.composer.dock');callback();},register(options,component){slot=options;Dock=component;return ()=>{};}},
  });
  const props=()=>({t:key=>registered[language][key]??key});
  tree=hooks.render(Dock,props());
  const trigger=nodes(tree).find(node=>node.type==='button');
  trigger.props.onClick();
  tree=hooks.render(Dock,props());
  appElement=nodes(tree).find(node=>typeof node.type==='function');
  const fixture={
    store,operations,plugin,definition,slot,registered,hostDisposers,listeners,document,previous,hooks,frames,
    render(){tree=hooks.render(appElement.type,{...appElement.props,...props()});return tree;},
    get tree(){return tree;},
    button(label,within=tree){const found=nodes(within).find(node=>node.type==='button'&&text(node)===label);assert.ok(found,`missing button: ${label}`);return found;},
    click(label,within=tree){const found=fixture.button(label,within);assert.notEqual(found.props.disabled,true,`disabled button: ${label}`);found.props.onClick();return fixture.render();},
    input(id,value){const found=nodes(tree).find(node=>node.props.id===id);assert.ok(found,`missing input: ${id}`);found.props.onChange({target:{value}});return fixture.render();},
    language(value){language=value;return fixture.render();},
    failWrites(value){failWrites=value;},failRemoves(value){failRemoves=value;},confirm(value){confirm=value;},
    value(){return JSON.parse(store.get('dsh-plugin-clarity.v2'));},
    card(id){return nodes(tree).find(node=>node.type==='article'&&node.props['data-method']===id);},
    start(id){fixture.click('Library');fixture.click('Review before starting',fixture.card(id));fixture.click('Begin practice');},
  };
  fixture.render();return fixture;
}

export function runClientArtifactChecks(){
  const f=createArtifact();
  assert.equal(f.definition.id,'dsh-plugin-clarity');
  assert.deepEqual(Array.from(f.plugin.inject),['locale','slots']);
  assert.equal(f.slot.locale,'clarity');assert.equal(f.slot.id,'clarity.self-help');assert.equal(f.slot.scope,'session');
  assert.deepEqual(Object.keys(f.registered.zh).sort(),Object.keys(f.registered.en).sort());
  assert.deepEqual(Object.keys(f.registered.en).sort(),Object.keys(dictionaries.en).sort());
  for(const key of Object.keys(dictionaries.en))assert.equal(f.registered.en[key],dictionaries.en[key]);
  const before=f.operations.filter(([kind])=>kind==='set').length;
  f.click('Skip practice for now');
  assert.equal(f.operations.filter(([kind])=>kind==='set').length,before);
  f.click('Emotional ups and downs');
  f.click('Exclude this practice from recommendations',f.card('grounding'));
  assert.deepEqual(f.value().settings.excludedMethods,['grounding']);
  assert.ok(f.card('unhooking'));
  f.language('zh');assert.ok(text(f.tree).includes('今天，先照顾一小步。'));
  f.language('en');assert.ok(!/[\u3400-\u9fff]/.test(text(f.tree)));
  return {moduleId:f.definition.id,slot:f.slot.name,localeKeys:Object.keys(f.registered.en).length,storageWrites:1};
}
