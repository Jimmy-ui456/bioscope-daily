import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmedTerms, onlineTerms, searchPreferences, searchScores } from '../dist/search-interests.js';
import { readingSearchResults } from '../dist/reader.js';
import { rankRecommendations, recommendationId, recommendationPage, firstPageImpact } from '../dist/recommendations.js';
import { readingShortlist } from '../dist/shortlist.js';

const day = '2026-12-20', now = Date.parse(day), DAY = 86400000;
const paper = (id, title, abstract = 'A short abstract.') => ({ id, title, abstract, publishedAt: day, topics: ['synthetic'] });
const unrelated = paper('other', 'Transport across membranes');
const title = paper('target', 'Proteomics of food systems');
const text = paper('abstract', 'Cell architecture', 'Insights from proteomics.');
const list = [unrelated, text, title];
const pref = (term, weight = 2) => ({ items: [{ term, at: now }], weight });
const find = (papers, query) => confirmedTerms(readingSearchResults(papers, query, {}, { locate: true }));
const ids = rows => rows.map(row => row.paper.id);
function memory() {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
}

test('only successful positive title and abstract terms are remembered, never authors, identifiers or excluded terms', () => {
  const records = [{ ...title, authors: 'Sample Author', journal: 'Flying Journal', pmid: '1234567', doi: '10.1010/test' }, text];
  for (const query of ['Sample Author', 'Flying Journal', '10.1010/test', '1234567', 'TIAB:', 'NOT inactive', 'none-found', '(proteomics', 'proteomics AND nonexistent']) {
    assert.deepEqual(find(records, query), [], query);
  }
  assert.deepEqual(find(records, '(proteomics AND food) NOT architecture'), ['proteomics', 'food']);
  assert.deepEqual(find(records, '(proteomics AND missing) OR architecture'), ['architecture']);
  assert.deepEqual(find(records, 'TIAB:"food systems"'), ['food systems']);
  assert.deepEqual(find([{...title, isRetraction: true}], 'proteomics'), []);
  assert.deepEqual(find([paper('p', 'Chain length')], 'AI'), []);
  assert.deepEqual(find([paper('p', 'AI-assisted classification')], 'ＡＩ'), ['ai']);
});

test('extra sources learn only positive evidence from eligible records, with cross-library retractions excluded', () => {
  const hits = readingSearchResults([title, text], 'TIAB:food OR architecture NOT missing', {}, { locate: true });
  assert.deepEqual(confirmedTerms(hits, {}, p => p.id === title.id), ['architecture']);
  assert.deepEqual(confirmedTerms(hits, {}, () => true), []);
  const inJournal = { papers: [text], matchedTerms: () => ['architecture', 'architect', 'unmatched'] };
  assert.deepEqual(confirmedTerms(inJournal), ['architecture']);
  assert.deepEqual(confirmedTerms({ papers: [text] }), []); // identifier-only search
});

test('online search uses returned text and only positive fields', () => {
  const fields = { terms: 'proteomics', title: 'food systems', anyPhrases: 'insights,absent', excludePhrases: 'cell', journal: 'architecture', author: 'short' };
  assert.deepEqual(onlineTerms(fields, [title, text]), ['proteomics', 'food systems', 'insights']);
  assert.deepEqual(onlineTerms({ ...fields, doi: '10.1010/test' }, [title]), []);
  assert.deepEqual(onlineTerms(fields, []), []);
  assert.deepEqual(onlineTerms({ terms: 'cell NOT architecture' }, [text]), []);
});

test('a local interest expires, can be removed, and equivalent bilingual queries refresh one slot', () => {
  const storage = memory(), a = searchPreferences(storage, 'key'), b = searchPreferences(storage, 'key');
  assert.equal(a.update({ terms: ['Proteomics', 'ＤＮＡ'] }, now), true);
  assert.equal(b.update({ terms: ['蛋白质组学'] }, now + DAY), true);
  assert.deepEqual(a.read(now + DAY).items.map(x => x.term), ['蛋白质组学', 'dna']);
  a.update({ remove: 'dna' }, now + DAY);
  assert.equal(b.read(now + DAY).items.length, 1);
  assert.equal(a.read(now + 15 * DAY).items.length, 0);
  assert.ok(!storage.getItem('key').includes('蛋白质组学'));
  for (let i = 0; i < 15; i++) a.update({ terms: ['term' + i] }, now);
  assert.equal(b.read(now).items.length, 12);
  b.update({ clear: true }, now);
  assert.equal(a.read(now).items.length, 0);
  a.update({ weight: 0 }, now);
  b.update({ terms: ['proteomics'] }, now);
  assert.equal(b.read(now).weight, 0);
  assert.deepEqual(b.read(now).items, []);
  b.update({ picks: false, weight: 3 }, now);
  assert.equal(a.read(now).picks, false);
  assert.deepEqual(a.read(now).items, []);
});

