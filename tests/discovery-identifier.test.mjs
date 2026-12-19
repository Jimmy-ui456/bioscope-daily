import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryIdResults } from '../dist/discovery.js';
import { readingSearchResults } from '../dist/reader.js';

const a1 = { provider: 'arxiv', sourceId: '2612.12345', version: 1 };
const a2 = { provider: 'arxiv', sourceId: '2612.12345', version: 2 };
const o = { provider: 'openalex', sourceId: 'W123' };
const items = [a1, a2, o];

test('matches exact arXiv identifiers and URL forms', () => {
  for (const q of ['arXiv:2612.12345v2', '2612.12345v2', '2612.12345',
    'http://arxiv.org/abs/2612.12345v2', 'https://arxiv.org/abs/2612.12345v2', 'https://arxiv.org/pdf/2612.12345v2.pdf']) {
    assert.equal(discoveryIdResults(items, q).length, q === '2612.12345' ? 2 : 1, q);
  }
  assert.deepEqual(discoveryIdResults(items, 'arxiv:2612.12345v2'), [a2]);
});

test('matches OpenAlex identifiers and approved URLs', () => {
  for (const q of ['OpenAlex:W123', 'W123', 'https://openalex.org/W123',
    'https://api.openalex.org/works/W123']) assert.deepEqual(discoveryIdResults(items, q), [o]);
});

test('rejects partial, compound, unrelated, and unsafe URLs', () => {
  for (const q of ['doi:10.1234/x', '10.1234/x', '2612.12345 OR W123', 'paper 2612.12345',
    'https://evil.example/abs/2612.12345', 'https://arxiv.org.evil/abs/2612.12345',
    'https://user@arxiv.org/abs/2612.12345', 'https://arxiv.org:443/abs/2612.12345',
    'https://api.openalex.org/works/W123?x=1']) assert.equal(discoveryIdResults(items, q), null, q);
  assert.deepEqual(discoveryIdResults(items, '2612.12345v3'), []);
});

test('linked identifiers preserve the preprint, with DOI and PMID matched exactly', () => {
  const linked = {...a2, title:'Single-cell study', publishedDoi:'10.1111/abc', doi:null};
  const other = {...o, title:'Machine learning in biology', doi:'10.1111/abcdef', pmid:'1234567'};
  const rows = [linked,other];
  for (const q of ['https://doi.org/10.1111/ABC', 'doi:10.1111/abc', '10.1111/abc']) {
    assert.deepEqual(readingSearchResults(rows,q).papers,[linked]);
  }
  assert.equal(linked.doi,null);
  assert.deepEqual(readingSearchResults(rows,'PMID:12345').papers,[]);
  assert.deepEqual(readingSearchResults(rows,'PMID:1234567').papers,[other]);
  assert.deepEqual(readingSearchResults(rows,'TIAB:"machine learning" OR TIAB:"single cell"').papers,[other]);
  assert.deepEqual(readingSearchResults(rows,'W123 AND biology').papers,[other]);
  const zh = readingSearchResults(rows, '单细胞', {}, {suggestBilingual:true});
  assert.equal(zh.papers.length,0);
  assert.equal(zh.expansion.extra,1);
  assert.deepEqual(readingSearchResults(rows,zh.expansion.query).papers,[linked]);
});
