import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogIndex, catalogSearch, catalogWithdrawal } from '../dist/library-catalog.js';
import { alternativeVersion } from '../dist/catalog-versions.js';
import { readingSearchResults } from '../dist/reader.js';

const target = ['Sample report with two identifiers', '10.1234/a+b(1)', '81234567', 'PMC45678', '2022-11-15', 'Journal', 1, '', ''];
const next = ['Another sample from the same journal', '10.1234/other', '82345678', '', '2023-01-01', 'Journal', 1, '', ''];
const med = 'https://europepmc.org/article/MED/81234567';
const pmc = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC45678/';
const pub = 'https://pubmed.ncbi.nlm.nih.gov/81234567/?dopt=Abstract#title';
const doi = 'https://doi.org/10.1234%2Fa%2Bb(1)?via=source#section';
const sample = () => catalogIndex({ rows: [target, next] }).records;

test('public article links and tagged IDs match the exact edition without learning URL fragments', () => {
  const records = sample();
  for (const query of [med, pmc, pub, doi, 'europepmc.org/article/PMC/PMC45678/', 'PMCID: 45678',
    'https://doi.org/10.1234/a+b(1)', 'doi：10.1234/A+B(1)', 'ＰＭＩＤ：８１２３４５６７', '81234567']) {
    const found = catalogSearch(records, { query });
    assert.deepEqual(found.papers, [records[1]], query);
    assert.equal(found.evidence.size, 0);
    assert.deepEqual(found.matchedTerms(records[1]), []);
  }
  assert.deepEqual(readingSearchResults(records.map(r => r.paper), med).papers, [records[1].paper]);
  for (const query of [med + '/other', pub.replace('gov/', 'gov.invalid/'), pub.replace('https://', 'https://user@'),
    med.replace('81234567', 'PMC45678'), pmc.replace('PMC', ''), '10.1234/Ａ+b(1)', '10.1234/a+b(1).',
    'https://doi.org/10.1234/%E1%', 'PMID: 8123456', 'https://example.org/?id=81234567']) {
    assert.equal(catalogSearch(records, { query }).papers.length, 0, query);
  }
});

test('indexed fields respect intersection, journal and author filters, scope counts and later bylines', () => {
  const records = sample();
  const lookup = (query, within = '', more) => catalogSearch(records, { query, within, ...more });
  assert.deepEqual(lookup('sample', pub).papers, [records[1]]);
  assert.deepEqual(lookup(pub, 'PMID:82345678').papers, []);
  assert.deepEqual(lookup(pub, '', { journal: 'Other' }).papers, []);
  assert.deepEqual(lookup(doi, '', { fromYear: 2023 }).papers, []);
  assert.deepEqual(lookup(doi, '', { abstracts: true }).papers, []);
  const section = lookup(pmc, '', { section: 'current' });
  assert.deepEqual(section.papers, []);
  assert.deepEqual(section.counts, { archive: 1 });
  assert.equal(lookup(med, '', { author: 'Rivera' }).papers.length, 0);
  records[1].paper.authors = 'Rivera A.';
  assert.deepEqual(lookup(pub, '', { author: 'Rivera' }).papers, [records[1]]);
  assert.deepEqual(lookup(med + ' OR PMID:82345678').papers, records);
  assert.deepEqual(lookup('sample AND NOT ' + pub).papers, [records[0]]);
  assert.deepEqual(lookup('https://doi.org/10.1234/a+b(1) OR PMID:82345678').papers, records);
  assert.deepEqual(lookup('sample+journal').papers, [records[0]]);
  assert.deepEqual(catalogSearch(catalogIndex({ rows: [next] }).records, { query: pub }).papers, []);
});

test('conflicting PMCID rows are both returned, and a plain subset keeps its own order', () => {
  const current = ['one', 'two'].map(id => ({ id, title: id, pmcid: 'PMC45000', abstract: 'Summary' }));
  const { records } = catalogIndex({ current, rows: [target] });
  const query = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC45000/';
  const group = records.filter(r => r.section === 'current');
  assert.equal(group.length, 2);
  assert.deepEqual(catalogSearch(records, { query }).papers, group);
  const partial = group.slice().reverse();
  assert.deepEqual(catalogSearch(partial, { query }).papers, partial);
});

test('withdrawal and related-version suggestions follow source links only for exact unfiltered lookups', () => {
  for (const query of ['https://pubmed.ncbi.nlm.nih.gov/34292991/', 'https://europepmc.org/article/MED/34292991']) {
    assert.equal(catalogWithdrawal({ query })?.items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/36044437/');
    assert.equal(catalogWithdrawal({ query, within: 'journal' }), null);
  }
  const query = 'https://doi.org/10.64898%2F2026.10.15.754060?source=reader';
  const rows = [{ paper: { doi: '10.3390/ijms272310948', title: 'Journal edition' } }];
  assert.equal(alternativeVersion(rows, { query })?.other, rows[0].paper.doi);
  assert.equal(alternativeVersion(rows, { query, author: 'Example' }), null);
});
