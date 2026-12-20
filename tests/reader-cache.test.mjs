import test from 'node:test';
import assert from 'node:assert/strict';
import { readingSearchResults } from '../dist/reader.js';
import { sourceFingerprint, translationVersionKey } from '../dist/enrichment.js';

const example = () => ({ id:'record-a', title:'An English title', abstract:'Source text',
  topics:['metabolic'], authors:'Other name', doi:'10.1234/DEMO', pmid:'98765' });
function translation(p, text) {
  return { sourceFingerprint:sourceFingerprint(p), sourceTitle:p.title, sourceAbstract:p.abstract,
    titleZh:text, abstractZh:'中文摘要' };
}
const found = (paper, query, catalog) => readingSearchResults([paper], query, catalog).papers.length;

test('cached lookup keys still respect embedded, versioned and updated catalog entries in order', () => {
  const p = example(), v = translationVersionKey(p), catalog = {
    [v]:translation(p,'指定版本'), 'doi:10.1234/demo':translation(p,'备用题名'), 'pmid:98765':translation(p,'最后题名'),
  };
  assert.equal(found(p,'指定版本',catalog),1);
  catalog[p.id] = translation(p,'后来补译');
  assert.equal(found(p,'指定版本',catalog),0);
  assert.equal(found(p,'后来补译',catalog),1);
  p.enrichment = translation(p,'导入译文');
  assert.equal(found(p,'导入译文',catalog),1);
  p.enrichment.abstractZh = '改过的摘要';
  assert.equal(found(p,'改过的摘要',catalog),1);
  p.enrichment.sourceAbstract = 'Wrong source';
  catalog[p.id].sourceTitle = 'Another title';
  delete catalog[v];
  assert.equal(found(p,'备用题名',catalog),1);
  delete catalog['doi:10.1234/demo'];
  assert.equal(found(p,'最后题名',catalog),1);
  assert.equal(found(p,'最后题名',{}),0);
});

test('changing an identifier or either source field invalidates stale keys and translations', () => {
  const p = example(), t = translation(p,'已有版本');
  const catalog = { [p.id]:t, 'doi:10.1234/demo':t, 'pmid:98765':t };
  assert.equal(found(p,'已有版本',catalog),1);
  p.id = 'record-b'; p.doi = '10.1234/Other'; p.pmid = '12345';
  assert.equal(found(p,'已有版本',catalog),0);
  catalog['pmid:12345'] = t;
  assert.equal(found(p,'已有版本',catalog),1);
  p.title = 'Corrected title';
  assert.equal(found(p,'已有版本',catalog),0);
  catalog[translationVersionKey(p)] = translation(p,'另一译文');
  assert.equal(found(p,'另一译文',catalog),1);
  p.abstract = 'Revised source';
  assert.equal(found(p,'另一译文',catalog),0);
  assert.equal(found(p,'revised source',catalog),1);
});

test('in-place changes to topics, author, journal and supplemental identifiers remain visible', () => {
  const p = { ...example(), provider:'openalex', sourceId:'W112230', journal:'Journal test' };
  for (const q of ['metabolic','other name','journal test','W112230']) assert.equal(found(p,q,{}),1);
  p.authors = 'New person'; p.topics[0] = 'synthetic'; p.journal = 'Different publication'; p.sourceId = 'W9021421';
  for (const q of ['metabolic','other name','journal test','W112230']) assert.equal(found(p,q,{}),0);
  for (const q of ['synthetic','new person','different publication','W9021421']) assert.equal(found(p,q,{}),1);
});

test('title evidence stays local to one result even with a successful alternative in the next row', () => {
  const rows=[{...example(),id:'a',title:'Alpha title'}, {...example(),id:'b',title:'Other',abstract:'Beta'},
    {...example(),id:'c',title:'Gamma',abstract:'Beta'}];
  const result=readingSearchResults(rows,'alpha OR beta OR (gamma AND missing)',{}, {titleFirst:true,locate:true});
  assert.equal(result.titleFirstCount,1);
  assert.deepEqual(result.matchedTerms(rows[1]),['beta']);
  assert.deepEqual(result.matchedTerms(rows[2]),['beta']);
  assert.deepEqual(result.papers.map(r=>r.id),['a','b','c']);
});
