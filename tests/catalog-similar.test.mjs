import test from 'node:test';
import assert from 'node:assert/strict';
import { canFindSimilar, indexSimilarTitles, similarTitleIndex } from '../dist/catalog-similar.js';
import { catalogIndex, titleKey } from '../dist/library-catalog.js';
import links from '../dist/catalog-links.js';

const paper = (id, title, extra = {}) => ({
  id: 'fixture-' + id, title, doi: '10.1234/title-' + id,
  publishedAt: '2025-04-01', journal: 'Test Journal', topics: [], abstract: '', ...extra,
});
const filler = Array.from({ length: 42 }, (_, i) => paper('other' + i, 'Distinct unrelated record ' + i));
const corpus = (...current) => catalogIndex({ current: current.concat(filler) }).records;
const anchor = paper('s', 'Autumn rainfall and mountain records');
const paired = paper('p', 'Mountain rainfall in autumn landscapes');
const rival = paper('r', 'Mountain rainfall patterns in spring');
const rowOf = (records, paper) => records.find(row => row.paper === paper);

test('similar titles use multiple distinct common words and show the strongest original-title evidence', async () => {
  const justOne = paper('one', 'Autumn autumn autumn');
  const fragment = paper('part', 'Rainfalls in mountainous locations');
  const abstract = paper('a', 'Nonoverlapping weather observations', { abstract: paired.title });
  const records = corpus(anchor, paired, rival, justOne, fragment, abstract);
  const copy = structuredClone(records);
  const find = await indexSimilarTitles(records);
  const seed = rowOf(records, anchor);
  assert.ok(canFindSimilar(seed));
  assert.ok(!canFindSimilar(rowOf(records, justOne)));
  const found = find(seed);
  assert.deepEqual(found.map(x => x.row.paper), [paired, rival]);
  assert.deepEqual(new Set(found[0].words), new Set(['mountain', 'rainfall', 'autumn']));
  assert.equal(found[1].words.length, 2);
  assert.deepEqual(find(seed, r => r.paper === paired).map(x => x.row.paper), [rival]);
  assert.deepEqual(find(seed, () => true), []);
  assert.deepEqual(find({ ...seed }), []);
  assert.deepEqual(records, copy);
});

test('exclude notices, explicit withdrawals, counterpart DOIs and equivalent titles without affecting unrelated articles', async () => {
  const [pre, published] = links[0];
  const seed = { ...anchor, doi: pre, isPreprint: true };
  const journal = { ...paired, doi: published };
  const alert = paper('concern', 'Mountain rainfall regional concerns', { pmid: '20356753', doi: null });
  const hidden = paper('gone', 'Mountain rainfall measurements', { isRetraction: true });
  const withdrawn = paper('r2', 'Mapping mountain rainfall', { doi: '10.1371/journal.pone.0254678' });
  const sameTitle = paper('same', 'Autumn rainfall and mountain records!');
  const spacing = paper('spacing', 'Autumn rainfall and mountain re-cords');
  const records = corpus(seed, journal, alert, hidden, withdrawn, sameTitle, spacing, rival);
  assert.ok(rowOf(records, spacing));
  assert.notEqual(titleKey(spacing.title), titleKey(seed.title));
  assert.equal(titleKey(seed.title), titleKey(sameTitle.title));
  assert.equal(canFindSimilar(rowOf(records, alert)), false);
  const find = await indexSimilarTitles(records);
  assert.deepEqual(find(rowOf(records, seed)).map(x => x.row.paper), [rival]);
  assert.deepEqual(find(rowOf(records, alert)), []);
});

test('cap results at five independent works and reuse only the same snapshot', async () => {
  const many = Array.from({ length: 10 }, (_, i) => paper('alt' + i, 'Autumn mountain rainfall survey number ' + i));
  const records = corpus(anchor, ...many);
  const pending = similarTitleIndex(records);
  assert.equal(similarTitleIndex(records), pending);
  const find = await pending;
  const matches = find(rowOf(records, anchor));
  assert.equal(matches.length, 5);
  assert.equal(new Set(matches.map(r => r.row.paper.doi)).size, 5);
  const next = corpus(anchor, paired);
  const other = await similarTitleIndex(next);
  assert.notEqual(other, find);
  assert.deepEqual(other(rowOf(records, anchor)), []);
  assert.deepEqual(other(rowOf(next, anchor)).map(x => x.row.paper), [paired]);
});

test('normalized names count once, title terms stay local, and generic or empty titles give no suggestions', async () => {
  const a = paper('a1', 'E. coli archive trend');
  const b = paper('b1', 'Escherichia coli archive statistics');
  const c = paper('c1', 'Review of the study');
  const d = paper('d1', 'E.coli alone');
  const records = corpus(a, b, c, d);
  const lookup = await similarTitleIndex(records);
  const [result] = lookup(rowOf(records, a));
  assert.equal(result.row.paper, b);
  assert.deepEqual(new Set(result.words), new Set(['E. coli', 'archive']));
  assert.deepEqual(lookup(rowOf(records, c)), []);
  assert.deepEqual(lookup(rowOf(records, d)), []);
  assert.equal(canFindSimilar(null), false);
  assert.deepEqual((await indexSimilarTitles([]))(rowOf(records, a)), []);
});
