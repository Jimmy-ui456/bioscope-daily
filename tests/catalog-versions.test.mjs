import test from 'node:test';
import assert from 'node:assert/strict';
import links from '../dist/catalog-links.js';
import { alternativeVersion, pairedPreprints, versionFor } from '../dist/catalog-versions.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';
import { catalogFile, exportCitation } from '../dist/catalog-export.js';
import { cleanDoi } from '../dist/core.js';

const pre = '10.64898/2026.10.15.754060', journal = '10.3390/ijms272310948';
const item = (doi, title, source) => ({ title, source, doi, url: 'https://doi.org/' + doi });
const manuscript = item(pre, 'An earlier title', 'PPR');
const article = item(journal, 'Changed title for the journal', 'MED');
const sample = catalogIndex({ earlier: [manuscript], current: [article] }).records;

test('checked version links are one-to-one, reciprocal, with explicit provenance and safe DOI paths', () => {
  assert.ok(links.length >= 552);
  const registered = new Set();
  for (const [a, b, proof] of links) {
    assert.ok(['C', 'P', 'E', 'B'].includes(proof));
    for (const doi of [a, b]) {
      assert.equal(cleanDoi(doi), doi);
      assert.match(doi, /^10\.\d{4,9}\/[a-z0-9._/-]+$/);
      assert.ok(!doi.split('/').some(part => ['', '.', '..'].includes(part)));
      assert.ok(!registered.has(doi));
      registered.add(doi);
      const link = versionFor({ doi: doi.toUpperCase() });
      assert.equal(link.other, doi === a ? b : a);
      assert.equal(link.isPreprint, doi === a);
      assert.ok(link.proof);
    }
  }
});

test('only preprints matched alongside their journal record are eligible, never titles or dates alone', () => {
  const [a, b] = [pre, journal].map(id => sample.find(r => r.paper.doi === id));
  const unlinked = { paper: { ...manuscript, doi: '10.1234/other.v2', title: b.paper.title } };
  const results = [a, unlinked, b];
  assert.deepEqual([...pairedPreprints(results)], [a]);
  assert.deepEqual([...pairedPreprints(results.toReversed())], [a]);
  assert.equal(pairedPreprints([a, unlinked]).size, 0);
  assert.equal(pairedPreprints([unlinked, b]).size, 0);
  assert.equal(pairedPreprints([a, { paper: { ...article, status: '已撤稿' } }]).size, 0);
  assert.equal(versionFor({ ...manuscript, publishedDoi: '10.1234/different' }), null);
  assert.equal(versionFor({ ...manuscript, publicationType: 'journal' }), null);
  assert.equal(versionFor({ ...article, isPreprint: true }), null);
  assert.deepEqual(results.map(x => x.paper.doi), [pre, unlinked.paper.doi, journal]);
});

test('scope filters and exact identifiers keep independent versions even after a previous fold', () => {
  assert.equal(sample.length, 2);
  for (const query of [pre, journal, 'earlier', 'changed']) {
    const { papers } = catalogSearch(sample, { query });
    assert.equal(papers.length, 1);
    assert.equal(pairedPreprints(papers).size, 0);
  }
  for (const section of ['earlier', 'current']) {
    const { papers, counts } = catalogSearch(sample, { section });
    assert.equal(papers.length, 1);
    assert.equal(pairedPreprints(papers).size, 0);
    assert.deepEqual(counts, { earlier: 1, current: 1 });
  }
  assert.equal(pairedPreprints(catalogSearch(sample, { query: 'title' }).papers).size, 1);
});

test('an unrelated complete pair never hides a preprint whose journal version did not match', () => {
  const [a, b] = links.find(([doi]) => doi !== pre);
  const solo = item(a, 'Another title', 'PPR');
  const unmatched = item(b, 'Different wording', 'MED');
  const rows = catalogIndex({ current: [article, unmatched], earlier: [manuscript, solo] }).records;
  const { papers } = catalogSearch(rows, { query: 'title' });
  const folded = pairedPreprints(papers);
  assert.equal(papers.length, 3);
  assert.deepEqual(papers.filter(row => !folded.has(row)).map(r => r.paper), [article, solo]);
});

test('a missing DOI can point to a separate search without discarding existing filters', () => {
  const existing = sample.filter(r => r.paper.doi === pre);
  const query = 'https://doi.org/' + journal.toUpperCase();
  assert.equal(alternativeVersion(existing, { query }).other, pre);
  assert.equal(alternativeVersion(sample, { query }), null);
  assert.equal(alternativeVersion([], { query }), null);
  assert.equal(alternativeVersion(existing, { query: journal + ' OR topic' }), null);
  for (const key of ['section', 'within', 'author', 'journal', 'fromYear', 'toYear', 'titleOnly', 'abstracts']) {
    assert.equal(alternativeVersion(existing, { query, [key]: 'x' }), null);
  }
});

test('export preserves both primary DOIs and adds journal DOI only to the preprint note', async () => {
  const papers = sample.map(x => exportCitation(x));
  assert.equal(papers.find(x => x.doi === pre).publishedDoi, journal);
  assert.equal(papers.find(x => x.doi === journal).publishedDoi, '');
  const ris = await (await catalogFile(sample, { format: 'ris' })).file.text();
  assert.equal(ris.match(/^N1  - Published DOI:/gm).length, 1);
  assert.ok(ris.includes('N1  - Published DOI: ' + journal));
  assert.ok(ris.includes('DO  - ' + pre) && ris.includes('DO  - ' + journal));
  const csv = await (await catalogFile(sample, { format: 'csv' })).file.text();
  assert.ok(csv.split('\r\n').find(s => s.includes(manuscript.title)).includes(journal));
  assert.ok(!Object.hasOwn(manuscript, 'publishedDoi'));
});
