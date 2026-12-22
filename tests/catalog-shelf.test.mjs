import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogCitation, catalogDefaults, catalogIndex, catalogRanking, catalogSearch, savedCatalogScope } from '../dist/library-catalog.js';
import { catalogWatchStore } from '../dist/catalog-saved.js';
import { restoreOnlineCitations } from '../dist/online-search.js';

const article = { collection: 'Europe PMC', title: 'A new climate forecasting benchmark', type: 'Article',
  journal: 'Climate', pmcid: 'PMC987123', publishedAt: '2026-02-01' };
const shell = { ...article, source: 'PMC', sourceId: article.pmcid, id: 'epmc:PMC:PMC987123', abstract: '' };
const full = { ...article, source: 'MED', sourceId: '1234567', id: 'doi:10.1234/climate',
  pmid: '1234567', doi: '10.1234/climate', abstract: 'Climate models.' };
const archive = [
  ['Weather prediction', '10.1234/weather', '1234568', 'PMC345678', '2024-11-05', 'Forecasts', 1, '', ''],
  ['Dataset of rainfall', '', '1234569', '', '2025-05-12', 'Climate', 0, 'MED', ''],
  ['Weather report', '', '', '', '2023-07-18', 'Reports', 0, 'AGR', 'AGR0012'],
];
const { records, companions } = catalogIndex({ current: [shell], earlier: [full], rows: archive });
const names = rows => rows.map(r => r.paper.title);

test('saved scope reopens historical citations through the public index after a storage round trip', () => {
  const online = records.filter(r => r.section === 'archive').map(r => catalogCitation(r.paper));
  const { items, skipped } = restoreOnlineCitations(JSON.parse(JSON.stringify(online)));
  assert.equal(skipped, 0);
  assert.ok(!items.some(p => p.pmcid));
  const shelf = { bookmarks: ['pmid:1234567', 'doi:10.1234/CLIMATE', shell.id, 'doi:10.1234/absent'], online: items.reverse() };
  const snapshot = JSON.stringify([shelf, records]);
  const scope = savedCatalogScope(records, shelf, companions);
  assert.equal(scope.total, 7);
  assert.equal(scope.missing, 1);
  assert.equal(scope.merged, 2);
  assert.deepEqual(scope.rows, records);
  assert.equal(scope.rows[0].paper, full);
  assert.equal(scope.rows[2].paper.pmcid, 'PMC345678');
  assert.equal(JSON.stringify([shelf, records]), snapshot);
  assert.deepEqual(savedCatalogScope(records, {}).rows, []);
});

test('a shared title, a PMCID by itself or contradictory metadata never substitutes for an exact match', () => {
  const common = { id: 'unrelated', title: full.title };
  const online = [
    common, { ...common, pmcid: full.pmcid },
    { ...common, doi: full.doi, title: 'A different climate paper' },
    { ...common, doi: full.doi, pmid: '1234569' },
    { ...common, doi: full.doi, pmid: '7500000' },
    { ...common, source: 'MED', sourceId: '1234569', doi: full.doi },
    { ...common, doi: full.doi, pmcid: 'PMC3000' },
    { ...common, publishedDoi: full.doi, doi: '10.1234/preprint' },
  ];
  const scope = savedCatalogScope(records, { online }, companions);
  assert.equal(scope.missing, online.length);
  assert.equal(scope.rows.length, 0);
  const ambiguous = [records[0], { ...records[0], paper: { ...full, id: 'other' } }];
  assert.deepEqual(savedCatalogScope(ambiguous, { bookmarks: ['pmid:1234567'] }).rows, []);
  const separate = catalogIndex({ current: [shell, { ...full, journal: 'Unrelated journal' }] });
  assert.equal(separate.companions.size, 0);
  assert.deepEqual(savedCatalogScope(separate.records, { bookmarks: [shell.id] }, separate.companions).rows.map(r => r.paper), [shell]);
});

test('PMC availability composes with Boolean expressions and saved filters without teaching a keyword', () => {
  const base = catalogSearch(records, { query: 'HAS:PMC' });
  assert.deepEqual(names(base.papers), [full.title, 'Weather prediction']);
  assert.equal(base.evidence.size, 0);
  assert.equal(catalogRanking(base, { query: 'HAS:PMC' }).title, 0);
  assert.deepEqual(names(catalogSearch(records, { query: 'weather AND NOT HAS:PMC' }).papers), ['Weather report']);
  assert.deepEqual(names(catalogSearch(records, { query: 'rainfall OR HAS:PMC' }).papers), [full.title, 'Dataset of rainfall', 'Weather prediction']);
  assert.deepEqual(catalogSearch(records, { query: '"HAS:PMC"' }).papers, []);
  assert.deepEqual(catalogSearch(records, { query: 'HAS:PMC345678' }).papers, []);
  assert.deepEqual(names(catalogSearch(records, { query: 'PMC345678' }).papers), ['Weather prediction']);
  const filters = { ...catalogDefaults, query: 'weather', within: 'has：PMC', titleOnly: true, section: 'archive' };
  const storage = { raw: null, getItem() { return this.raw; }, setItem(_, raw) { this.raw = raw; } };
  assert.equal(catalogWatchStore(storage).add('Maps', filters, '2026-12-20T00:00:00Z'), '');
  const restored = catalogWatchStore(storage).items[0].filters;
  assert.deepEqual(restored, filters);
  const result = catalogSearch(records, restored);
  assert.deepEqual(names(result.papers), ['Weather prediction']);
  assert.deepEqual(result.matchedTerms(result.papers[0]), ['weather']);
});
