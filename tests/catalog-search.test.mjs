import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGS, catalogSearchUrl } from '../dist/catalog-search.js';

test('catalog list is frozen and URL builders return HTTPS official search pages', () => {
  assert.equal(Object.isFrozen(CATALOGS), true);
  assert.ok(Object.keys(CATALOGS).length >= 3);
  for (const key of Object.keys(CATALOGS)) {
    const url = new URL(catalogSearchUrl(key, 'plant microbiome'));
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, { nature: 'www.nature.com', springer: 'link.springer.com', plos: 'journals.plos.org', pubmed: 'pubmed.ncbi.nlm.nih.gov' }[key]);
    assert.deepEqual([...url.searchParams.values()], ['plant microbiome']);
  }
});

test('query encoding preserves terms as a single parameter value', () => {
  const url = new URL(catalogSearchUrl('nature', 'gene expression & RNA'));
  assert.equal(url.searchParams.get('q'), 'gene expression & RNA');
  assert.equal(url.searchParams.has('RNA'), false);
});

test('rejects unsupported keys, empty/non-string/oversized and control-character terms', () => {
  for (const [key, terms] of [
    ['unknown', 'biology'], ['__proto__', 'biology'], ['', 'biology'],
    ['springer', ''], ['springer', '   '], ['springer', null], ['springer', 'x'.repeat(161)],
    ['plos', 'bio\nmedical'], ['plos', 'control\u007fchar']
  ]) assert.throws(() => catalogSearchUrl(key, terms), Error);
});
