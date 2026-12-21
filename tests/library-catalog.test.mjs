import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pack from '../dist/catalog-pack.js';
import { catalogCitation, catalogIndex, catalogSearch, CATALOG_PROVIDERS, CATALOG_SIZE, decodeCatalog, readablePapers, titleKey, unpackRow, workKeys } from '../dist/library-catalog.js';
import { readingSearchResults } from '../dist/reader.js';
import { onlineCitation } from '../dist/online-search.js';

const common = { collection: 'Europe PMC', type: '期刊论文', title: 'An example publication title from a single journal',
  journal: 'Journal', pmcid: 'PMC12345', publishedAt: '2026-01-01' };
const pmc = { ...common, source: 'PMC', sourceId: common.pmcid, id: 'shell', abstract: '' };
const med = { ...common, source: 'MED', sourceId: '12346', id: 'main', pmid: '12346', doi: '10.1234/item', abstract: 'An abstract.' };

test('only a verified PMC companion disappears, with identities, saved references and ambiguous records preserved', () => {
  const records = [pmc, med];
  assert.deepEqual(readablePapers(records), [med]);
  assert.equal(records.length, 2);
  assert.deepEqual(readablePapers([pmc]), [pmc]);
  for (const variant of [{ journal: 'Other' }, { title: 'Other' }, { doi: '10.9999/other' }, { abstract: 'Text.' }, { pmid: '56789' }]) {
    const pair = [{ ...pmc, ...variant }, med];
    assert.deepEqual(readablePapers(pair), pair);
    assert.equal(catalogIndex({ current: pair }).records.length, 2);
  }
  const index = catalogIndex({ current: [pmc], earlier: [med] });
  for (const query of ['PMC12345', 'pmid:12346', 'https://doi.org/10.1234/ITEM']) {
    assert.deepEqual(catalogSearch(index.records, { query }).papers.map(r => r.paper), [med]);
  }
  assert.equal(readablePapers([pmc, med, { ...med, id: 'another' }]).length, 3);
});

test('two fields require the same publication and support Chinese and English aliases, literal and Boolean searches', () => {
  const current = ['lycopene and E. coli', 'lycopene and Escherichia coli', 'lycopene and Ecoli',
    'lycopene and the coliform group', 'E coli', 'lycopene', 'lycopene and 大肠杆菌'].map((title, i) =>
      ({ id: 'row-' + i, title, abstract: i === 5 ? 'E.coli' : '', topics: [] }));
  const { records } = catalogIndex({ current });
  const search = (query, within = '', options = {}) => catalogSearch(records, { query, within, ...options });
  for (const alias of ['大肠杆菌', '大肠埃希菌', 'E.coli', 'E. coli', 'Escherichia coli']) {
    assert.equal(search('番茄红素', alias).papers.length, 5);
    assert.equal(readingSearchResults(current, alias).papers.length, 6);
  }
  assert.equal(search('番茄红素+大肠杆菌').papers.length, 5);
  assert.equal(search('lycopene + E coli').papers.length, 5);
  assert.equal(search('lycopene', '大肠杆菌', { titleOnly: true }).papers.length, 4);
  assert.equal(search('lycopene', '大肠杆菌', { abstracts: true }).papers.length, 1);
  assert.equal(search('"E. coli"').papers.length, 1);
  assert.equal(search('lycopene AND NOT 大肠杆菌').papers.length, 1);
  assert.ok(search('lycopene AND').error);
  assert.ok(search('a'.repeat(513)).error);
  const hits = search('lycopene NOT excluded', '大肠杆菌');
  assert.equal(hits.counts.current, 5);
  assert.deepEqual(hits.evidence.get(current[0]), ['lycopene', 'e. coli']);
});

test('newer records and retraction notices take priority over an older title without mutating either input', () => {
  const row = [med.title, med.doi, '', '', '2026-01-01', med.journal, 1, '', ''];
  const current = Object.freeze([med]);
  const {records} = catalogIndex({ current, rows: [row, [row[0], '10.1234/another', ...row.slice(2)]] });
  assert.equal(records.length, 1);
  assert.equal(records[0].section, 'current');
  assert.equal(catalogIndex({ current: [{...med, isRetraction: true}], rows: [row] }).records.length, 0);
});

test('all fifty thousand compressed citations have validated source URLs and independent identifiers', async () => {
  const rows = await decodeCatalog(pack);
  assert.equal(CATALOG_SIZE, 50_000);
  assert.equal(rows.length, CATALOG_SIZE);
  const ids = new Set(), titles = new Set(), providers = new Set();
  for (const row of rows) {
    const paper = unpackRow(row);
    const citation = catalogCitation(paper);
    if (!citation?.url?.startsWith('https://') || !onlineCitation(citation)) assert.fail('Invalid citation ' + paper.doi);
    const keys = workKeys(paper);
    if (!keys.length || keys.some(id => ids.has(id))) assert.fail('Repeated identifier ' + keys[0]);
    keys.forEach(id => ids.add(id));
    const title = titleKey(paper.title);
    if (!title || titles.has(title)) assert.fail('Repeated title ' + title);
    assert.doesNotMatch(paper.title, /^(?:issue (?:editorial masthead|publication information)|(?:outside |inside )?(?:front |back )?cover image|thank you|publisher correction|author correction)\b/i);
    assert.doesNotMatch(paper.doi ?? '', /^10\.1371\/(?:image|issue)\./i);
    assert.doesNotMatch(paper.title, /^plos\b.{0,100}\bissue image\b/i);
    if (paper.source === 'PMC') assert.equal(paper.sourceId, paper.pmcid);
    if (paper.source === 'MED') assert.equal(paper.sourceId, paper.pmid);
    titles.add(title);
    providers.add(paper.provider);
  }
  assert.equal(titles.size, CATALOG_SIZE);
  assert.deepEqual(providers, new Set(CATALOG_PROVIDERS));
  const { records } = catalogIndex({ rows });
  const { papers } = catalogSearch(records, { query: '番茄红素', within: '大肠杆菌', titleOnly: true });
  assert.ok(papers.length > 1);
  assert.equal(new Set(papers.map(r => r.paper.doi).filter(Boolean)).size, papers.length);
  assert.equal(catalogSearch(records, { abstracts: true }).papers.length, 0);
  await assert.rejects(decodeCatalog('AA=='));
});

test('DOAJ uses validated source identifiers and ignores untrusted URLs', () => {
  const item = { provider: 'doaj', sourceId: 'a'.repeat(32), doi: med.doi, title: med.title, year: '2025', url: 'https://invalid.example/' };
  assert.equal(onlineCitation(item).url, 'https://doaj.org/article/' + item.sourceId);
  assert.equal(onlineCitation({ ...item, sourceId: '../test' }), null);
  assert.equal(onlineCitation({ ...item, doi: '10.1234/../example' }), null);
});

test('the recent collection window stays bounded and reads twice as many candidates in the same page budget', () => {
  const config = JSON.parse(readFileSync(new URL('../config/monitor.json', import.meta.url)));
  assert.equal(config.maxPapers, 500);
  assert.equal(config.pageSize * config.maxPages, 100);
  assert.equal(config.maxPages, 2);
});