test('malformed data and blocked storage neither break reading nor silently overwrite unknown data', () => {
  const storage = memory(), local = searchPreferences(storage, 'key');
  storage.setItem('key', '{"version":2}');
  assert.ok(local.read().unavailable);
  assert.equal(local.update({ terms: ['proteomics'] }), false);
  assert.equal(storage.getItem('key'), '{"version":2}');
  assert.ok(local.update({ reset: true }));
  assert.deepEqual(local.read().items, []);
  const denied = searchPreferences({ getItem() { throw Error(); } }, 'key');
  assert.equal(denied.read().weight, 0);
  assert.equal(denied.update({ terms: ['proteomics'] }), false);
  const locked = searchPreferences({ getItem: () => null, setItem() { throw Error(); } }, 'key');
  assert.equal(locked.update({ terms: ['proteomics'] }), false);
});

test('title outranks abstract, strength decays, whole words and bilingual equivalents work, terms never stack', () => {
  const prefs = pref('蛋白质组学');
  const score = (p, at = now) => searchScores(list, p, {}, at);
  const searches = score(prefs);
  assert.deepEqual(ids(rankRecommendations(list, [], new Map(), { searches })), ['target', 'abstract', 'other']);
  assert.equal(searches.get('target').days, 2 * searches.get('abstract').days);
  assert.equal(searches.get('target').term, '蛋白质组学');
  assert.equal(score(pref('proteomics', 1)).get('target').days < searches.get('target').days, true);
  assert.equal(score(pref('proteomics', 3)).get('target').days > searches.get('target').days, true);
  assert.equal(score(prefs, now + 7 * DAY).get('target').days, searches.get('target').days / 2);
  assert.equal(score(prefs, now + 14 * DAY).size, 0);
  assert.equal(score(pref('proteomics', 0)).size, 0);
  assert.deepEqual(score({ ...prefs, items: [...prefs.items, ...pref('food').items] }), searches);
  const result = searchScores([paper('n', 'Chain assembly'), paper('y', 'AI-based design')], pref('ai'), {}, now);
  assert.deepEqual([...result.keys()], ['y']);
});

test('votes override selection, bookmarks and searches, including direct dislikes and shared identities', () => {
  const seed = { ...paper('seed', 'Proteomics'), doi: '10.1234/abc' };
  const searches = searchScores(list, pref('proteomics'), {}, now);
  const rank = (options, votes = []) => rankRecommendations(list, votes, new Map(), options).find(row => row.paper === title);
  const both = { searches, picks: [seed], bookmarks: [{ ...seed, id: 'online' }] };
  assert.equal(rank(both).pickDays, 1.5);
  assert.equal(rank(both).bookmarkDays, 0);
  assert.equal(rank(both).search, undefined);
  assert.equal(rank({ searches, bookmarks: [seed] }).bookmarkDays, 1);
  const vote = choice => [{ id: recommendationId(seed), title: seed.title, choice }];
  const up = rank(both, vote(1)), down = rank(both, vote(-1));
  assert.equal(up.rankDay, up.date + 2);
  assert.equal(down.rankDay, down.date - 2);
  assert.equal(down.search, undefined);
  assert.equal(rank(both, [{ id: recommendationId(title), title: title.title, choice: -1 }]).rankDay, down.date);
  assert.equal(rank({ picks: [{ ...seed, isRetraction: true }] }).pickDays, undefined);
  assert.equal(rank({ searches }).search.term, 'proteomics');
  assert.deepEqual(ids(rankRecommendations(list, [])), ['other', 'abstract', 'target']);
});

