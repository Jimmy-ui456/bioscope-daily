import test from 'node:test';
import assert from 'node:assert/strict';
import { onlineRequest, fetchOnlineCitations, onlineCitation, restoreOnlineCitations } from '../dist/online-search.js';

test('PubMed ESearch builds bounded fielded query and ESummary maps official records', async () => {
  const request = onlineRequest({ provider: 'pubmed', terms: 'proteomics', title: 'mass spectrometry', author: 'Smith J', journal: 'Nature', doi: '10.1000/x' });
  assert.equal(request.url.origin, 'https://eutils.ncbi.nlm.nih.gov');
  assert.equal(request.url.pathname, '/entrez/eutils/esearch.fcgi');
  assert.equal(request.url.searchParams.get('db'), 'pubmed');
  assert.equal(request.url.searchParams.get('retmax'), '20');
  assert.equal(request.url.searchParams.get('retmode'), 'json');
  assert.equal(request.url.searchParams.get('term'), '"proteomics"[All Fields] AND "mass spectrometry"[Title] AND "Smith J"[Author] AND "Nature"[Journal] AND "10.1000/x"[DOI]');
  const calls = [];
  const result = await fetchOnlineCitations({ provider: 'pubmed', terms: 'proteomics' }, { fetchImpl: async (url, options) => {
    calls.push([url, options]);
    if (calls.length === 1) return { ok: true, status: 200, json: async () => ({ esearchresult: { count: '31', idlist: ['123', '456'] } }) };
    assert.equal(url.pathname, '/entrez/eutils/esummary.fcgi');
    assert.equal(url.searchParams.get('id'), '123,456');
    return { ok: true, status: 200, json: async () => ({ result: { uids: ['123', '456'],
      123: { uid: '123', title: '<i>Paper</i>', fulljournalname: 'Journal', pubdate: '2024 Jan', authors: [{ name: 'A Author' }], articleids: [{ idtype: 'doi', value: '10.1000/x' }] },
      456: { uid: '456', title: 'Other', source: 'J', pubdate: '2023', authors: [], articleids: [] } } }) };
  } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0][1].credentials, 'omit');
  assert.equal(result.hitCount, 31);
  assert.deepEqual(result.items.map(x => [x.id, x.url, x.year]), [['doi:10.1000/x', 'https://pubmed.ncbi.nlm.nih.gov/123/', '2024'], ['pubmed:456', 'https://pubmed.ncbi.nlm.nih.gov/456/', '2023']]);
  assert.equal(result.items[0].title, 'Paper');
  assert.equal(result.items[0].authors, 'A Author');
});

test('PubMed stops at 20, reports incomplete second page, and restores deduplicated bookmarks', async () => {
  const item = onlineCitation({ provider: 'pubmed', pmid: '42', title: 'Paper', doi: '10.1000/x', year: '2024' });
  assert.equal(item.url, 'https://pubmed.ncbi.nlm.nih.gov/42/');
  assert.equal(onlineCitation({ provider: 'pubmed', pmid: '42/x', title: 'bad' }), null);
  assert.deepEqual(restoreOnlineCitations([item, item]).items.map(x => x.id), ['doi:10.1000/x']);
  await assert.rejects(fetchOnlineCitations({ provider: 'pubmed', terms: 'proteomics' }, { fetchImpl: async () => ({ ok: true, json: async () => ({ esearchresult: { count: '21', idlist: Array.from({ length: 21 }, (_, i) => String(i + 1)) } }) }) }), /无法读取/);
  let call = 0;
  await assert.rejects(fetchOnlineCitations({ provider: 'pubmed', terms: 'proteomics' }, { fetchImpl: async () => ++call === 1
    ? ({ ok: true, json: async () => ({ esearchresult: { count: '1', idlist: ['7'] } }) })
    : ({ ok: true, json: async () => ({ result: { uids: [], 7: { uid: '7', title: 'missing' } } }) }) }), /分页不完整/);
  await assert.rejects(fetchOnlineCitations({ provider: 'pubmed', terms: 'proteomics' }, { fetchImpl: async () => ({ status: 503, ok: false }) }), /分页请求失败/);
  assert.throws(() => onlineRequest({ provider: 'pubmed', title: 'x'.repeat(161) }), /最多 160 字/);
});
