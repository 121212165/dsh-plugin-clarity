import test from 'node:test';
import assert from 'node:assert/strict';
import { methods, methodsEn } from '../../src/content.mjs';
import { dictionaries } from '../../src/locales.mjs';

test('exactly six cards provide sources, boundaries, alternatives and stop signals',()=>{
  assert.deepEqual(methods.map(card=>card.id),['grounding','unhooking','acceptance','values','kindness','breathing']);
  assert.deepEqual(methodsEn.map(card=>card.id),methods.map(card=>card.id));
  for(const card of methods){
    assert.ok(card.sourceRefs.length&&card.sourceRefs.every(source=>/^https:\/\//.test(source.url)));
    assert.ok(card.whenToTry&&card.cautions.length&&card.alternative&&card.stop);
    assert.match(card.evidenceBoundary,/技能类别/);
    assert.match(card.reviewStatus,/待核/);
    assert.equal('reviewedAt' in card,false);
  }
});

test('zh/en locale key sets match and English card copy is translated',()=>{
  assert.deepEqual(Object.keys(dictionaries.zh).sort(),Object.keys(dictionaries.en).sort());
  assert.ok(!/[\u3400-\u9fff]/.test(dictionaries.en['home.title']));
  for(const card of methodsEn){
    assert.ok(!/[\u3400-\u9fff]/.test(card.title));
    assert.ok(!/[\u3400-\u9fff]/.test(card.desc));
    assert.ok(card.steps.every(step=>!/[\u3400-\u9fff]/.test(step)));
  }
});