test('shortlist uses the same weights while preserving read, dislike, date and checkpoint boundaries', () => {
  const searches = searchScores(list, pref('proteomics'), {}, now);
  const get = overrides => ids(readingShortlist({ papers: list, topics: ['synthetic'], day, searches, ...overrides }));
  assert.deepEqual(get({}), ['target', 'abstract', 'other']);
  assert.deepEqual(get({ isRead: p => p === title }), ['abstract', 'other']);
  assert.deepEqual(get({ votes: [{ id: recommendationId(title), choice: -1, title: title.title }] }), ['abstract', 'other']);
  assert.deepEqual(get({ changes: { added: new Set(['other']), restored: new Set() } }), ['other']);
  assert.deepEqual(get({ day: '2026-12-19' }), []);
});

test('a useful paper strengthens related keyword matches, not itself; undo, dislike and retraction remove that inference', () => {
  const searches = searchScores(list, pref('proteomics'), {}, now);
  const rank = (options, votes = []) => rankRecommendations(list, votes, new Map(), { ...options, searches });
  const match = (rows, p = text) => rows.find(r => r.paper === p).search;
  const original = match(rank({}));
  const source = { id: recommendationId(title), title: title.title };
  const choice = value => [{ ...source, choice: value }];
  const saved = match(rank({ bookmarks: [title] }));
  const picked = match(rank({ bookmarks: [title], picks: [title] }));
  const liked = match(rank({ bookmarks: [title], picks: [title] }, choice(1)));
  assert.deepEqual([saved.source, picked.source, liked.source], ['收藏', '精选', '喜欢']);
  assert.ok(original.days < saved.days && saved.days < picked.days && picked.days < liked.days);
  assert.equal(liked.days, original.days * 2);
  assert.equal(match(rank({ picks: [title] }), title).days, searches.get(title.id).days);
  assert.deepEqual(match(rank({ picks: [title] }, choice(-1))), original);
  assert.equal(match(rank({ picks: [title] }, choice(-1)), title), undefined);
  assert.deepEqual(match(rank({ knownPapers: [{ ...title, isRetraction: true }] }, choice(1))), original);
  assert.deepEqual(match(rank({})), original);
  assert.equal(match(rank({}, [{ id: 'id:online', title: '蛋白质组学', choice: 1 }])).source, '喜欢');
});

test('negative feedback affects the paper and similar titles without vetoing a search across unrelated titles', () => {
  const otherSubject = paper('elsewhere', 'Flow measurement', 'Proteomics is discussed.');
  const similar = paper('similar', 'Food systems across countries', 'New work in proteomics.');
  const pool = [title, otherSubject, similar];
  const searches = searchScores(pool, pref('proteomics'), {}, now);
  const vote = { id: recommendationId(title), title: title.title, choice: -1 };
  const ranked = rankRecommendations(pool, [vote], new Map(), { searches, bookmarks: [title] });
  const get = id => ranked.find(r => r.paper.id === id);
  assert.equal(get(title.id).search, undefined);
  assert.ok(get(similar.id).score < 0);
  assert.equal(get(similar.id).search, undefined);
  assert.deepEqual(get(otherSubject.id).search, searches.get(otherSubject.id));
  assert.equal(rankRecommendations(pool, [vote]).some(r => r.search), false);
  assert.equal(rankRecommendations(pool, [], new Map(), { searches }).filter(r => r.search).length, 3);
});

test('an available abstract outside the candidate list supports a search without storing a second copy of feedback', () => {
  const archived = paper('past', 'A historical overview', 'Methods in proteomics.');
  const searches = searchScores(list, pref('proteomics'), {}, now);
  const vote = Object.freeze({ id: recommendationId(archived), title: archived.title, choice: 1 });
  const match = (options, votes = []) => rankRecommendations(list, votes, new Map(), { searches, ...options })
    .find(r => r.paper === text).search;
  const original = match({});
  assert.equal(match({ bookmarks: [archived] }).days, original.days * 1.25);
  assert.equal(match({ picks: [archived] }).days, original.days * 1.6);
  assert.equal(match({ knownPapers: [archived] }, [vote]).days, original.days * 2);
  assert.deepEqual(match({ knownPapers: [archived] }), original);
  assert.deepEqual(match({}, [vote]), original);
  assert.deepEqual(match({ bookmarks: [{ ...archived, abstract: 'Not about proteomicsXYZ.' }] }), original);
  assert.deepEqual(match({ bookmarks: [archived], knownPapers: [{ ...archived, isRetraction: true }] }), original);
  assert.deepEqual(match({ bookmarks: [archived] }, [{ ...vote, choice: -1 }]), original);
  assert.equal(match({ bookmarks: [archived], searches: new Map() }), undefined);
  assert.equal(Object.hasOwn(vote, 'abstract'), false);
});

