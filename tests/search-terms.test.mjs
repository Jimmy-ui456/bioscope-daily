import test from 'node:test';
import assert from 'node:assert/strict';
import { bilingualExpansion } from '../dist/search-terms.js';

test('expands equivalent terms in both directions', () => {
  assert.deepEqual(bilingualExpansion('机器学习'), {
    terms: ['machine learning', 'machine-learning'],
    query: '机器学习 OR TIAB:"machine learning" OR TIAB:"machine-learning"',
  });
  assert.deepEqual(bilingualExpansion('machine learning'), {
    terms: ['机器学习', 'machine-learning'],
    query: 'machine learning OR TIAB:"机器学习" OR TIAB:"machine-learning"',
  });
});

test('normalizes case, full-width forms, and spacing for lookup', () => {
  assert.deepEqual(bilingualExpansion('  MACHINE　 LEARNING  ').terms, ['机器学习', 'machine-learning']);
  assert.equal(bilingualExpansion('Ｍｉｃｒｏｂｉｏｌｏｇｙ').terms[0], '微生物学');
});

test('rejects complex queries, unknown words, identifiers, and injected text', () => {
  for (const value of ['machine learning AND yeast', '"yeast"', 'unknown', 'gene_123', 'yeast OR *', 'TIAB:yeast', '', 4, null])
    assert.equal(bilingualExpansion(value), null, String(value));
});
