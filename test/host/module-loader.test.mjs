import test from 'node:test';
import assert from 'node:assert/strict';
import { createArtifact, nodes, text, runClientArtifactChecks } from './client-artifact.mjs';
import { ahcQuestionnairesEn, ahcQuestionnairesZh, researcherQuestionnaires, seligmanBooks } from '../../src/content.mjs';
const KEY='dsh-plugin-clarity.v2';

test('actual Client registers with DSH, switches locale, skips without writes and explicitly excludes',()=>{
  const result=runClientArtifactChecks();
  assert.equal(result.moduleId,'dsh-plugin-clarity');assert.equal(result.slot,'conversation.composer.dock');assert.ok(result.localeKeys>=100);
});

test('actual Client renders the full questionnaire link catalog and present-moment check-in boundary',()=>{
  const f=createArtifact({locale:'en'});
  assert.ok(text(f.tree).includes('Optional check-in about how you feel right now; not a standardized questionnaire.'));
  const chineseTree=f.language('zh');
  assert.ok(nodes(chineseTree).some(node=>node.type==='button'&&text(node)==='测验目录'));
  const englishTree=f.language('en');
  const nav=nodes(englishTree).find(node=>node.type==='button'&&text(node)==='Questionnaire catalog');
  assert.ok(nav,'English UI must expose the questionnaire catalog navigation');
  nav.props.onClick();
  const tree=f.render();
  const expectedEntries=[...ahcQuestionnairesEn,...ahcQuestionnairesZh,...researcherQuestionnaires];
  const entries=nodes(tree).filter(node=>node.type==='article'&&typeof node.props['data-questionnaire']==='string');
  assert.equal(entries.length,expectedEntries.length,'the artifact must render every source directory row, including aliases and overlaps');
  for(const expected of expectedEntries){
    const article=entries.find(node=>node.props['data-questionnaire']===expected.id&&text(node).includes(expected.title)&&text(node).includes(expected.window)&&
      expected.sources.every(source=>nodes(node).some(child=>child.type==='a'&&child.props.href===source.url)));
    assert.ok(article,`missing questionnaire row/title/source link ${expected.id}: ${expected.title}`);
    assert.ok(text(article).includes(expected.window),`${expected.id} recall window should be visible`);
    const links=nodes(article).filter(node=>node.type==='a');
    for(const link of links){
      assert.equal(link.props.target,'_blank');
      assert.equal(link.props.rel,'noopener noreferrer');
    }
  }
  const rendered=text(tree),allHrefs=nodes(tree).filter(node=>node.type==='a').map(node=>node.props.href);
  for(const book of seligmanBooks){
    assert.ok(rendered.includes(book.title),`missing researcher bibliography entry ${book.id}`);
    assert.ok(rendered.includes(book.editionNotes),`${book.id} edition/language notes should be visible`);
    for(const url of book.sourceUrls)assert.ok(allHrefs.includes(url),`${book.id} source URL should be linked in the catalog view`);
  }
});

test('actual Client distinguishes boundary, pause, completion, stopping and no-save exit',()=>{
  const f=createArtifact();
  f.click('Library');assert.equal(nodes(f.tree).filter(n=>n.type==='article').length,6);
  f.click('Review before starting',f.card('grounding'));
  assert.equal(f.store.has(KEY),false);assert.ok(text(f.tree).includes('not diagnosis or treatment'));
  f.click('Begin practice');f.input('cl-reflection','optional reflection');
  f.click('Pause and return');assert.equal(f.store.has(KEY),false);
  f.click('Resume practice');
  assert.equal(nodes(f.tree).find(n=>n.props.id==='cl-reflection').props.value,'optional reflection');
  for(let index=0;index<4;index++)f.click('Skip this step');
  f.click('Complete and save experience');
  assert.equal(f.value().sessions[0].status,'completed');
  assert.equal(f.value().sessions[0].before,null);assert.equal(f.value().sessions[0].after,null);
  assert.equal(f.value().sessions[0].reflection,'optional reflection');
  f.start('breathing');f.click('Stop and record');
  assert.equal(f.value().sessions[1].status,'stopped');assert.equal(f.value().sessions[1].completedAt,null);
  f.start('values');f.click('Leave without saving');assert.equal(f.value().sessions.length,2);
});

