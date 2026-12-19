import test from 'node:test';
import assert from 'node:assert/strict';
import { readingSearchResults } from '../dist/reader.js';
import { sourceFingerprint } from '../dist/enrichment.js';

const paper = (id, title, abstract = 'Results', extra = {}) => ({ id, title, abstract, ...extra });
const rank = (papers, query, translations = {}) =>
  readingSearchResults(papers, query, translations, { titleFirst: true, locate: true });
const ids = results => results.papers.map(p => p.id);

test('title priority retains all rows, keeps both groups stable and requires an abstract', () => {
  const rows = [
    paper('a', 'Index', 'Growth'), paper('b', 'Growth alone', ''), paper('c', 'Growth test'),
    paper('d', 'Growth notice', 'Text', { isRetraction: true }), paper('e', 'New growth'),
    paper('f', 'Another growth', '  '), paper('g', 'Index', 'Text', { journal: 'Growth' }),
  ];
  const snapshot = structuredClone(rows);
  const result = rank(rows, 'growth');
  assert.deepEqual(ids(result), ['c', 'e', 'a', 'b', 'd', 'f', 'g']);
  assert.equal(result.titleFirstCount, 2);
  assert.deepEqual(ids(readingSearchResults(rows, 'growth')), rows.map(p => p.id));
  assert.deepEqual(rows, snapshot);
});

test('an earlier OR abstract hit does not conceal a later positive title match', () => {
  const rows = [paper('a', 'Review', 'Alpha'), paper('b', 'Beta', 'Alpha and results')];
  const result = rank(rows, 'alpha OR beta');
  assert.deepEqual(ids(result), ['b','a']);
  assert.deepEqual(result.matchedTerms(rows[1]), ['alpha','beta']);
  const failed = rank(rows, 'alpha OR (beta AND impossible)');
  assert.deepEqual(ids(failed), ['a','b']);
  assert.equal(failed.titleFirstCount, 0);
  assert.deepEqual(failed.matchedTerms(rows[1]), ['alpha']);
});

test('negations, errors and identifier-only searches cannot promote records', () => {
  const rows = [paper('a', 'Target', 'Text', { doi: '10.1000/42' }), paper('b', 'Other', 'Target')];
  assert.equal(rank(rows, 'NOT (target AND missing)').titleFirstCount, 0);
  assert.equal(rank(rows, 'target AND (').titleFirstCount, undefined);
  const exact = rank(rows, 'https://doi.org/10.1000/42');
  assert.deepEqual(ids(exact), ['a']);
  assert.equal(exact.titleFirstCount, undefined);
});

test('only a version-matched Chinese title is eligible and changed English text revokes that evidence', () => {
  const rows = [paper('a', 'Studies', '研究词'), paper('b', 'Trends')];
  const catalog = { b: { sourceFingerprint: sourceFingerprint(rows[1]), sourceTitle: 'Trends',
    sourceAbstract: 'Results', titleZh: '研究词与趋势', abstractZh: '摘要' } };
  assert.deepEqual(ids(rank(rows, '研究词', catalog)), ['b','a']);
  rows[1].abstract = 'Corrected';
  assert.deepEqual(ids(rank(rows, '研究词', catalog)), ['a']);
  assert.equal(rank(rows, '研究词', catalog).titleFirstCount, 0);
});
