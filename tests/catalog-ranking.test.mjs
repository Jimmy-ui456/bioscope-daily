import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceFingerprint } from '../dist/enrichment.js';
import { catalogIndex, catalogRanking, catalogSearch } from '../dist/library-catalog.js';

const record = (id, title, abstract = '', n = 1) => ({
  id, title, abstract, topics: [], authors: 'Li M', publishedAt: '2026-01-' + String(n).padStart(2, '0'),
});
const current = [
  record('a', 'A new dataset', 'AI and prediction', 6),
  record('b', 'AI and prediction', '', 5),
  record('c', 'AI for weather', 'Weather prediction', 4),
  record('d', 'Weather prediction by AI', 'Abstract', 3),
  record('e', 'AI in prediction', 'Abstract', 2),
  record('f', 'Prediction error', '', 1),
];
const { records } = catalogIndex({ current });
function sorted(rows, options) {
  const base = catalogSearch(rows, options);
  const rank = catalogRanking(base, options);
  return { base, rank, title: rank.ordered('title'), readable: rank.ordered('readable') };
}
const ids = result => result.papers.map(row => row.paper.id);

test('catalog ordering promotes matches satisfying both fields and preserves order inside each group', () => {
  const { base, rank, title, readable } = sorted(records, { query: 'AI', within: 'prediction' });
  assert.equal(rank.title, 3);
  assert.equal(rank.readable, 2);
  assert.deepEqual(ids(base), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(ids(title), ['b', 'd', 'e', 'a', 'c']);
  assert.deepEqual(ids(readable), ['d', 'e', 'a', 'b', 'c']);
  assert.equal(rank.ordered('date'), base);
  assert.equal(title.counts, base.counts);
  assert.equal(readable.evidence, base.evidence);
  assert.equal(sorted(records, { query: 'AI + prediction' }).rank.title, 3);
  assert.equal(sorted(records, { query: 'AI', within: 'prediction', abstracts: true }).rank.title, 2);
});

test('OR traces later successful title branches, NOT continues excluding on the original field scope', () => {
  const group = catalogIndex({ current: [
    record('a', 'AI survey', 'Excluded model', 4),
    record('b', 'Protein atlas', 'A model', 3),
    record('c', 'AI and weather', 'Model', 2),
    record('d', 'Incidental text', 'Model', 1),
  ] }).records;
  const { rank, title } = sorted(group, { query: 'model OR (AI AND NOT excluded) OR protein' });
  assert.equal(rank.title, 2);
  assert.deepEqual(ids(title), ['b', 'c', 'a', 'd']);
  assert.deepEqual(title.matchedTerms(title.papers[0]), ['protein']);
  assert.equal(sorted(group, { query: 'NOT missing' }).rank.title, 0);
  assert.equal(sorted(group, { query: 'AUTH:Li' }).rank.title, 0);
  assert.equal(sorted(group, { query: 'AUTH:Li OR protein' }).rank.title, 1);
  assert.equal(sorted(group, { query: 'AI AND' }).title.papers.length, 0);
});

test('metadata, identifiers and partial title-only alternatives do not earn positive credit', () => {
  const data = catalogIndex({ current: [
    { ...record('1', 'Chain analysis', 'AI', 2), pmid: '12345678' },
    { ...record('2', 'Review of AI', 'Article'), pmid: '12345679' },
  ] }).records;
  const { rank, title } = sorted(data, { query: 'AI AND AUTH:Li' });
  assert.equal(rank.title, 1);
  assert.deepEqual(ids(title), ['2', '1']);
  assert.equal(sorted(data, { query: '12345678 OR 12345679' }).rank.title, 0);
  const rows = data.map(row => row.paper.id === '1' ? { ...row, texts: [row.texts[0], 'ai', '人工智能', ''] } : row);
  assert.equal(sorted(rows, { query: '人工智能 OR AI' }).rank.title, 2);
});

test('late title matches gain visible evidence without expanding or replacing the learning sample', () => {
  const docs = Array.from({ length: 28 }, (_, i) => record(String(i), i > 23 ? 'Prediction' : 'Background', 'Prediction'));
  const group = catalogIndex({ current: docs }).records;
  const { base, readable } = sorted(group, { query: 'prediction' });
  assert.equal(base.evidence.size, 24);
  assert.equal(readable.papers[0].paper.id, '24');
  assert.equal(readable.evidence.has(docs[24]), false);
  assert.deepEqual(readable.matchedTerms(readable.papers[0]), ['prediction']);
  assert.equal(readable.evidence.size, 24);
  assert.equal(readable.evidence, base.evidence);
});

test('on-site reading groups verified bilingual abstracts, originals and citations in date order', () => {
  const rows = [
    record('cite', 'Reference only', '', 9),
    record('original', 'Early view', 'Abstract', 8),
    record('translated', 'Old view', 'Abstract', 7),
    record('stale', 'Revised wording', 'Abstract', 6),
    record('blank', 'Whitespace', '  ', 5),
    record('titleOnly', 'Translation in progress', 'Original', 4),
    record('old', 'Old paper', 'Text', 3),
    record('spaces', 'Blank translation', 'Source', 2),
  ];
  const translated = (p, abstractZh = '摘要') => ({
    titleZh: '译题', abstractZh, sourceFingerprint: sourceFingerprint(p),
    sourceTitle: p.title, sourceAbstract: p.abstract,
  });
  const translations = {
    translated: translated(rows[2]), old: translated(rows[6]),
    stale: { ...translated(rows[3]), sourceAbstract: 'Replaced abstract' },
    blank: translated(rows[4]), titleOnly: translated(rows[5], ''), spaces: translated(rows[7], '  '),
  };
  const indexed = catalogIndex({ current: rows.slice(0, 5), earlier: rows.slice(5), translations }).records;
  const { rank, base } = sorted(indexed, { author: 'Li' });
  assert.equal(rank.title, 0);
  assert.equal(rank.bilingual, 2);
  assert.equal(rank.abstracts, 6);
  assert.equal(rank.canGroupReading, true);
  const local = rank.ordered('local');
  assert.deepEqual(ids(local), ['translated', 'old', 'original', 'stale', 'titleOnly', 'spaces', 'cite', 'blank']);
  assert.equal(local.evidence, base.evidence);
  assert.equal(local.counts, base.counts);
  assert.deepEqual(ids(rank.ordered('date')), rows.map(p => p.id));
  const earlier = sorted(indexed, { section: 'earlier', abstracts: true }).rank;
  assert.equal(earlier.bilingual, 1);
  assert.equal(earlier.abstracts, 3);
  assert.deepEqual(ids(earlier.ordered('local')), ['old', 'titleOnly', 'spaces']);
  const retry = sorted(catalogIndex({ current: rows }).records, {});
  assert.equal(retry.rank.bilingual, 0);
  assert.equal(retry.rank.canGroupReading, true);
  assert.deepEqual(ids(retry.rank.ordered('local')), ['original', 'translated', 'stale', 'titleOnly', 'old', 'spaces', 'cite', 'blank']);
});

test('on-site order preserves the learned sample, late highlights and single-group identity', () => {
  const docs = Array.from({ length: 29 }, (_, i) => record(String(i), 'Forecast ' + i, 'Weekly prediction'));
  const last = docs.at(-1);
  const { records } = catalogIndex({ current: docs, translations: {
    [last.id]: { sourceFingerprint: sourceFingerprint(last), titleZh: '天气预报', abstractZh: '每周预测' },
  } });
  const { rank, base } = sorted(records, { query: 'prediction' });
  const local = rank.ordered('local');
  assert.equal(rank.bilingual, 1);
  assert.equal(rank.abstracts, 29);
  assert.equal(local.papers[0].paper, last);
  assert.equal(local.evidence, base.evidence);
  assert.equal(local.evidence.size, 24);
  assert.equal(local.evidence.has(last), false);
  assert.deepEqual(local.matchedTerms(local.papers[0]), ['prediction']);
  for (const group of [[], records.slice(0, 20), records.slice(-1)]) {
    const same = sorted(group, {});
    assert.equal(same.rank.canGroupReading, false);
    assert.equal(same.rank.ordered('local'), same.base);
  }
});
