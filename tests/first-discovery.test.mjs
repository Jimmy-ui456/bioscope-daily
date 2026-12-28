import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { preserveFirstDiscovery } from '../backend/first-discovery.mjs';

const first = '2026-12-04T06:08:18.444+08:00', last = '2026-12-19T00:00:00Z';
const through = '2026-12-21T02:00:00Z', returned = '2026-12-22T03:00:00Z';
const a = normalizePaper({ id: '12345678', source: 'MED', doi: '10.1234/a',
  title: 'Revision', firstPublicationDate: '2026-12-01' }, 'metabolic', returned);
const old = { ...a, discoveredAt: first, lastSeenAt: last, title: 'Original',
  publishedAt: '2026-11-16', abstract: 'Historical text', notes: 'do not import' };
const m = { ...a, id: 'pmid:12345678', doi: null };
const b = { ...a, id: 'doi:10.1234/b', doi: '10.1234/b' };
const archive = (...papers) => ({ version: 1, papers });
const restore = (current, earlier, until = through) => preserveFirstDiscovery(current, earlier, until);

test('only the earlier discovery survives a unique PMID match when a DOI arrives', () => {
  const prior = { ...old, id: m.id, doi: null };
  const data = archive(prior), before = structuredClone(data);
  const result = restore([Object.freeze(a)], data);
  assert.deepEqual(result, [{ ...a, discoveredAt: first }]);
  assert.equal(a.discoveredAt, returned);
  assert.deepEqual(data, before);
  assert.deepEqual(restore(result, data), result);
});

test('unrelated, contradictory and ambiguous identifiers never inherit a date', () => {
  const collision = { ...old, id: m.id, doi: null };
  const incompatible = [
    [b, archive(old)], [a, archive({ ...old, pmid: '87654321', sourceId: '87654321' })],
    [a, archive(old, collision)], [a, archive({ ...old, pmid: null }, collision)],
    [a, archive({ ...old, id: 'doi:10.1234/wrong' })], [a, archive({ ...old, sourceId: '87654321' })],
    [{ ...a, pmcid: 'PMC111' }, archive({ ...old, pmcid: 'PMC222' })],
    [{ ...a, id: 'epmc:PMC:PMC111', source: 'PMC', sourceId: 'PMC111', pmcid: 'PMC111', doi: null, pmid: null },
      archive({ ...old, pmcid: 'PMC111', title: a.title })],
  ];
  for (const [current, data] of incompatible) assert.equal(restore([current], data)[0], current);
});

test('two returning records cannot both claim the same discovery', () => {
  const arrivals = [a, m];
  assert.deepEqual(restore(arrivals, archive(old)), arrivals);
  const split = [{ ...a, pmid: null, source: 'PPR' }, m];
  assert.deepEqual(restore(split, archive(old)), split);
});

test('a missing or inconsistent archive cannot replace a known date', () => {
  for (const data of [null, {}, archive(), archive(old, old), archive({ ...old, lastSeenAt: 'invalid' }),
    archive({ ...old, discoveredAt: '2026-02-30T00:00:00Z' }), archive({ ...old, discoveredAt: through }),
    archive({ ...old, lastSeenAt: returned })]) {
    assert.equal(restore([a], data)[0], a);
  }
  assert.equal(restore([a], archive(old), 'wrong')[0], a);
  for (const discoveredAt of ['2026-12-03T22:08:18Z', 'invalid', first]) {
    const row = { ...a, discoveredAt };
    assert.equal(restore([row], archive(old))[0], row);
  }
});
