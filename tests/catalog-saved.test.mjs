import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogDefaults, catalogIndex } from '../dist/library-catalog.js';
import { catalogSavedPanel, catalogWatchStore, prepareCatalogArrivals, recentCatalogMatches, resumeCatalogArrivals } from '../dist/catalog-saved.js';

const before = '2026-12-20T01:56:58.873Z', after = '2026-12-21T02:08:10.194Z';
const filters = { ...catalogDefaults, query: 'AI', within: 'climate', titleOnly: true, journal: 'Science',
  author: 'Li', abstracts: true, fromYear: '2020', toYear: '2026', section: 'current' };
function memory(raw = null) {
  return { raw, writes: 0, getItem() { return this.raw; }, setItem(_, text) { this.raw = text; this.writes++; },
    removeItem() { this.raw = null; this.writes++; } };
}
test('restores the complete catalog query only on explicit save and stores no results', () => {
  const storage = memory(), a = catalogWatchStore(storage);
  assert.equal(a.items.length, 0);
  assert.equal(storage.writes, 0);
  assert.equal(a.add(' Example ', filters, before), '');
  assert.deepEqual(catalogWatchStore(storage).items, [{ name: 'Example', filters, checkedAt: before }]);
  assert.equal(storage.writes, 1);
  assert.ok(a.add('Ｅxample', { ...filters, query: 'ML' }, after));
  assert.ok(a.add('New title', filters, after));
  assert.ok(a.add('bad', { ...filters, private: 'text' }, after));
  assert.ok(a.add('bad', { ...filters, query: 'x AND' }, after));
  assert.ok(a.add('bad', { ...filters, toYear: '2016' }, after));
  assert.ok(a.add('bad', { ...filters, section: 'constructor' }, after));
  assert.ok(a.add('empty', { ...catalogDefaults }, after));
  assert.equal(storage.writes, 1);
  assert.equal(a.remove('Example'), '');
  assert.equal(storage.raw, null);
  assert.equal(a.undo(), '');
  assert.deepEqual(a.items[0].filters, filters);
});

test('reading never advances the time and acknowledgement is explicit, monotonic and reversible', () => {
  const storage = memory(), store = catalogWatchStore(storage);
  store.add('One', filters, before);
  assert.ok(store.acknowledge('One', '2026-02-30T12:00:00Z'));
  assert.ok(store.acknowledge('One', '2026-12-01T00:00:00Z'));
  const original = storage.raw;
  assert.equal(store.acknowledge('One', after), '');
  assert.equal(store.items[0].checkedAt, after);
  assert.equal(store.undo(), '');
  assert.equal(storage.raw, original);
  for (const section of ['archive', 'extra']) {
    assert.equal(store.add(section, { ...filters, section }, after), '');
    assert.equal(store.items[0].checkedAt, null);
    assert.ok(store.acknowledge(section, after));
  }
  store.add('Offline', { ...filters, query: 'ML' }, null);
  assert.equal(store.items[0].checkedAt, null);
  assert.equal(store.acknowledge('Offline', after), '');
});

test('a newer tab, unavailable or malformed storage and quota errors never overwrite saved searches', () => {
  const mem = memory(), a = catalogWatchStore(mem), b = catalogWatchStore(mem);
  a.add('a', filters, before);
  const prior = mem.raw;
  assert.ok(b.add('b', filters, after));
  assert.equal(mem.raw, prior);
  b.refresh();
  assert.deepEqual(b.items, a.items);
  mem.setItem = () => { throw Error('quota'); };
  assert.ok(a.acknowledge('a', after));
  assert.equal(a.items[0].checkedAt, before);
  assert.equal(mem.raw, prior);
  for (const raw of ['{bad', '{"version":2,"items":[]}', '{"version":1,"items":[null]}',
    prior.replace('"current"', '"bogus"'), 'x'.repeat(120001)]) {
    const damaged = memory(raw), store = catalogWatchStore(damaged);
    assert.ok(store.problem);
    assert.ok(store.add('other', filters, after));
    assert.equal(damaged.raw, raw);
  }
  assert.ok(catalogWatchStore({ getItem() { throw Error('blocked'); } }).problem);
});

