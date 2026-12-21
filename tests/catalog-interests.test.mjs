import test from 'node:test';
import assert from 'node:assert/strict';
import * as interest from '../dist/search-interests.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';
import { recommendationId, rankRecommendations } from '../dist/recommendations.js';

const start = Date.parse('2026-12-20'), day = 86_400_000;
const row = (id, title, abstract = '') => ({ id, title, abstract, doi: '10.1234/' + id, publishedAt: '2026-12-20',
  journal: 'Example Journal', authors: 'Reader Author', topics: ['synthetic'] });
const x = row('x', 'Ocean mapping'), y = row('y', 'Carbon cycle');
const both = row('both', 'Ocean mapping and the carbon cycle');
const mixed = row('mixed', 'Ocean observations', 'The carbon cycle');
const other = row('other', 'Climate survey');
const sample = [x, y, both, mixed, other];
function capture(query, within, papers = sample, excluded) {
  const { records } = catalogIndex({ current: papers });
  const filters = { query, within };
  return interest.catalogInterest(catalogSearch(records, filters), {}, excluded);
}
function memory() {
  const map = new Map();
  const storage = { getItem: key => map.get(key) ?? null, setItem: (k, v) => map.set(k, v) };
  const prefs = interest.searchPreferences(storage, 'test');
  return { prefs, storage };
}
test('two positive catalog fields must match on the same paper to affect recommendations', () => {
  const { prefs } = memory();
  assert.ok(prefs.update(capture('ocean', 'carbon cycle'), start));
  const scores = interest.searchScores(sample, prefs.read(start), {}, start);
  assert.deepEqual([...scores.keys()], ['both', 'mixed']);
  assert.equal(scores.get('both').days, 2 * scores.get('mixed').days);
  assert.equal(scores.get('both').term, 'ocean + carbon cycle');
  assert.equal(interest.searchScores(sample, prefs.read(start + day * 14), {}, start + day * 14).size, 0);
});

test('keep the matching Boolean branch together and never retain negations, identifiers, authors or failed alternatives', () => {
  assert.deepEqual(capture('ocean + carbon cycle', ''), { groups: [['ocean', 'carbon cycle']] });
  const record = row('place', 'Desert carbon cycle');
  const change = capture('((ice AND missing) OR ocean OR desert) NOT blocked', 'carbon cycle', [both, record]);
  assert.deepEqual(change, { groups: [['ocean', 'carbon cycle'], ['desert', 'carbon cycle']] });
  assert.deepEqual(capture('AU:Reader', 'ocean'), { groups: [['ocean']] });
  assert.deepEqual(capture('JOURNAL:"Example Journal"', 'ocean'), { groups: [['ocean']] });
  assert.deepEqual(capture(both.doi, 'ocean'), { groups: [['ocean']] });
  assert.equal(capture(both.doi, ''), null);
  assert.equal(capture('ocean AND', ''), null);
  assert.equal(capture('ocean', 'missing'), null);
  assert.equal(capture('ocean', 'carbon', sample, () => true), null);
  assert.equal(capture('ocean', 'carbon', [{ ...both, isRetraction: true }]), null);
  assert.equal(capture('ocean', 'carbon', [{ ...both, doi: null, pmid: '20356753' }]), null);
  const tooMany = row('many', 'Ocean mapping carbon cycle survey');
  assert.equal(capture('ocean AND mapping AND carbon AND cycle AND survey', '', [tooMany]), null);
  assert.equal(capture('ocean', 'study', [row('stop', 'Ocean study')]), null);
});

