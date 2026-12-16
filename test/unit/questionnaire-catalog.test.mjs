import test from 'node:test';
import assert from 'node:assert/strict';
import { ahcQuestionnairesEn, ahcQuestionnairesZh, researcherQuestionnaires, seligmanBooks } from '../../src/content.mjs';
import { dictionaries } from '../../src/locales.mjs';
import { recommend } from '../../src/recommendation.mjs';

const groups=[
  ['ahc-en',ahcQuestionnairesEn,26],
  ['ahc-zh',ahcQuestionnairesZh,18],
  ['researcher',researcherQuestionnaires,18],
];
const allEntries=groups.flatMap(([,entries])=>entries);
const linksOf=entry=>entry.sources.map(source=>source.url);

test('public and researcher catalogs preserve their separate source row counts and version labels',()=>{
  for(const [name,entries,expectedCount] of groups){
    assert.equal(entries.length,expectedCount,`${name} row count includes source-listed aliases and versions`);
    for(const entry of entries){
      for(const field of ['id','title','construct','author','window','language','permission','decision','sources'])
        assert.ok(Object.hasOwn(entry,field),`${name}/${entry.id} must declare ${field}`);
      assert.ok(entry.id&&entry.title&&entry.window);
      assert.ok(['link-only','information-link-only'].includes(entry.decision),`${name}/${entry.id} must stay link-only`);
      assert.ok(Array.isArray(entry.sources)&&entry.sources.length>0);
      for(const source of entry.sources){
        assert.ok(source.label,`${name}/${entry.id} source needs a label`);
        assert.match(source.url,/^https:\/\//,`${name}/${entry.id} source URL must use HTTPS`);
      }
    }
  }
  const enIds=new Set(ahcQuestionnairesEn.map(entry=>entry.id));
  assert.ok(researcherQuestionnaires.every(entry=>typeof entry.overlap==='string'&&entry.overlap.length>0),
    'each researcher-index row must explain overlap or non-equivalence limits');
  for(const id of ['perma','perma-meter','workplace-perma','primals','primals-abridged','primals-micro'])
    assert.ok(enIds.has(id),`${id} is a distinct source-listed version/variant and must not be collapsed`);
  assert.equal(new Set(['perma','perma-meter','workplace-perma'].map(id=>ahcQuestionnairesEn.find(entry=>entry.id===id).title)).size,3);
  assert.equal(new Set(['primals','primals-abridged','primals-micro'].map(id=>ahcQuestionnairesEn.find(entry=>entry.id===id).title)).size,3);
  assert.ok(ahcQuestionnairesZh.some(entry=>entry.alias),'Chinese directory aliases must remain explicit and reviewable');
  assert.ok(allEntries.some(entry=>/同一性待核|可能重叠|overlap|重叠/i.test(`${entry.alias??''} ${entry.construct}`)),
    'similar names must not be treated as proof that two directory rows are the same instrument');
});

test('researcher index DOI links resolve to the verified source papers',()=>{
  const expected={
    swls:'https://doi.org/10.1207/s15327752jpa4901_13',
    shs:'https://doi.org/10.1023/A:1006824100041',
    cesd:'https://doi.org/10.1177/014662167700100306',
    mlq:'https://doi.org/10.1037/0022-0167.53.1.80',
    grit:'https://doi.org/10.1037/0022-3514.92.6.1087',
    gq6:'https://doi.org/10.1037/0022-3514.82.1.112',
  };
  for(const [id,url] of Object.entries(expected)){
    const entry=researcherQuestionnaires.find(item=>item.id===id);
    assert.ok(entry,`${id} source row exists`);
    assert.equal(entry.sources[0].url,url,`${id} must point to its verified source paper`);
  }
});

test('Simplified Chinese AHC links match the official directory hrefs',()=>{
  const expectedPaths=[
    'panas%E9%97%AE%E5%8D%B7-0','%E5%84%BF%E7%AB%A5%E4%BC%98%E7%82%B9%E9%97%AE%E5%8D%B7','%E4%B9%90%E8%A7%82%E6%84%9F%E6%B5%8B%E9%AA%8C','%E4%BA%B2%E5%AF%86%E5%85%B3%E7%B3%BB%E9%97%AE%E5%8D%B7-0','%E4%BC%98%E7%82%B9%E9%97%AE%E5%8D%B7%E7%AE%80%E7%89%88','%E5%B7%A5%E4%BD%9C%EF%BC%8D%E7%94%9F%E6%B4%BB%E9%97%AE%E5%8D%B7','%E6%80%A7%E6%A0%BC%E4%BC%98%E7%82%B9%E7%9A%84%E8%B0%83%E6%9F%A5-0','%E6%80%BB%E4%BD%93%E5%BF%AB%E4%B9%90%E9%97%AE%E5%8D%B7','%E6%84%9F%E6%81%A9%E9%97%AE%E5%8D%B7','%E6%8A%91%E9%83%81%E8%87%AA%E8%AF%84%E9%87%8F%E8%A1%A8','%E6%8A%A5%E5%A4%8D%E5%8A%A8%E6%9C%BA%E9%97%AE%E5%8D%B7','%E6%AF%85%E5%8A%9B%E5%93%81%E8%B4%A8%E9%97%AE%E5%8D%B7','%E7%94%9F%E5%91%BD%E6%84%8F%E4%B9%89%E9%97%AE%E5%8D%B7','%E7%94%9F%E6%B4%BB%E6%BB%A1%E6%84%8F%E5%BA%A6%E9%87%8F%E8%A1%A8','%E7%9C%9F%E6%AD%A3%E7%9A%84%E5%BF%AB%E4%B9%90%E9%97%AE%E5%8D%B7','%E7%A6%8F%E4%BB%A3%E6%96%AF%E6%83%85%E7%BB%AA%E9%97%AE%E5%8D%B7','%E7%AE%80%E7%89%88%E4%BC%98%E7%82%B9%E6%B5%8B%E9%AA%8C','%E9%80%9A%E5%90%91%E5%BF%AB%E4%B9%90%E4%B9%8B%E8%B7%AF%E9%97%AE%E5%8D%B7'
  ];
  assert.deepEqual(ahcQuestionnairesZh.map(entry=>new URL(entry.sources[0].url).pathname.split('/').at(-1)),expectedPaths);
  assert.equal(ahcQuestionnairesZh.find(entry=>entry.id==='via-child').title,'VIA 儿童实力调查');
  assert.equal(ahcQuestionnairesZh.find(entry=>entry.id==='cesd').title,'抑郁自评量表');
});
test('clinical and child questionnaire references remain links without embedded items or scoring',()=>{
  const clinicalAndChild=allEntries.filter(entry=>/clinical|screen|child|children|youth|pediatric|儿童|青少年|临床|筛查/i.test(`${entry.id} ${entry.title} ${entry.construct}`));
  assert.ok(clinicalAndChild.length>0);
  for(const entry of clinicalAndChild){
    assert.ok(linksOf(entry).length>0,`${entry.id} must link to information rather than administer a tool`);
    assert.match(`${entry.construct} ${entry.permission}`,/非诊断|边界|仅链接|仅信息|not a diagnosis|information|only link|仅入口|待核/i,
      `${entry.id} must communicate the limited information-only boundary`);
    for(const field of ['questions','items','prompts','scoring','responseOptions','questionnaireText'])
      assert.equal(Object.hasOwn(entry,field),false,`${entry.id} must not embed ${field}`);
  }
  for(const id of ['phq4','phq9','cesd']){
    const entries=allEntries.filter(entry=>entry.id.toLowerCase().includes(id));
    assert.ok(entries.length>0,`${id} should be listed as a link-only reference`);
    assert.ok(entries.every(entry=>linksOf(entry).length>0));
  }
});

test('Seligman bibliography records CV works, edition notes and book-content evidence separately',()=>{
  assert.equal(seligmanBooks.length,23,'22 CV-listed works through 2025 plus one future-dated 2026 CV entry');
  const ids=new Set(seligmanBooks.map(book=>book.id));
  assert.equal(ids.size,seligmanBooks.length,'editions of the same work should be consolidated');
  for(const book of seligmanBooks){
    for(const field of ['id','title','publicationStatus','authorshipStatus','editionNotes','toolLinks','sourceUrls','bookContentEvidence'])
      assert.ok(Object.hasOwn(book,field),`${book.id} must declare ${field}`);
    assert.ok(book.title&&book.publicationStatus&&book.authorshipStatus&&book.editionNotes);
    assert.ok(Array.isArray(book.toolLinks)&&Array.isArray(book.sourceUrls)&&book.sourceUrls.length>0);
    assert.ok(book.sourceUrls.every(url=>/^https:\/\//.test(url)));
    assert.ok(book.sourceUrls.includes('https://ppc.sas.upenn.edu/sites/default/files/seligmancv.pdf'));
    assert.ok(['verified-theory-only','questionnaire-unverified','no-public-evidence','not-checked'].includes(book.bookContentEvidence));
    assert.ok(book.toolLinks.every(id=>allEntries.some(entry=>entry.id===id)),`${book.id} toolLinks must point to listed directory rows`);
  }
  assert.equal(seligmanBooks.filter(book=>book.bookContentEvidence==='verified-theory-only').map(book=>book.id).join(','),'flourish-book');
  assert.match(seligmanBooks.find(book=>book.id==='learned-optimism').editionNotes,/简体中文|Simplified Chinese/);
  assert.match(seligmanBooks.find(book=>book.id==='agency').publicationStatus,/release status not independently verified/);
});

test('PHQ/CES-D remain directory links and PERMA Profiler keeps its two-week recall frame when identified',()=>{
  const screening=allEntries.filter(entry=>/phq|ces[- ]?d/i.test(`${entry.id} ${entry.title}`));
  assert.ok(screening.length>0);
  for(const entry of screening){
    assert.ok(linksOf(entry).length>0);
    assert.equal(Object.hasOwn(entry,'questions'),false);
    assert.equal(Object.hasOwn(entry,'items'),false);
  }
  const perma=researcherQuestionnaires.find(entry=>entry.id==='perma'&&/Profiler/i.test(entry.title));
  if(perma)assert.match(perma.window,/过去两周|two weeks/i,'PERMA Profiler retains its standard two-week recall period');
});

test('recommendation ignores questionnaire responses and all directory data',()=>{
  const baseline=recommend({focus:'情绪波动',preferences:{},excludedIds:[]});
  const supplied=recommend({
    focus:'情绪波动',preferences:{},excludedIds:[],
    questionnaireAnswers:{PHQ9:[3,3,3],CESD:{total:60},PERMA:{items:['private answer']}},
    questionnaireScores:{PHQ9:27,CESD:60},
    ahcQuestionnairesEn,ahcQuestionnairesZh,researcherQuestionnaires,
  });
  assert.deepEqual(supplied,baseline);
  assert.equal(Object.hasOwn(supplied.basis??{},'questionnaireAnswers'),false);
  assert.equal(Object.hasOwn(supplied.basis??{},'questionnaireScores'),false);
});

test('daily self-report and questionnaire recall windows are described separately in both locales',()=>{
  const zh=Object.values(dictionaries.zh).join('\n');
  const en=Object.values(dictionaries.en).join('\n');
  assert.match(zh,/仅记录此刻体验，不是标准量表/);
  assert.match(en,/Optional check-in about how you feel right now; not a standardized questionnaire\./);
  assert.match(zh,/原始回顾时段/);
  assert.match(zh,/官方资料尚未核实，勿据此日测/);
  assert.match(en,/Original recall period/);
  assert.match(en,/official instructions not verified; do not use as a daily measure\./);
});
