import test from 'node:test';
import assert from 'node:assert/strict';
import { plosRequest, plosResults, plosCitation, PLOS_LIMIT } from '../dist/plos-search.js';
import { onlineRequest, fetchOnlineCitations, restoreOnlineCitations } from '../dist/online-search.js';

const doi = '10.1371/journal.pone.0089197';
const row = { doc_type: 'full', id: doi, title: '<i>Core proteome</i>', author: ['Li Zhang', 'Di Xiao'], journal: 'PLOS ONE', publication_date: '2014-02-24T00:00:00Z', article_type: 'Research Article' };

test('PLOS 请求固定 API、首20条、完整题录字段和全文文章筛选', () => {
  const url = plosRequest({ terms: 'proteomics', title: 'mass spectrometry' });
  assert.equal(url.origin, 'https://api.plos.org');
  assert.equal(url.pathname, '/search');
  assert.equal(url.searchParams.get('rows'), String(PLOS_LIMIT));
  assert.equal(url.searchParams.get('start'), '0');
  assert.equal(url.searchParams.get('wt'), 'json');
  assert.equal(url.searchParams.get('fq'), 'doc_type:full');
  assert.equal(url.searchParams.get('fl'), 'id,title,author,journal,publication_date,article_type,doc_type');
  assert.equal(url.searchParams.get('q'), 'everything:"proteomics" AND title:"mass spectrometry"');
  assert.equal(plosRequest({ doi }).searchParams.get('q'), 'id:"10.1371\\/journal.pone.0089197"');
  assert.throws(() => plosRequest({}), /请输入/);
  assert.throws(() => plosRequest({ doi: '10.1234/x' }), /PLOS DOI/);
});

test('PLOS 题录从受信 DOI 重建链接，清理文本并去重过滤', () => {
  const citation = plosCitation(row);
  assert.deepEqual([citation.provider, citation.id, citation.doi, citation.title, citation.authors, citation.journal, citation.publishedAt, citation.year],
    ['plos', `plos:doi:${doi}`, doi, 'Core proteome', 'Li Zhang, Di Xiao', 'PLOS ONE', '2014-02-24', '2014']);
  assert.equal(citation.url, `https://doi.org/${doi}`);
  assert.equal(plosCitation({ ...row, id: '10.1234/x' }), null);
  assert.equal(plosCitation({ ...row, doc_type: 'partial' }), null);
  assert.equal(plosCitation({ ...row, title: '' }), null);
  const result = plosResults({ response: { numFound: 2, docs: [row, { ...row }, { ...row, id: '10.1371/journal.pone.1234567', doc_type: 'partial' }] } });
  assert.equal(result.hitCount, 2);
  assert.deepEqual(result.items.map(item => item.id), [`plos:doi:${doi}`]);
  assert.deepEqual(plosResults({ response: { numFound: 2, docs: [row, { ...row, id: '10.1371/journal.pone.1234567' }] } }, doi).items.map(item => item.doi), [doi]);
  assert.throws(() => plosResults({ response: { numFound: '2', docs: [] } }), /无法读取/);
});

test('issue artwork is excluded from fresh results, but its saved identifier remains readable', () => {
  const image = { ...row, id: '10.1371/image.pcbi.v22.i10', title: 'PLoS Computational Biology Issue Image | Vol. 22(10)' };
  const other = { ...row, id: '10.1371/journal.pcbi.1234567', article_type: 'Cover Image' };
  const response = { numFound: 3, docs: [image, other, row] };
  assert.deepEqual(plosResults({ response }).items.map(p => p.doi), [row.id]);
  assert.equal(plosResults({ response }, image.id).items.length, 0);
  assert.equal(plosCitation(image).doi, image.id);
});

test('PLOS DOI input is normalized and saved records restore without trusting the stored URL', async () => {
  const result = await fetchOnlineCitations({ provider: 'plos', doi: 'https://doi.org/' + doi }, {
    fetchImpl: async (url, options) => {
      assert.equal(url.hostname, 'api.plos.org');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      return { ok: true, json: async () => ({ response: { numFound: 2, docs: [row, { ...row, id: '10.1371/wrong' }] } }) };
    }
  });
  assert.equal(result.items.length, 1);
  assert.deepEqual(restoreOnlineCitations([{ ...result.items[0], url: 'https://example.org/' }]).items, result.items);
  assert.equal(plosCitation({ ...row, id: '10.1371/a/../x' }), null);
  for (const provider of ['plos', 'openaire', 'pubmed']) {
    assert.throws(() => onlineRequest({ provider, doi: 'invalid' }), /DOI/);
    assert.throws(() => onlineRequest({ provider, terms: 'x', from: '2024-01-01' }), /日期/);
    assert.throws(() => onlineRequest({ provider, anyPhrases: 'one, two' }), /Europe PMC/);
    await assert.rejects(fetchOnlineCitations({ provider, terms: 'x' }, {
      fetchImpl: async () => ({ ok: false, status: 429 })
    }), error => error.rateLimited === true);
  }
});