test('comparison uses the discovery interval, excludes undated sources and respects scopes and metadata', () => {
  const sample = { title: 'AI and climate', abstract: 'Text', publishedAt: '2021-01-01', journal: 'Science',
    authors: 'Li M', topics: [], discoveredAt: after };
  const entry = (id, changes = {}) => ({ ...sample, id, ...changes });
  const { records } = catalogIndex({ current: [
    entry('new'), entry('before', { discoveredAt: before }), entry('future', { discoveredAt: '2026-12-29T08:00:00Z' }),
    entry('old', { discoveredAt: '2026-11-30T07:00:00Z', publishedAt: '2026-12-21' }),
    entry('unknown', { discoveredAt: '' }), entry('wrong', { authors: 'Liu' }), entry('no-abstract', { abstract: '' }),
    entry('retracted', { isRetraction: true }),
  ], earlier: [entry('moved')], extras: [entry('external')] });
  const inspect = prepareCatalogArrivals(records);
  const get = (section, checkedAt = before, through = after) => inspect({ filters: { ...filters, section }, checkedAt }, through);
  assert.deepEqual(get('current').papers.map(r => r.paper.id), ['new']);
  assert.deepEqual(get('earlier').papers.map(r => r.paper.id), ['moved']);
  assert.equal(get('').papers.length, 2);
  assert.equal(get('', after).papers.length, 0);
  assert.equal(get('extra'), null);
  assert.equal(get('archive'), null);
  assert.equal(get('', null), null);
  assert.equal(get('', after, before), null);
  assert.equal(get('', before, null), null);
});

test('only an unchanged watch can resume review when returning from quick search', () => {
  const item = { name: 'Review', filters, checkedAt: before };
  assert.equal(resumeCatalogArrivals(item, { ...filters }), item.name);
  for (const key of Object.keys(filters)) {
    assert.equal(resumeCatalogArrivals(item, { ...filters, [key]: catalogDefaults[key] }), '', key);
  }
  assert.equal(resumeCatalogArrivals(null, filters), '');
  assert.equal(resumeCatalogArrivals({ ...item, checkedAt: null }, filters), '');
  assert.equal(resumeCatalogArrivals({ ...item, filters: { ...filters, section: '' } },
    { ...filters, section: '' }), 'Review');
});

test('recent reminders list each matching current paper once and keep the matching saved names', () => {
  const entry = (id, changes = {}) => ({ id, title: 'AI and climate', abstract: 'Text', publishedAt: '2021-01-01',
    journal: 'Science', authors: 'Li M', topics: [], discoveredAt: after, ...changes });
  const current = [entry('first'), entry('second', { title: 'AI only' }), entry('old', { discoveredAt: before }),
    entry('withdrawn', { isRetraction: true }), entry('undated', { discoveredAt: '' })];
  const watch = (name, section, query, checkedAt = before) =>
    ({ name, filters: { ...catalogDefaults, titleOnly: true, query, section }, checkedAt });
  const list = [watch('climate <&>', '', 'climate'), watch('AI', 'current', 'AI'), watch('past', 'earlier', 'AI'),
    watch('archive', 'archive', 'AI'), watch('no start', '', 'AI', null), watch('read', '', 'AI', after)];
  const initial = JSON.stringify(list);
  const matches = recentCatalogMatches({ current, list, through: after });
  assert.deepEqual(matches.map(({ paper, names }) => [paper.id, names]), [
    ['first', ['climate <&>', 'AI']], ['second', ['AI']],
  ]);
  assert.equal(matches[0].paper, current[0]);
  assert.deepEqual(recentCatalogMatches({ current, list, through: before }), []);
  assert.deepEqual(recentCatalogMatches({ current, list, through: null }), []);
  assert.equal(JSON.stringify(list), initial);
});

