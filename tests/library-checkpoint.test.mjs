import test from 'node:test';
import assert from 'node:assert/strict';
import { archivedSinceCheckpoint, makeCheckpoint, compareCheckpoint, readCheckpoint, saveCheckpoint } from '../dist/library-checkpoint.js';

const now = new Date('2026-12-18T12:00:00Z');
const paper = (id, extra = {}) => ({ id, title: `Synthetic geography record ${id}`, abstract: '', doi: null, pmid: null, publishedAt: '1900-01-01T00:00:00Z', discoveredAt: '2026-12-18T11:00:00Z', ...extra });
const lib = (papers, fetchedAt = '2026-12-18T11:30:00Z') => ({ papers, fetchedAt });

test('archive catch-up uses the interval between snapshots and leaves the checkpoint and inputs alone', () => {
  const base = makeCheckpoint(lib([paper('one')]), new Date('2026-12-20T00:00:00Z'));
  const current = lib([paper('two')], '2026-12-20T11:30:00Z');
  const seen = (id, time) => paper(id, { lastSeenAt: time });
  const first = seen('between', '2026-12-19T06:00:00Z');
  const last = seen('boundary', current.fetchedAt);
  const earlier = [seen('one', first.lastSeenAt), first, last, seen('two', first.lastSeenAt),
    seen('known', base.fetchedAt), seen('future', '2026-12-21T02:00:00Z'), seen('bad', 'junk')];
  const snapshot = JSON.stringify([base, current, earlier]);
  assert.deepEqual(archivedSinceCheckpoint(base, current, earlier), [first, last]);
  assert.equal(JSON.stringify([base, current, earlier]), snapshot);
  assert.deepEqual(archivedSinceCheckpoint(base, lib([paper('one')]), earlier), []);
  assert.equal(archivedSinceCheckpoint(base, lib([paper('one')], '2026-12-16T01:00:00Z'), earlier), null);
  assert.equal(archivedSinceCheckpoint(null, current, earlier), null);
  assert.equal(archivedSinceCheckpoint(base, current, null), null);
});

test('archive catch-up rejects endpoint aliases, known withdrawals and duplicates without discarding versioned DOIs', () => {
  const base = makeCheckpoint(lib([paper('epmc:MED:1234'), paper('doi:10.1000/prev')]), now);
  const current = lib([paper('two', { pmid: '777' })], '2026-12-20T11:30:00Z');
  const old = (id, data) => paper(id, { lastSeenAt: '2026-12-19T11:30:00Z', ...data });
  const version = old('valid', { doi: '10.1000/prev/v2' });
  const earlier = [old('same', { doi: '10.1000/PREV' }), old('source2', { pmid: '1234' }), old('pmid:777'),
    old('copy', { doi: '10.1234/withdrawn' }), old('flag', { doi: '10.1234/withdrawn', isRetraction: true }),
    version, old('v2', { doi: version.doi })];
  assert.deepEqual(archivedSinceCheckpoint(base, current, earlier), [version]);
});

test('the archive can exceed the rolling main library size', () => {
  const base = makeCheckpoint(lib([paper('one')]), now);
  const current = lib([paper('two')], '2026-12-20T11:30:00Z');
  const earlier = Array.from({ length: 700 }, (_, i) => paper('old-' + i, { lastSeenAt: '2026-12-19T06:00:00Z' }));
  assert.equal(archivedSinceCheckpoint(base, current, earlier).length, 700);
});

test('checkpoint rejects empty, oversized, and invalid-time libraries', () => {
  assert.equal(makeCheckpoint(lib([]), now), null);
  assert.equal(makeCheckpoint(lib(Array.from({ length: 501 }, (_, i) => paper(String(i)))), now), null);
  for (const fetchedAt of [undefined, '2026-02-30T00:00:00Z', 'bad', '2026-12-18']) assert.equal(makeCheckpoint({ papers: [paper('a')], fetchedAt }, now), null);
  assert.equal(makeCheckpoint(lib([paper('a'), paper('a')]), now), null);
});

test('restored reminders require a one-to-one public identity across the checkpoints', () => {
  const prior = makeCheckpoint(lib([paper('a', { pmid: '123' }), paper('b', { pmid: '123' }),
    paper('c', { doi: '10.1234/c' }), paper('d', { pmid: '789' })]), now);
  const next = lib([paper('merged', { pmid: '123', abstract: 'Text' }),
    paper('c1', { doi: '10.1234/c', abstract: 'Text' }), paper('c2', { doi: '10.1234/c', abstract: 'Text' }),
    paper('other', { pmid: '789', abstract: 'Text' })], '2026-12-21T00:00:00Z');
  const changes = compareCheckpoint(prior, next);
  assert.deepEqual([...changes.restored], ['merged', 'other']);
  assert.deepEqual([...changes.uniqueRestored], ['other']);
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
