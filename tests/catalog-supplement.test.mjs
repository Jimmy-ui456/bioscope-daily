import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';
import { discoveryView } from '../dist/discovery.js';
import { exportCitation } from '../dist/catalog-export.js';
import { collectDiscoveries } from '../backend/discovery.mjs';

const date = '2026-12-15';
const doi = '10.1234/survey.1';
const record = { date, doi, title: 'A library survey of synthetic biology journals' };
const crossref = { version: 1, from: date, through: '2026-12-16', directions: [
  { id: 'synthetic', status: 'ok', hits: 1, received: 1, eligible: 1, fresh: 1, records: [record] },
] };
const alex = { id: 'https://openalex.org/W3025', doi: 'https://doi.org/10.1234/title',
  title: 'A bibliometric analysis of metabolic engineering', publication_date: date, type: 'article', is_retracted: false };
const paper = { server: 'bioRxiv', doi: '10.64898/2026.12.15.124567', version: '1', date, license: 'cc_by',
  title: 'A synthetic biology glossary', type: 'new results', authors: 'A Author', abstract: 'A glossary of research terms.' };
function run({ articles = [], preprints = [], day = 17, ...options } = {}) {
  return collectDiscoveries({ at: new Date('2026-12-' + day + 'T00:00Z'), known: [], wait: async () => {},
    fetchImpl: async url => url.includes('openalex.org') ? Response.json({ results: articles })
      : url.includes('biorxiv.org') ? Response.json({ messages: [{ status: 'ok' }], collection: preprints })
        : new Response('<feed></feed>'), ...options });
}

test('Crossref journal records are searchable, exportable and safe without discovery data', () => {
  const data = structuredClone(crossref);
  Object.assign(data.directions[0].records[0], { url: 'javascript:0', authors: 'Not supplied' });
  const supplements = catalogCrossref(data);
  const { records } = catalogIndex({ supplements });
  const [hit] = catalogSearch(records, { query: doi, section: 'extra' }).papers;
  const row = exportCitation(hit);
  assert.equal(row.source, 'Crossref');
  assert.equal(row.date, date);
  assert.equal(row.authors, '');
  assert.equal(row.url, 'https://doi.org/' + doi);
  assert.equal(row.kind, 'JOUR');
  assert.equal(hit.paper.id, 'crossref:doi:' + doi);
  assert.equal(catalogCrossref(null).length, 0);
  for (const change of [{ doi: '10.1234/../test' }, { title: 'Retracted: Synthetic biology' }, { date: '2026-02-30' }]) {
    Object.assign(data.directions[0].records[0], record, change);
    assert.equal(catalogCrossref(data).length, 0);
  }
});

test('a successful rotation retains old citations and licensed version evidence outside current counts', async () => {
  const first = await run({ articles: [alex], preprints: [paper] });
  const previous = await run({ previous: first, previousCrossref: crossref, day: 18 });
  assert.deepEqual(discoveryView(previous).items, []);
  assert.ok(previous.sources.every(s => !s.eligible && !s.retained));
  const history = catalogHistoryView(previous);
  assert.equal(history.length, 3);
  assert.equal(history.find(r => r.provider === 'crossref').previous, crossref.through);
  assert.equal(history.find(r => r.provider === 'biorxiv').abstract, paper.abstract);
  const after = await run({ previous, day: 19 });
  assert.deepEqual(catalogHistoryView(after), history);
  const repeated = await run({ previous: after, day: 20, articles: [alex], known: [record] });
  assert.equal(discoveryView(repeated).items.length, 1);
  assert.deepEqual(catalogHistoryView(repeated).map(p => p.doi), [paper.doi]);
  const newer = await run({ previous: repeated, day: 21, preprints: [{ ...paper, version: '2', license: 'other' }] });
  assert.equal(discoveryView(newer).items[0].abstract, undefined);
  assert.deepEqual(catalogHistoryView(newer).map(p => p.provider), ['openalex']);
});

test('new withdrawal notices and filtered revisions cannot restore old recommendations through history', async () => {
  const first = await run({ articles: [alex], preprints: [paper] });
  const previous = await run({ previous: first, day: 18 });
  assert.equal(catalogHistoryView(previous).length, 2);
  const after = await run({ previous, day: 19, articles: [{ ...alex, is_retracted: true }],
    preprints: [{ ...paper, version: '2', type: 'withdrawn' }] });
  assert.deepEqual(catalogHistoryView(after), []);
  assert.deepEqual(discoveryView(after).items, []);
});

test('invalid records are isolated from live sources and evidence cannot move between versions', async () => {
  const first = await run({ preprints: [paper] });
  const data = await run({ previous: first, day: 18 });
  const raw = data.catalogHistory.items[0];
  raw.url = 'javascript:0';
  raw.version = 2;
  const [item] = catalogHistoryView(data);
  assert.equal(item.abstract, undefined);
  assert.equal(item.url, 'https://www.biorxiv.org/content/' + paper.doi + 'v2');
  for (const previous of ['2026-12-05', '2026-12-21', 'not a date']) {
    raw.previous = previous;
    assert.equal(catalogHistoryView(data), null);
    assert.ok(discoveryView(data));
  }
  await assert.rejects(run({ previous: data, day: 20 }), /invalid or newer/);
  assert.deepEqual(catalogHistoryView(first), []);
});

test('an older supplement cannot displace archive bylines, bypass retractions or split published versions', () => {
  const supplements = catalogCrossref(crossref);
  const rows = [[record.title, doi, '', '', date, 'A journal', 1, '', '']];
  const { records } = catalogIndex({ supplements, rows, bylines: ['A Author'] });
  assert.equal(records.length, 1);
  assert.equal(records[0].paper.authors, 'A Author');
  assert.equal(records[0].section, 'archive');
  assert.equal(catalogIndex({ supplements, current: [{ ...record, isRetraction: true }] }).records.length, 0);
  const preprint = { ...supplements[0], id: 'old', title: 'Old title', doi: paper.doi, publishedDoi: doi };
  assert.equal(catalogIndex({ supplements: [preprint], rows }).records.length, 1);
  assert.equal(catalogIndex({ supplements: [...supplements, ...supplements] }).records.length, 1);
});

test('published supplement history contains only public citation fields and bound abstracts', async () => {
  const data = JSON.parse(await readFile(new URL('../dist/discovery.json', import.meta.url)));
  const history = catalogHistoryView(data);
  const allowed = new Set(['provider', 'sourceId', 'title', 'publishedAt', 'doi', 'pmid', 'version', 'publishedDoi', 'topics', 'previous']);
  assert.equal(history.length, data.catalogHistory?.items.length || 0);
  for (const row of data.catalogHistory?.items || []) assert.ok(Object.keys(row).every(k => allowed.has(k)));
  assert.equal(history.filter(p => p.abstract).length, Object.keys(data.catalogHistory?.abstracts || {}).length);
});