test('a watched abstract can appear after discovery without becoming a new arrival', () => {
  const known = { id: 'known', title: 'AI and climate', abstract: 'Text', discoveredAt: before,
    journal: 'Science', authors: 'Li M', publishedAt: '2021-01-01', topics: [] };
  const current = [known, { ...known, id: 'new', discoveredAt: after },
    { ...known, id: 'missing', abstract: '   ' }, { ...known, id: 'withdrawn', isRetraction: true },
    { ...known, id: 'unknown', discoveredAt: '' }, { ...known, id: 'not-matched', title: 'AI only' }];
  const list = [{ name: 'Watch', filters, checkedAt: before },
    { name: 'Other', filters: { ...filters, section: '' }, checkedAt: before }];
  const base = { current, list, through: after };
  const restored = new Set(current.map(p => p.id));
  const options = { ...base, restored, recordedAt: before };
  const initial = JSON.stringify([current, list]);
  const arrivals = recentCatalogMatches(base);
  assert.deepEqual(arrivals, [{ paper: current[1], names: ['Watch', 'Other'] }]);
  assert.deepEqual(recentCatalogMatches(options), [...arrivals, { paper: known, names: ['Watch', 'Other'], restored: true }]);
  for (const recordedAt of [undefined, 'invalid', '2026-12-19T00:00:00Z', after]) {
    assert.deepEqual(recentCatalogMatches({ ...options, recordedAt }), arrivals);
  }
  for (const extra of [{ section: 'earlier' }, { section: 'archive' }, { abstracts: false },
    { journal: 'Nature' }, { author: 'Smith' }, { toYear: '2020' }, { within: 'Text' }]) {
    const watch = { ...list[0], filters: { ...filters, ...extra } };
    assert.deepEqual(recentCatalogMatches({ ...options, list: [watch] }),
      recentCatalogMatches({ ...base, list: [watch] }));
  }
  assert.equal(JSON.stringify([current, list]), initial);
});

test('a paper new to an older watch is counted only once even if another watch sees a restored abstract', () => {
  const current = [{ id: 'paper', title: 'AI and climate', abstract: 'Text', discoveredAt: before, topics: [] }];
  const group = { ...catalogDefaults, query: 'climate', abstracts: true };
  const earlier = { name: 'Older', filters: group, checkedAt: '2026-12-19T00:00:00Z' };
  const recent = { name: 'Recent', filters: { ...group, section: 'current' }, checkedAt: before };
  for (const list of [[earlier, recent], [recent, earlier]]) {
    assert.deepEqual(recentCatalogMatches({ current, list, through: after, recordedAt: before, restored: new Set(['paper']) }),
      [{ paper: current[0], names: ['Older'] }]);
  }
});

test('arrival review can manage stored searches without offering to save a nonexistent query', () => {
  const store = catalogWatchStore(memory());
  assert.equal(store.add('Review', filters, before), '');
  const item = store.items[0], row = { item, through: after, result: { papers: [{}] } };
  const options = { store, summary: [row], open: true, esc: String, time: String, message: '', draft: '' };
  const review = catalogSavedPanel({ ...options, review: true });
  assert.match(review, /catalog-watch-new/);
  assert.match(review, /catalog-watch-apply/);
  assert.doesNotMatch(review, /catalog-save-form|catalog-watch-mark/);
  assert.match(catalogSavedPanel({ ...options, review: true, active: row }), /catalog-watch-mark/);
  assert.match(catalogSavedPanel(options), /catalog-save-form/);
  assert.equal(store.items[0].checkedAt, before);
});

test('review keeps a watch requiring earlier data unavailable until that scope can be compared', () => {
  const store = catalogWatchStore(memory());
  assert.equal(store.add('Rolling', { ...filters, section: '' }, before), '');
  const item = store.items[0], row = { item, through: null, result: null };
  const review = catalogSavedPanel({ store, summary: [row], open: true, review: true, esc: String,
    time: String, message: '', draft: '' });
  assert.match(review, /当前无法比较/);
  assert.doesNotMatch(review, /暂无新增|catalog-watch-new|catalog-watch-mark/);
  assert.match(review, /catalog-watch-apply/);
  assert.equal(store.items[0].checkedAt, before);
});