test('equivalent aliases are one interest and abbreviations require evidence at actual word boundaries', () => {
  const { prefs } = memory();
  const text = ['E. coli', 'E.coli', 'Escherichia coli', '大肠杆菌', '大肠埃希氏菌'];
  const papers = text.map((alias, i) => row('a' + i, alias + ' records'));
  for (const paper of papers) assert.ok(prefs.update(capture('大肠杆菌', '', [paper]), start));
  const settings = prefs.read(start);
  assert.equal(settings.items.length, 1);
  const negatives = ['Escherichia coliform', 'ecological data', 'E. coliforms', 'precoli'];
  assert.deepEqual([...interest.searchScores(papers.concat(negatives.map((t, i) => row('n' + i, t))), settings, {}, start).keys()],
    papers.map(p => p.id));
  assert.equal(capture('AI', '', [row('ai', 'Chain measurements')]), null);
  assert.equal(capture('cell', 'protein', [row('p', 'Cellulose proteinase')]), null);
  const plural = row('pl', 'Cells and proteins');
  assert.ok(prefs.update(capture('cell', 'protein', [plural]), start));
  const cases = [plural, row('singular', 'Protein in a cell'), row('partial', 'Cells and proteinase'), row('miss', 'Cellulose proteins')];
  assert.deepEqual([...interest.searchScores(cases, prefs.read(start), {}, start).keys()], ['pl', 'singular']);
});

test('preserve independent interests, reverse-order matches and the original 12-word budget without splitting groups', () => {
  const { prefs, storage } = memory();
  const second = interest.searchPreferences(storage, 'test');
  assert.ok(prefs.update({ terms: ['ocean'] }, start));
  assert.ok(prefs.update(capture('ocean', 'carbon cycle'), start));
  assert.ok(second.update(capture('carbon cycle', 'ocean'), start + day));
  assert.deepEqual(prefs.read(start + day).items.map(interest.interestLabel), ['carbon cycle + ocean', 'ocean']);
  assert.ok(second.update({ remove: 'carbon cycle + ocean' }, start + day));
  assert.deepEqual(prefs.read(start + day).items.map(interest.interestLabel), ['ocean']);
  prefs.update({ clear: true }, start + day);
  for (let i = 0; i < 8; i++) prefs.update({ groups: [['ocean', 'region' + i]] }, start + day);
  const saved = second.read(start + day).items;
  assert.equal(saved.length, 6);
  assert.deepEqual(saved.map(item => item.also), [['region7'], ['region6'], ['region5'], ['region4'], ['region3'], ['region2']]);
  second.update({ terms: ['recent'] }, start + day);
  assert.equal(prefs.read(start + day).items.filter(item => item.also).length, 5);
  prefs.update({ weight: 0 }, start + day);
  second.update(capture('ocean', 'carbon cycle'), start + day);
  assert.deepEqual(prefs.read(start + day).items, []);
  assert.equal(prefs.read(start + day).weight, 0);
});

test('untrusted groups are never split, auto-repaired or allowed to overwrite a blocked preference store', () => {
  const { prefs, storage } = memory();
  for (const also of ['a', [], {}, null, ['other', 'two', 'three', 'four'], ['example@domain.test'], ['ocean'], ['123456']]) {
    const raw = JSON.stringify({ version: 1, weight: 2, picks: true, items: [{ term: 'ocean', also, at: start }] });
    storage.setItem('test', raw);
    assert.ok(prefs.read(start).unavailable);
    assert.equal(prefs.update(capture('ocean', 'carbon cycle'), start), false);
    assert.equal(storage.getItem('test'), raw);
  }
  assert.ok(prefs.update({ reset: true }, start));
  assert.equal(prefs.update({ groups: [['ocean', 'id:123456']] }, start), false);
  assert.ok(!storage.getItem('test').includes('123456'));
});

test('feedback must support the entire group on one other paper and is removable without another history', () => {
  const { prefs } = memory();
  prefs.update(capture('ocean', 'carbon cycle'), start);
  const candidate = row('future', 'Weather notes', 'Ocean and carbon cycle');
  const scores = interest.searchScores([candidate], prefs.read(start), {}, start);
  const rank = (votes = [], knownPapers = []) => rankRecommendations([candidate], votes.map(p => ({
    id: recommendationId(p), title: p.title, choice: 1,
  })), new Map(), { searches: scores, knownPapers })[0].search;
  const original = rank();
  assert.equal(rank([x, y]).days, original.days);
  assert.equal(rank([both]).days, 2 * original.days);
  assert.equal(rank([mixed], [mixed]).source, '喜欢');
  assert.equal(rank([both], [{ ...both, isRetraction: true }]).days, original.days);
  assert.equal(rank().days, original.days);
});