test('actual Client preserves draft on write failure and records numeric zero without coercion',()=>{
  const f=createArtifact();
  f.input('cl-note','draft stays');f.failWrites(true);f.click('Save check-in locally');
  assert.equal(nodes(f.tree).find(n=>n.props.id==='cl-note').props.value,'draft stays');
  assert.ok(nodes(f.tree).some(n=>n.props.role==='alert'));assert.equal(f.store.has(KEY),false);
  f.failWrites(false);f.click('Save check-in locally');assert.equal(f.value().checkins[0].note,'draft stays');
  f.start('grounding');f.input('cl-after','0');f.click('Uncomfortable');f.click('Stop and record');
  assert.deepEqual(f.value().settings.excludedMethods,[],'feedback is not an implicit recommendation preference');
  f.start('grounding');f.input('cl-after','0');
  for(let i=0;i<4;i++)f.click('Next step');f.click('Complete and save experience');
  assert.equal(f.value().sessions[1].after,0);
});

test('actual Client blocks unknown/corrupt data without overwriting, but permits unrecorded exit',()=>{
  for(const raw of ['{bad','{"schemaVersion":99}',JSON.stringify({schemaVersion:2,sessions:null})]){
    const f=createArtifact({initial:{[KEY]:raw}});
    assert.equal(f.button('Save check-in locally').props.disabled,true);
    assert.ok(nodes(f.tree).some(n=>n.props.role==='alert'));
    f.start('grounding');f.click('Leave without saving');assert.equal(f.store.get(KEY),raw);
    f.confirm(false);f.click('Clear all plugin records');assert.equal(f.store.get(KEY),raw);
    f.confirm(true);f.click('Clear all plugin records');assert.equal(f.store.has(KEY),false);
  }
});

test('actual Client scoped deletion and failed clear preserve panel state',()=>{
  const f=createArtifact({initial:{'unrelated':'keep'}});
  f.input('cl-note','first');f.click('Save check-in locally');f.input('cl-note','second');f.click('Save check-in locally');
  f.click('Experience log');
  const entries=nodes(f.tree).filter(n=>n.type==='article');f.click('Delete',entries[0]);
  assert.equal(f.value().checkins.length,1);assert.equal(f.value().checkins[0].note,'first');
  f.failRemoves(true);f.click('Clear all plugin records');
  assert.equal(f.value().checkins.length,1);assert.ok(text(f.tree).includes('Deletion did not complete or could not be verified'));
  f.failRemoves(false);f.click('Clear all plugin records');assert.equal(f.store.has(KEY),false);assert.equal(f.store.get('unrelated'),'keep');
});

test('actual Dialog effect opens modal, traps Tab, handles Escape and removes listeners/scroll lock',()=>{
  const f=createArtifact();
  const element=nodes(f.tree).find(n=>typeof n.type==='function'&&n.type.name==='FocusDialog');
  assert.ok(element);
  const dialog=f.hooks.render(element.type,{...element.props,children:element.children});
  assert.equal(dialog.type,'dialog');assert.equal(dialog.props['aria-labelledby'],'cl-dialog-title');
  const first={getClientRects:()=>[{}],focus(){f.document.activeElement=first;}},last={getClientRects:()=>[{}],focus(){f.document.activeElement=last;}};
  const root={open:false,showModal(){this.open=true;},close(){this.open=false;},querySelectorAll:()=>[first,last],contains:node=>[first,last].includes(node),focus:first.focus};
  dialog.props.ref.current=root;
  const cleanup=f.hooks.effects.pop()();
  assert.equal(root.open,true);assert.equal(f.document.body.style.overflow,'hidden');
  for(const frame of f.frames.values())frame();assert.equal(f.document.activeElement,first);
  f.listeners.get('focusin')({target:{outside:true}});assert.equal(f.document.activeElement,first);
  let prevented=false;f.document.activeElement=first;
  f.listeners.get('keydown')({key:'Tab',shiftKey:true,preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.equal(f.document.activeElement,last);
  prevented=false;let stopped=false;
  f.listeners.get('keydown')({key:'Escape',isComposing:true,preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});assert.equal(prevented,false);
  f.listeners.get('keydown')({key:'Escape',isComposing:false,defaultPrevented:false,altKey:false,ctrlKey:false,metaKey:false,preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
  assert.equal(prevented,true);assert.equal(stopped,true);
  cleanup();assert.equal(root.open,false);assert.equal(f.listeners.size,0);assert.equal(f.frames.size,0);
  assert.equal(f.document.body.style.overflow,'auto');assert.equal(f.document.activeElement,f.previous);
});
