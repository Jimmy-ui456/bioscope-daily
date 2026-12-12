import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceFingerprint } from '../dist/enrichment.js';
import { searchReadingPapers } from '../dist/reader.js';

test('warm searches follow catalog edits and reject stale translations after source edits', () => {
  const p = { id: 'a', title: 'yeast', abstract: 'growth', topics: ['alpha'] };
  const catalog = { a: { sourceFingerprint: sourceFingerprint(p), titleZh: '酵母', abstractZh: '生长' } };
  const count = q => searchReadingPapers([p], q, catalog).length;
  assert.equal(count('酵母'), 1);
  catalog.a.titleZh = '酵母菌';
  assert.equal(count('酵母菌'), 1);
  p.abstract = 'stress';
  assert.equal(count('酵母'), 0);
  assert.equal(count('stress'), 1);
  p.title = 'bacteria';
  p.topics[0] = 'beta';
  assert.equal(count('yeast'), 0);
  assert.equal(count('beta'), 1);
  assert.equal(sourceFingerprint(p), sourceFingerprint({ ...p }));
});
