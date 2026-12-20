import test from 'node:test';
import assert from 'node:assert/strict';
import { openaireCitation, openaireRequest, openaireResults } from '../dist/openaire-search.js';
import { fetchOnlineCitations, restoreOnlineCitations } from '../dist/online-search.js';

test('builds official HTTPS publication requests for supported query fields', () => {
  for (const [field, value, param] of [['terms', 'plant proteomics', 'keywords'], ['title', 'Plant proteomics', 'title'], ['doi', '10.1000/ABC', 'doi']]) {
    const url = openaireRequest({ [field]: value });
    assert.equal(url.origin, 'https://api.openaire.eu');
    assert.equal(url.pathname, '/search/publications');
    assert.equal(url.searchParams.get('format'), 'json');
    assert.equal(url.searchParams.get('size'), '20');
    assert.ok(url.searchParams.get(param));
  }
  assert.throws(() => openaireRequest({ doi: 'bad' }), Error);
});

test('normalizes OpenAIRE-style metadata and reconstructs DOI links', () => {
  const record = { metadata: { 'oaf:entity': { 'oaf:result': {
    title: { $: 'A <b>biology</b> paper' }, dateofacceptance: { $: '2024-01-02' },
    author: [{ fullname: { $: 'Ada Example' } }], journal: { journal: { $: 'Bio Journal' } },
    pid: [{ '@class': 'doi', $: '10.1234/ABC' }], url: { $: 'javascript:alert(1)' }
  } } } };
  const item = openaireCitation(record);
  assert.equal(item.id, 'openaire:doi:10.1234/abc');
  assert.equal(item.provider, 'openaire');
  assert.equal(item.title, 'A biology paper');
  assert.equal(item.url, 'https://doi.org/10.1234/abc');
  assert.deepEqual(openaireResults({ response: { header: { total: '5' }, results: { result: [record] } } }, '').items, [item]);
});

test('drops records without valid DOI and filters exact DOI searches', () => {
  assert.equal(openaireCitation({ title: 'Missing DOI' }), null);
  const base = doi => ({ title: { $: 'Title' }, pid: [{ '@class': 'doi', $: doi }] });
  const result = openaireResults({ results: { result: [base('10.1234/a'), base('10.1234/b'), { title: { $: 'No DOI' } }] } }, '10.1234/b');
  assert.deepEqual(result.items.map(item => item.doi), ['10.1234/b']);
});

test('OpenAIRE OAF fields, nested totals, distinct DOIs and saved links survive the complete search path', async () => {
  const id = value => ({ '@classid': 'doi', $: value });
  const paper = { pid: [id('10.1234/x'), { '@classid': 'handle', $: 'no' }],
    creator: [{ $: 'Smith, A' }], dateofacceptance: { $: '2024-05-02' },
    title: [{ '@classid': 'subtitle', $: 'Sub' }, { '@classid': 'main title', $: 'Main' }] };
  const record = value => ({ metadata: { 'oaf:entity': { 'oaf:result': value } } });
  const data = { response: { header: { total: { $: 250 } }, results: { result: [
    record(paper), record(paper), record({ ...paper, pid: [id('10.1234/y'), id('10.1234/z')] }),
    record({ ...paper, pid: [id('10.1234/../other')] }), record({ ...paper, pid: [] })
  ] } } };
  const result = await fetchOnlineCitations({ provider: 'openaire', terms: 'mass spectra', title: 'plant' }, {
    fetchImpl: async (url, options) => {
      assert.equal(url.searchParams.get('sortBy'), 'resultdateofacceptance,descending');
      assert.equal(url.searchParams.get('title'), 'plant');
      assert.equal(url.searchParams.get('keywords'), 'mass spectra');
      assert.equal(options.referrerPolicy, 'no-referrer');
      assert.equal(options.credentials, 'omit');
      return { ok: true, json: async () => data };
    }
  });
  assert.equal(result.hitCount, 250);
  assert.equal(result.items.length, 1);
  const [item] = result.items;
  assert.deepEqual([item.title, item.authors, item.year], ['Main', 'Smith, A', '2024']);
  assert.deepEqual(restoreOnlineCitations([{ ...item, url: 'https://example.org/' }]).items, result.items);
  assert.throws(() => openaireResults({ response: { header: { total: { $: 2 } } } }), /无法读取/);
  assert.deepEqual(openaireResults({ response: { header: { total: { $: 0 } } } }), { hitCount: 0, items: [] });
});