test('the impact preview compares the visible first page to the complete alternative, preserving filters and order', () => {
  const pool = Array.from({ length: 42 }, (_, i) => paper('m' + i, i === 40 ? 'Proteomics' : 'Minerals'));
  const terms = searchScores(pool, pref('proteomics'), {}, now);
  const base = rankRecommendations(pool, []);
  const weighted = rankRecommendations(pool, [], new Map(), { searches: terms });
  const reading = { progress: 'unread', isRead: p => p.id === 'm0', bilingualOnly: true, isBilingual: p => p.id !== 'm1' };
  const before = recommendationPage(base, Infinity, false, reading).shown;
  const after = recommendationPage(weighted, 2, false, reading).shown;
  const idsBefore = ids(before), idsAfter = ids(after);
  assert.deepEqual(firstPageImpact(after, before), {
    size: 8, entered: 1, higher: [{ paper: pool[40], from: 39, to: 1 }]
  });
  assert.deepEqual(firstPageImpact(before, before), { size: 8, entered: 0, higher: [] });
  assert.deepEqual(ids(before), idsBefore);
  assert.deepEqual(ids(after), idsAfter);
  assert.equal(firstPageImpact(after, before.slice(0, 8)), null);
  assert.equal(firstPageImpact(after, before.concat(before[0])), null);
  const pair = before.slice(0, 2);
  assert.deepEqual(firstPageImpact(pair.slice().reverse(), pair), { size: 2, entered: 0, higher: [{ paper: pair[1].paper, from: 2, to: 1 }] });
  assert.deepEqual(firstPageImpact([], []), { size: 0, entered: 0, higher: [] });
});

test('topic promotion cannot spend extra search slots after the read and language filters', () => {
  const dates = [18, 15, 18, 17, 14, 18, 14, 14, 17, 16, 20, 15, 20, 15, 15, 19, 16, 17, 14, 20, 17];
  const matches = new Map([1, 4, 6, 10, 18, 20].map(i => [String(i), ['Local']]));
  const hits = new Set([0, 2, 4, 6, 7, 14, 15, 17, 18]);
  const pool = dates.map((date, i) => ({ ...paper(String(i), hits.has(i) ? 'Proteomics' : 'Minerals'), publishedAt: '2026-12-' + date }));
  const hidden = new Set(['0', '2', '9', '14', '20']);
  const isRead = p => hidden.has(p.id);
  for (const bilingualOnly of [false, true]) {
    const reading = { progress: bilingualOnly ? 'all' : 'unread', isRead, bilingualOnly, isBilingual: p => !isRead(p) };
    const run = (searches, page) => ids(recommendationPage(
      rankRecommendations(pool, [], matches, { searches, isRead }), page, false, reading).shown);
    const baseline = run(new Map(), Infinity);
    for (const weight of [1, 2, 3]) {
      const searches = searchScores(pool, pref('proteomics', weight), {}, now);
      const first = run(searches, 1), all = run(searches, Infinity);
      assert.ok(first.filter(id => !baseline.slice(0, 8).includes(id)).length <= weight);
      assert.deepEqual(all.slice(0, 8), first);
      assert.deepEqual([...all].sort(), [...baseline].sort());
    }
  }
});

test('after filtering each page keeps its ordinary share, and loading more is stable and complete', () => {
  const pool = Array.from({ length: 49 }, (_, i) => paper('p' + i, i < 24 ? 'Minerals' : 'Proteomics'));
  const hidden = new Set(['p1', 'p3', 'p25', 'p39']);
  const reading = { progress: 'unread', isRead: p => hidden.has(p.id) };
  for (const weight of [1, 2, 3]) {
    const searches = searchScores(pool, pref('proteomics', weight), {}, now);
    const ranked = rankRecommendations(pool, [], new Map(), { searches });
    const page = n => recommendationPage(ranked, n, false, reading);
    const first = page(1), all = page(10);
    assert.equal(first.shown.filter(row => row.search).length, weight);
    assert.equal(first.remaining, 37);
    assert.deepEqual(ids(first.shown), ids(all.shown).slice(0, 8));
    assert.deepEqual(ids(page(2).shown), ids(all.shown).slice(0, 16));
    assert.equal(page(2).shown.filter(row => row.search).length, weight * 2);
    assert.deepEqual(ids(all.shown).sort(), pool.map(p => p.id).filter(id => !hidden.has(id)).sort());
  }
});
