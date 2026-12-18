import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCheckpoint, compareCheckpoint, readCheckpoint, saveCheckpoint } from '../dist/library-checkpoint.js';

const now = new Date('2026-12-18T12:00:00Z');
const paper = (id, extra = {}) => ({ id, title: `Synthetic geography record ${id}`, abstract: '', doi: null, pmid: null, publishedAt: '1900-01-01T00:00:00Z', discoveredAt: '2026-12-18T11:00:00Z', ...extra });
const lib = (papers, fetchedAt = '2026-12-18T11:30:00Z') => ({ papers, fetchedAt });

test('checkpoint rejects empty, oversized, and invalid-time libraries', () => {
  assert.equal(makeCheckpoint(lib([]), now), null);
  assert.equal(makeCheckpoint(lib(Array.from({ length: 501 }, (_, i) => paper(String(i)))), now), null);
  for (const fetchedAt of [undefined, '2026-02-30T00:00:00Z', 'bad', '2026-12-18']) assert.equal(makeCheckpoint({ papers: [paper('a')], fetchedAt }, now), null);
  assert.equal(makeCheckpoint(lib([paper('a'), paper('a')]), now), null);
});

test('comparison matches identifiers and DOI, counts restoration, and avoids title/date inference', () => {
  const previous = makeCheckpoint(lib([
    paper('old-id', { doi: '10.1234/Geo', pmid: '321', abstract: '' }),
    paper('same-title-a'),
  ]), now);
  const result = compareCheckpoint(previous, lib([
    paper('new-id', { doi: 'https://doi.org/10.1234/geo', pmid: null, abstract: 'Recovered text' }),
    paper('different-id', { title: 'Synthetic geography record same-title-a', publishedAt: '1800-01-01T00:00:00Z', discoveredAt: '1900-01-01T00:00:00Z' }),
    paper('different-pmid', { pmid: '321', doi: '10.9999/conflict', abstract: 'Text' }),
    paper('brand-new', { abstract: 'Text' }),
  ]));
  assert.deepEqual([...result.restored], ['new-id']);
  assert.deepEqual([...result.added], ['different-id', 'different-pmid', 'brand-new']);
  const sameTime = makeCheckpoint(lib([paper('x')]), now);
  assert.deepEqual([...compareCheckpoint(sameTime, lib([paper('x', { abstract: 'Filled' })])).restored], ['x']);
  assert.equal(compareCheckpoint(null, lib([paper('x')])), null);
});

test('saved checkpoint contains only privacy-safe identifiers and abstract presence', () => {
  const value = makeCheckpoint(lib([paper('geo-1', { title: 'Private title phrase', abstract: 'Private abstract phrase', authors: ['Private Person'], email: 'person@example.test' })]), now);
  const encoded = JSON.stringify(value);
  for (const secret of ['Private title phrase', 'Private abstract phrase', 'Private Person', 'person@example.test']) assert.ok(!encoded.includes(secret));
  assert.ok(encoded.includes('geo-1'));
});

test('storage read/write handles empty, invalid, failed and compare-and-swap cases', () => {
  const map = new Map();
  const storage = { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
  assert.deepEqual(readCheckpoint(storage).status, 'ok');
  const value = makeCheckpoint(lib([paper('storage-id')]), now);
  const first = saveCheckpoint(storage, value, null);
  assert.equal(first.status, 'saved');
  assert.equal(readCheckpoint(storage).status, 'ok');
  assert.equal(saveCheckpoint(storage, value, null).status, 'changed');
  assert.equal(saveCheckpoint(storage, null, first.raw).status, 'saved');
  assert.equal(readCheckpoint(storage).value, null);
  const invalid = { getItem: () => '{' };
  assert.equal(readCheckpoint(invalid).status, 'invalid');
  assert.equal(readCheckpoint({ getItem() { throw Error(); } }).status, 'failed');
  assert.equal(saveCheckpoint({ getItem: () => null, setItem() { throw Error(); } }, value, null).status, 'failed');
});

test('旧快照和失效数据不假报，合并缓存的旧 ID 可按 PMID 找回，库外文献不参与', () => {
  const baseline = makeCheckpoint(lib([paper('old', { pmid: '123' })]), now);
  const newer = lib([paper('new', { pmid: '123', abstract: 'Added' }), paper('other')]);
  const visible = [paper('retained-id', { pmid: '123', abstract: 'Added' }), paper('private')];
  const changes = compareCheckpoint(baseline, newer, visible);
  assert.deepEqual([...changes.restored], ['retained-id']);
  assert.deepEqual([...changes.added], []);
  assert.equal(compareCheckpoint(baseline, newer, [paper('new', { pmid: '123' })]).restored.size, 0);
  assert.equal(compareCheckpoint(baseline, { ...newer, fetchedAt: '2026-12-15T01:00:00Z' }), null);
  assert.equal(compareCheckpoint(baseline, { ...newer, fetchedAt: null }), null);
  assert.equal(compareCheckpoint(baseline, lib([])), null);
  assert.equal(saveCheckpoint({ getItem: () => null, setItem: assert.fail }, { ...baseline, title: 'Unwanted' }, null).status, 'failed');
});
