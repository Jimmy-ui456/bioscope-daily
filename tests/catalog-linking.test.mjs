import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { linkIdentifiers, encodeChecked } from '../scripts/link-catalog-identifiers.mjs';
import { catalogCitation, decodeCatalog, decodeBylines, unpackRow } from '../dist/library-catalog.js';
import { publicationNotice } from '../dist/core.js';
import { recommendationId } from '../dist/recommendations.js';
import pack from '../dist/catalog-pack.js';
import authorData from '../dist/catalog-authors.js';

const row = ['Journal metadata for a sample title', '10.1234/item', '', '', '2025-10-23', 'Journal', 1, '', ''];
const record = { source: 'MED', id: '8181818', pmid: '8181818', pmcid: 'PMC12121', doi: row[1].toUpperCase(),
  pubYear: '2026', title: 'Journal metadata for a sample-title.', pubType: 'Journal Article' };

test('source agreement can add identifiers without changing a DOI, title, source, saved ID or vote', () => {
  const original = row.slice();
  const [linked] = linkIdentifiers([row], [record]);
  assert.deepEqual(linked, [...row.slice(0, 2), record.pmid, record.pmcid, ...row.slice(4)]);
  assert.deepEqual(row, original);
  const [a, b] = [row, linked].map(r => catalogCitation(unpackRow(r)));
  assert.equal(a.id, b.id);
  assert.equal(a.url, b.url);
  assert.equal(recommendationId(a), recommendationId(b));
  assert.deepEqual(linkIdentifiers([linked], [record]), [linked]);
});

test('ambiguous or incomplete evidence, notices and reserved identifiers leave the row unchanged', () => {
  for (const change of [{ title: '' }, { title: 'Another title' }, { id: '7' }, { source: 'PPR' },
    { pmcid: 'invalid' }, { doi: '10.1234/other' }, { pubYear: '2023' }, { pubType: 'Retraction of Publication' }]) {
    assert.equal(linkIdentifiers([row], [{ ...record, ...change }])[0], row);
  }
  for (const change of [{}, { doi: '10.4567/other', pmcid: '' },
    { id: '88990', pmid: '88990', doi: '10.4567/another' }]) {
    assert.equal(linkIdentifiers([row], [record, { ...record, ...change }])[0], row);
  }
  for (const reserved of [{ pmid: record.pmid }, { pmcid: record.pmcid }]) {
    assert.equal(linkIdentifiers([row], [record], [reserved])[0], row);
  }
  const text = Buffer.from(JSON.stringify([row]));
  assert.equal(encodeChecked(text), gzipSync(text, { level: 9 }).toString('base64'));
  assert.throws(() => encodeChecked(text, gzipSync(Buffer.from('[]'))));
});

test('new source identifiers, public correction notices and the matching byline edition ship together', async () => {
  const rows = await decodeCatalog(pack);
  const bylines = await decodeBylines(authorData, rows);
  const linked = rows.filter(row => [1, 3, 4].includes(row[6]) && row[2]);
  assert.ok(linked.length >= 7161);
  assert.ok(linked.filter(row => row[3]).length >= 2935);
  const plos = rows.findIndex(r => r[1] === '10.1371/journal.pone.0364367');
  assert.ok(plos >= 0);
  assert.deepEqual(rows[plos].slice(2, 4), ['43165620', 'PMC13855044']);
  assert.ok(bylines[plos]);
  const mismatch = rows.find(r => r[1] === '10.1016/j.synbio.2020.02.002');
  assert.deepEqual(mismatch.slice(2, 4), ['', '']);
  assert.equal(publicationNotice(unpackRow(mismatch))?.items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/33072899/');
});
