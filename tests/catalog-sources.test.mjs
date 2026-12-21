import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogSources } from '../dist/library-catalog.js';

test('a single transfer failure retries only that file, with no change to successful results', async () => {
  const calls = [0, 0, 0];
  const sources = {
    archive() { if (++calls[0] === 1) throw new TypeError('Network error'); return ['title']; },
    earlier() { calls[1]++; return []; },
    extra() { return ++calls[2] === 1 ? null : { items: [] }; },
  };
  assert.deepEqual(await catalogSources(sources, () => true), { rows: ['title'], previous: [], supplemental: { items: [] } });
  assert.deepEqual(calls, [2, 1, 2]);
});

test('permanent failures are bounded, and late arrivals survive another file failing', async () => {
  let attempts = 0;
  const previous = ['late'];
  let complete;
  const result = catalogSources({
    archive: async () => { attempts++; throw new TypeError('Network error'); },
    earlier: () => new Promise(resolve => { complete = resolve; }),
    extra: () => ({ items: [] }),
  }, () => true);
  complete(previous);
  assert.deepEqual(await result, { rows: null, previous, supplemental: { items: [] } });
  assert.equal(attempts, 2);
});

test('manual or offline attempts do not retry, invalid catalogs are never accepted', async () => {
  let calls = 0;
  const sources = {
    archive() { calls++; throw new Error('Invalid catalog'); },
    earlier() { calls++; throw new TypeError('Network error'); },
    extra() { calls++; return null; },
  };
  const missing = { rows: null, previous: null, supplemental: null };
  assert.deepEqual(await catalogSources(sources), missing);
  assert.equal(calls, 3);
  calls = 0;
  assert.deepEqual(await catalogSources(sources, () => true), missing);
  assert.equal(calls, 5);
});
