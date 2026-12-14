import test from 'node:test';
import assert from 'node:assert/strict';
import { readingSearchResults, searchReadingPapers } from '../dist/reader.js';
import { sourceFingerprint } from '../dist/enrichment.js';

const rows = [
  { id: 'red', title: 'Red book', abstract: 'Blue shelf', doi: '10.5555/book(red).x)', pmid: 74101, pmcid: 'PMC74101' },
  { id: 'green', title: 'Green book', abstract: 'Blue chair', doi: '10.5555/book2', pmid: 74102, pmcid: 'PMC74102' },
  { id: 'yellow', title: 'Yellow book', abstract: 'Red chair', doi: '10.5555/book3', pmid: 74103, pmcid: 'PMC74103' },
  { id: 'logicwords', title: 'and or not', abstract: 'A small book', doi: '10.5555/book4', pmid: 74104, pmcid: 'PMC74104' },
].map(p => ({ ...p, authors: '', journal: '', topics: [], type: 'book' }));
const ids = (q, papers = rows, catalog = {}) => searchReadingPapers(papers, q, catalog).map(p => p.id);

test('Boolean operators, precedence, grouping and quoted/lowercase literals', () => {
  assert.deepEqual(ids('red book'), ['red']);
  assert.deepEqual(ids('red AND book'), ['red', 'yellow']);
  assert.deepEqual(ids('red OR green'), ['red', 'green', 'yellow']);
  assert.deepEqual(ids('book AND NOT green'), ['red', 'yellow', 'logicwords']);
  assert.deepEqual(ids('red NOT green'), ['red', 'yellow']);
  assert.deepEqual(ids('NOT green'), ['red', 'yellow', 'logicwords']);
  assert.deepEqual(ids('(red OR green) AND chair'), ['green', 'yellow']);
  assert.deepEqual(ids('red OR green AND chair'), ['red', 'green', 'yellow']);
  assert.deepEqual(ids('"red OR green"'), []);
  assert.deepEqual(ids('and'), ['logicwords']);
  assert.deepEqual(ids('or'), ['logicwords']);
  assert.deepEqual(ids('not'), ['logicwords']);
});

test('Boolean expressions preserve exact identifiers including DOI suffix punctuation', () => {
  assert.deepEqual(ids('"10.5555/book(red).x)" AND book'), ['red']);
  assert.deepEqual(ids('PMID:74101 OR PMCID:PMC74102'), ['red', 'green']);
  assert.deepEqual(ids('10.5555/book2 OR green'), ['green']);
  assert.deepEqual(ids('10.5555/book(red).x AND blue'), []);
});

test('effective translations only; output order and uniqueness are stable', () => {
  const p = rows[0];
  const current = { sourceTitle: p.title, sourceAbstract: p.abstract, sourceFingerprint: sourceFingerprint(p), titleZh: '紫色藏书', abstractZh: '橙色书架', origin: 'assistant_translation' };
  const stale = { ...current, sourceFingerprint: 'stale', titleZh: '失效词' };
  const enriched = [{ ...p, enrichment: stale }, rows[1]];
  assert.deepEqual(ids('紫色 AND 藏书', enriched, { [p.id]: current }), [p.id]);
  assert.deepEqual(ids('失效词', enriched), []);
  assert.deepEqual(ids('book OR blue'), ['red', 'green', 'yellow', 'logicwords']);
  assert.deepEqual(ids('book OR blue'), ids('book OR blue'));
});

test('very deep grouping does not throw', () => {
  const q = '('.repeat(1500) + 'red' + ')'.repeat(1500);
  assert.doesNotThrow(() => ids(q));
  assert.ok(readingSearchResults(rows, q).error);
});

test('invalid expressions cannot broaden a negative search or silently drop a clause', () => {
  for (const q of ['green OR', 'red AND AND book', 'NOT ()', 'red OR (green', 'blue OR NOT',
    'NOT " "', 'green AND "blue', 'red) OR blue', 'red OR ()', 'NOT '.repeat(180) + 'red']) {
    const result = readingSearchResults(rows, q);
    assert.ok(result.error, q);
    assert.deepEqual(result.papers, [], q);
  }
});

test('grouping and exclusions agree with independent ordered set operations', () => {
  const papers = rows.map((p, i) => ({ ...p, title: ['red', 'blue', 'blue', 'plain'][i],
    doi: null, abstract: ['yellow', 'yellow', 'green', 'black'][i] }));
  const withText = q => new Set(ids(q, papers));
  const red = withText('red'), blue = withText('blue'), green = withText('green');
  const all = papers.map(p => p.id);
  assert.deepEqual(ids('red OR blue AND green', papers), all.filter(id => red.has(id) || (blue.has(id) && green.has(id))));
  assert.deepEqual(ids('(red OR blue) AND green', papers), all.filter(id => (red.has(id) || blue.has(id)) && green.has(id)));
  assert.deepEqual(ids('（red OR blue） AND green', papers), ['yellow']);
  assert.deepEqual(ids('green AND（blue OR red）', papers), ['yellow']);
  assert.deepEqual(ids('(red OR blue) NOT (green OR black)', papers), ['red', 'green']);
  assert.deepEqual(ids('NOT (red OR blue)', papers), ['logicwords']);
  assert.deepEqual(ids('NOT NOT red', papers), ['red']);
  assert.deepEqual(ids('red OR red OR red', papers), ['red']);
  assert.deepEqual(ids('red or blue', papers), []);
});

test('compound identifiers never match longer identifier prefixes or copies inside text', () => {
  const extra = { ...rows[0], id: 'longer', doi: rows[1].doi + '0', pmid: '741010', pmcid: 'PMC741020',
    title: 'PMID:74101 or PMC74102 in text' };
  const collection = [...rows, extra];
  assert.deepEqual(ids('(PMID: 74101 OR PMC74102) AND book', collection), ['red', 'green']);
  assert.deepEqual(ids('https://doi.org/10.5555/book2 OR PMID:74101', collection), ['red', 'green']);
  assert.deepEqual(ids('10.5555/book2 OR 10.5555/book3', collection), ['green', 'yellow']);
  assert.deepEqual(ids('PMID:74101 AND NOT 10.5555/book2', collection), ['red']);
  assert.deepEqual(ids('10.5555/book(red).x OR 10.5555/book2', collection), ['green']);
});

test('unquoted parentheses within ordinary titles remain searchable', () => {
  const set = [{ ...rows[0], title: 'Book (red) cover AND shelf' }];
  assert.deepEqual(ids('Book (red) cover', set), ['red']);
  assert.deepEqual(ids('Book (red) AND shelf', set), ['red']);
  assert.deepEqual(ids('"cover AND shelf" OR green', set), ['red']);
});
