import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { catalogCitation, catalogIndex, catalogSearch, catalogSources, decodeCatalog, decodeCatalogExtension, titleKey, unpackRow, workKeys } from '../dist/library-catalog.js';
import { exportCitation } from '../dist/catalog-export.js';
import { onlineCitation } from '../dist/online-search.js';
import base from '../dist/catalog-pack.js';
import extension from '../dist/catalog-extension.js';

const encode = data => gzipSync(JSON.stringify(data)).toString('base64');
const med = ['A bibliographic survey', '10.1234/atlas', '12345', 'PMC77999', '2026-01-01', 'Journal of Maps', 0, 'MED', '', 'Author A.'];
const pre = ['A library index', '10.1234/pre', '', '', '2025-01-01', '', 0, 'PPR', 'PPR523', 'Author B.'];
const payload = rows => ({ version: 1, count: rows.length, columns: rows[0].map((_, j) => rows.map(row => row[j])) });

test('catalog extension preserves the first edition byline positions and keeps preprints labeled', async () => {
  const more = await decodeCatalogExtension(encode(payload([med, pre])));
  assert.deepEqual(more, [med, pre]);
  const old = ['A title from the base edition', '10.1234/old', '12222', '', '2023-02-01', 'Paper', 0, 'MED', ''];
  const bylines = ['Older A.'];
  const { records } = catalogIndex({ rows: [old, ...more], bylines });
  assert.equal(catalogSearch(records, { author: 'Author B' }).papers[0].paper.sourceId, 'PPR523');
  assert.equal(catalogSearch(records, { author: 'Older' }).papers[0].archivePosition, 0);
  const hit = catalogSearch(records, { query: '10.1234/pre' }).papers[0];
  const saved = onlineCitation(catalogCitation(hit.paper));
  assert.equal(saved.publicationType, 'preprint');
  assert.equal(saved.url, 'https://europepmc.org/article/PPR/PPR523');
  const exportRow = exportCitation(hit, bylines);
  assert.equal(exportRow.kind, 'MANSCPT');
  assert.equal(exportRow.authors, pre[9]);
  assert.equal(exportCitation(hit, bylines, true).authors, '');
  const duplicate = catalogIndex({ current: [{ id: 'new', title: med[0], doi: med[1], abstract: 'Current text' }], rows: more });
  assert.equal(duplicate.records.length, 2);
  assert.equal(duplicate.records[0].section === 'current' || duplicate.records[1].section === 'current', true);
});

test('misaligned, unsafe or corrupted columns fail independently of the base catalog', async () => {
  const size = payload([med, pre]); size.columns[9].pop();
  for (const data of [size, { ...payload([med]), count: 0 }, { ...payload([med]), version: 2 }, payload([med.slice(1)])]) {
    await assert.rejects(decodeCatalogExtension(encode(data)));
  }
  for (const [i, value] of [[0, ''], [1, '10.1234/../x'], [2, 'bad'], [3, 'PMC0'], [4, '2026-02-30'], [6, 1], [7, 'other'], [8, 'http://a'], [9, 'anon@example.org']]) {
    const row = med.slice(); row[i] = value;
    await assert.rejects(decodeCatalogExtension(encode(payload([row]))));
  }
  await assert.rejects(decodeCatalogExtension(encode(payload([[...pre.slice(0, 8), '..', '']]))));
  let baseCalls = 0, extensionCalls = 0;
  const reads = {
    archive: () => { baseCalls++; return [med]; },
    extension: () => { if (++extensionCalls === 1) throw new TypeError('network'); return [pre]; },
    extra: () => ({}), earlier: () => [],
  };
  const recovered = await catalogSources(reads, () => true);
  assert.deepEqual([baseCalls, extensionCalls], [1, 2]);
  assert.deepEqual(recovered.more, [pre]);
  const partial = await catalogSources({ ...reads, extension: () => decodeCatalogExtension(encode(size)) }, () => true);
  assert.equal(partial.more, null);
  assert.deepEqual(partial.rows, [med]);
  const onlyMore = await catalogSources({ ...reads, archive: () => null });
  assert.deepEqual(onlyMore.more, [pre]);
  assert.equal(onlyMore.rows, null);
});

test('the released extension adds searchable source records and preserves the complete base catalog', async () => {
  const original = await decodeCatalog(base);
  const more = await decodeCatalogExtension(extension);
  assert.equal(original.length, 50_000);
  assert.ok(more.length >= 8_747 && more.filter(row => row[9]).length >= 8_705);
  assert.ok(more.filter(row => unpackRow(row).provider === 'pubmed').length >= 191);
  const ids = new Set(), titles = new Set();
  const compact = p => titleKey(p.title).replaceAll(' ', '');
  function remember(p) {
    for (const key of workKeys(p)) ids.add(key);
    titles.add(compact(p));
  }
  for (const row of original) remember(unpackRow(row));
  for (const row of more) {
    const p = unpackRow(row);
    assert.ok(workKeys(p).length && !workKeys(p).some(k => ids.has(k)) && !titles.has(compact(p)));
    const ref = catalogCitation(p);
    if (p.provider === 'pubmed') assert.equal(ref.url, 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/');
    else assert.ok(ref?.url?.startsWith('https://europepmc.org/article/'));
    assert.equal(ref.sourceId, p.sourceId);
    assert.equal(ref.title, p.title);
    if (p.source === 'PPR') assert.equal(ref.publicationType, 'preprint');
    assert.doesNotMatch(p.authors, /[<>@]|https?:|orcid\.org/iu);
    remember(p);
  }
  const raw = original.concat(more);
  const { records } = catalogIndex({ rows: raw });
  const positions = new Set(records.map(row => row.archivePosition));
  assert.equal(positions.size, records.length);
  // The registered withdrawal stays in the source package. Verify that it
  // alone is omitted and every other title still points at its own byline.
  const missing = raw.filter((_, i) => !positions.has(i));
  assert.deepEqual(missing.map(r => unpackRow(r).doi), ['10.1371/journal.pone.0254678']);
  assert.equal(records.length + missing.length, original.length + more.length);
  for (const { paper, archivePosition } of records) {
    const source = unpackRow(raw[archivePosition]);
    assert.equal(paper.title, source.title);
    assert.deepEqual(workKeys(paper), workKeys(source));
  }
  const aliases = ['大肠杆菌', 'E. coli', 'Escherichia coli'];
  for (const [query, min] of [['番茄红素', 19], ['核黄素', 6]]) {
    const hits = aliases.map(within => catalogSearch(records, { query, within, titleOnly: true }).papers.map(r => r.paper.doi));
    assert.deepEqual(hits[0], hits[1]);
    assert.deepEqual(hits[0], hits[2]);
    assert.equal(new Set(hits[0].filter(Boolean)).size, hits[0].length);
    assert.ok(hits[0].length >= min);
  }
});
