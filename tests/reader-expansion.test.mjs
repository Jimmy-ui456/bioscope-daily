import test from 'node:test';
import assert from 'node:assert/strict';
import { readingSearchResults, searchReadingPapers } from '../dist/reader.js';
import { sourceFingerprint } from '../dist/enrichment.js';

const docs = [
  { id: 'zh', title: '机器学习词汇', abstract: 'Machine learning' },
  { id: 'en', title: 'Library index', abstract: 'A machine learning reference', pmid: '441' },
  { id: 'dash', title: 'Machine-learning index', abstract: 'Machine learning' },
  { id: 'journal', title: 'Atlas', journal: 'Machine Learning', authors: 'Machine Learning' },
  { id: 'split', title: 'Using a machine', abstract: 'Learning from maps' },
  { id: 'label', title: 'Charts', topics: ['bioai'] },
];
const find = (q, papers = docs, catalog = {}) => readingSearchResults(papers, q, catalog, { suggestBilingual: true });
const ids = result => result.papers.map(paper => paper.id);

test('原词命中不扩写，预告和实际联查均按论文去重并遵循当前筛选', () => {
  const plain = find('机器学习');
  assert.deepEqual(ids(plain), ['zh']);
  assert.equal(plain.expansion.extra, 2);
  const expanded = find(plain.expansion.query);
  assert.deepEqual(ids(expanded), ['zh', 'en', 'dash']);
  assert.equal(expanded.originalTerm, '机器学习');
  assert.equal(expanded.expansion, undefined);
  assert.deepEqual(ids(find(expanded.originalTerm)), ['zh']);
  const subset = [docs[1], docs[3], docs[4]];
  const empty = find('机器学习', subset);
  assert.deepEqual(ids(empty), []);
  assert.equal(empty.expansion.extra, 1);
  assert.deepEqual(ids(find(empty.expansion.query, subset)), ['en']);
  assert.equal(find('机器学习', [docs[0]]).expansion, undefined);
});

test('题名摘要条件支持中英字段、引号和布尔运算，不把期刊、跨字段拼接或方向标签作命中', () => {
  assert.deepEqual(ids(find('TIAB:"machine learning"')), ['zh', 'en', 'dash']);
  assert.deepEqual(ids(find('题名摘要：machine learning')), ['zh', 'en', 'dash']);
  assert.deepEqual(ids(find('tiab:machine learning AND PMID: 441')), ['en']);
  assert.deepEqual(ids(find('(TIAB:机器学习 OR TIAB:"machine-learning") NOT TIAB:词汇')), ['dash']);
  assert.deepEqual(ids(find('TIAB:"AI for Biology"')), []);
  assert.deepEqual(ids(find('"TIAB:charts"', [{ id: 'literal', title: 'TIAB:charts' }])), ['literal']);
  assert.deepEqual(ids(find('TIAB:"A AND B"', [{ id: 'operator', title: 'A AND B' }])), ['operator']);
  for (const q of ['TIAB:', '题名摘要:  ', 'TIAB:""', 'TIAB:"partial']) assert.ok(find(q).error, q);
});

test('只在中译与原文版本一致时提供反向联查，匹配原词时不展示多余选项', () => {
  const paper = { id: 'v', title: 'A reference', abstract: 'Data.' };
  const catalog = { v: { sourceFingerprint: sourceFingerprint(paper), sourceTitle: paper.title,
    sourceAbstract: paper.abstract, titleZh: '机器学习词汇', abstractZh: '参考条目。' } };
  const result = find('Machine Learning', [paper], catalog);
  assert.equal(result.expansion.extra, 1);
  assert.deepEqual(searchReadingPapers([paper], result.expansion.query, catalog), [paper]);
  assert.equal(find('Machine Learning', [{ ...paper, abstract: 'Updated.' }], catalog).expansion, undefined);
  for (const q of ['"机器学习"', 'TIAB:机器学习', '机器学习 OR 未知词', '机器学习 NOT maps', 'PMID: 441', '10.1234/yeast']) {
    assert.equal(find(q).expansion, undefined);
  }
});
