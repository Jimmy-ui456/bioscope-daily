import assert from 'node:assert/strict';
import test from 'node:test';
import { readingSearchResults } from '../dist/reader.js';
import { readingHit, readingHitContext } from '../dist/reading-hit.js';
import { sourceFingerprint, readingAvailability } from '../dist/enrichment.js';

const doc = { id: 'doi:10.1234/example', doi:'10.1234/example', pmid: '3951', authors: 'Reviewer',
  title: 'Review of sample titles', abstract: 'A test of Alpha. The word beta is not repeated.', topics: [] };
const find = (query, paper = doc, tr = {}) => {
  const plain = readingSearchResults([paper], query, tr);
  const withHits = readingSearchResults([paper], query, tr, { locate:true });
  assert.deepEqual(withHits.papers, plain.papers);
  const terms = withHits.matchedTerms?.(paper) || [];
  return readingHit(paper, readingAvailability(paper, tr).translation, terms);
};

test('show only a positive match from a successful boolean branch', () => {
  assert.equal(find('(Alpha AND missing) OR beta').match, 'beta');
  assert.equal(find('(Alpha AND NOT beta) OR titles').source, 'title');
  assert.equal(find('beta AND NOT missing').match, 'beta');
  assert.equal(find('Alpha NOT beta'),null);
  assert.equal(find('NOT missing'),null);
  assert.equal(find('missing OR (Alpha AND NOT titles)'), null);
  assert.equal(find('beta AND ('), null);
});

test('metadata, IDs and cross-field matches do not manufacture an excerpt', () => {
  for (const q of ['10.1234/example','PMID:3951','Reviewer','titles A test','TIAB:Reviewer']) assert.equal(find(q),null);
  assert.equal(find('Reviewer AND TIAB:"The word"').match,'The word');
  assert.equal(find('题名摘要：titles').source,'title');
  assert.equal(find('beta', { ...doc, abstract:'' }),null);
});

test('the highlighted translation must still match the exact title and abstract', () => {
  const catalog = { [doc.id]:{ titleZh:'示例题名', abstractZh:'这是一条对照记录。', sourceTitle:doc.title,
    sourceAbstract:doc.abstract, sourceFingerprint:sourceFingerprint(doc) } };
  assert.equal(find('示例',doc,catalog).source,'titleZh');
  assert.equal(find('对照',doc,catalog).source,'abstractZh');
  assert.equal(find('对照',{...doc,title:'Revised'},catalog),null);
  assert.equal(find('对照 OR TIAB:"Alpha"',{...doc,title:'Revised'},catalog).match,'Alpha');
});

test('normalization and whitespace do not displace the original range', () => {
  for (const [text, q, original] of [
    ['Text containing ＡＢＣ.','abc','ＡＢＣ'], ['Header  A\n  data test.','a data','A\n  data'],
    ['İ marker later', 'later', 'later'], ['Pre e\u0301cho.', 'écho', 'e\u0301cho'],
    ['A <sample> & B', '<sample>', '<sample>'], ['🌱 Focus text', 'focus','Focus'],
  ]) {
    const hit = readingHit({ ...doc, title:'', abstract:text }, null,[q]);
    assert.equal(hit.match, original);
    const context = readingHitContext(text,hit);
    assert.equal(context.before + context.match + context.after,text);
    assert.equal(readingHitContext('unrelated',hit),null);
  }
  assert.equal(readingHit({ title:'ﬀ' },null,['f']),null);
});

test('the compact excerpt is a contiguous slice and never labels omitted text as original', () => {
  const text = 'a'.repeat(90) + '🌼' + 'b'.repeat(53) + 'key word' + 'c'.repeat(71) + '🌎' + 'd'.repeat(100);
  const hit = readingHit({ abstract:text },null,['key word']);
  const snippet = readingHitContext(text, hit, true);
  assert.equal(snippet.truncatedBefore && snippet.truncatedAfter,true);
  assert.ok(snippet.before.startsWith('🌼'));
  assert.ok(snippet.after.endsWith('🌎'));
  assert.ok(text.includes(snippet.before+snippet.match+snippet.after));
  assert.equal(readingHitContext(text,hit).truncatedBefore,false);
  assert.equal(readingHit(doc,null,[]),null);
});

test('short complete sentences retain nearby negation and numbers verbatim', () => {
  for (const sentence of ['The sample did not match the score 1.25.', '本次样本并未达到 1.25 分。']) {
    const text = 'There is background. '.repeat(10) + sentence + ' Later text.'.repeat(15);
    const hit = readingHit({ abstract:text },null,['1.25']);
    const parts = readingHitContext(text, hit, true);
    assert.equal(parts.before + parts.match + parts.after, sentence);
    assert.ok(parts.truncatedBefore && parts.truncatedAfter);
  }
});
