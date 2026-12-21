import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogIndex, catalogSearch, titleKey } from '../dist/library-catalog.js';
import { exportCitation } from '../dist/catalog-export.js';

const citations = papers => catalogIndex({
  current: papers.map((p, i) => ({
    id: 'record-' + i, title: 'Record ' + i, url: 'https://example.org/' + i, ...p,
  })),
}).records;

test('byline shortcuts agree with punctuation, Unicode, spacing and exact surname boundaries', () => {
  const records = citations([
    { authors: '  Li J, Lopez M. ' }, { authors: 'LI J, Lopez M.' },
    { authors: 'Li J, López M.' }, { authors: 'Ｌｉ J, Lo\u0301pez M.' },
    { authors: 'Li\tJ, Lopez   M.' }, { authors: 'Liu J, Lo.pez M.' },
    { authors: 'Marcel·lí I.' }, { authors: 'Li  J., Lopez M.' },
  ]);
  const count = author => catalogSearch(records, { author }).papers.length;
  assert.equal(count('Li'), 6);
  assert.equal(count('Li J.'), 6);
  assert.equal(count('Lopez M'), 7);
  assert.equal(count('Marcelli'), 1);
  assert.equal(count('M'), 7);
  assert.equal(count('pez'), 0);
  assert.equal(count('.'), 0);
});

test('reused names follow refreshed metadata and Crossref comma rules without changing paper objects', () => {
  const records = citations([{ journal: 'Microb Cell Fact' }, { journal: 'Microbial Cell Factories' }]);
  const first = records[0].paper;
  const count = (author, journal) => catalogSearch(records, { author, journal }).papers.length;
  assert.equal(count('Diaz'), 0);
  Object.assign(first, { provider: 'crossref', authors: 'Díaz, Ana; Li, A.' });
  assert.equal(count('Diaz'), 1);
  assert.equal(count('Diaz Ana'), 1);
  assert.equal(count('Diaz, Ana'), 1);
  assert.equal(count('Li A'), 1);
  assert.equal(count('', 'Microb Cell Fact'), 2);
  first.provider = 'europepmc';
  assert.equal(count('Diaz Ana'), 0);
  assert.equal(count('Diaz, Ana'), 1);
  first.authors = 'Li J, Müller A.';
  first.journal = 'Microb Cell Fact Commun';
  const before = structuredClone(first);
  assert.equal(count('Diaz'), 0);
  assert.equal(count('Muller'), 1);
  assert.equal(count('Muller', 'Microbial Cell Factories'), 0);
  assert.equal(count('', 'Microb Cell Fact'), 1);
  assert.deepEqual(first, before);
});

test('journal and author predicates stay isolated across Boolean branches and large venue lists', () => {
  const rows = Array.from({ length: 4100 }, (_, i) => ({ journal: 'Series ' + i, authors: 'Park J.' }));
  const records = citations([...rows, { journal: 'Series 4099', authors: 'Wang J.' }]);
  const result = catalogSearch(records, { query: '(JOURNAL:"Series 1" OR JOURNAL:"Series 4099") NOT AU:Park' });
  assert.equal(result.papers.length, 1);
  assert.equal(result.papers[0].paper.authors, 'Wang J.');
  assert.equal(result.evidence.size, 0);
  assert.equal(catalogSearch(records, { journal: 'Series 4099' }).papers.length, 2);
});

test('identical search and comparison titles still handle Unicode, markup and repeated spaces', () => {
  const rows = [
    ['  Field  report ', '10.1234/a'], ['Ｆｉｅｌｄ report', '10.1234/b'],
    ['Cell–data', '10.1234/c'], ['Cell &lt;i&gt;data&lt;/i&gt;', '10.1234/d'],
    ['Letters &amp;lt;em&amp;gt;Li&amp;lt;/em&amp;gt;', '10.1234/e'],
  ].map(([title, doi]) => [title, doi, '', '', '2020', '', 1, '', '']);
  const { records } = catalogIndex({ rows });
  assert.equal(records.length, 3);
  assert.deepEqual(records.map(r => r.titleText), ['field report', 'cell-data', 'letters li']);
  assert.equal(titleKey('Cell—data'), 'cell data');
  assert.equal(catalogSearch(records, { query: 'Ｆｉｅｌｄ' }).papers.length, 1);
  assert.equal(catalogSearch(records, { query: 'letters li' }).papers.length, 1);
});

test('integer publication years sort and export with year precision only', () => {
  const records = citations([{ year: '2019' }, { year: 2021 }, { year: 2020 }]);
  assert.deepEqual(records.map(r => r.date), ['2021', '2020', '2019']);
  const { papers } = catalogSearch(records, { fromYear: 2020, toYear: 2020 });
  assert.equal(papers.length, 1);
  assert.equal(exportCitation(papers[0]).date, '2020');
  assert.equal(exportCitation(citations([{ year: 20202 }])[0]).date, '');
});
