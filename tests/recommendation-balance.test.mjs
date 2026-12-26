import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recommendationFeed, recommendationId, rankRecommendations,
  recommendationPage, firstPageImpact,
} from '../dist/recommendations.js';
import { searchScores } from '../dist/search-interests.js';

const now = Date.parse('2026-12-20');
const make = (id, title, day = 20) => ({
  id, title, publishedAt: '2026-12-' + day, abstract: '', topics: ['general'],
});
const source = make('outside', 'transport feedback');
const like = { id: recommendationId(source), title: source.title, choice: 1 };
const reject = { id: 'id:other', title: 'unrelated', choice: -1 };
const ids = rows => rows.map(row => row.paper.id);
const entering = (a, b) => ids(b).slice(0, 8).filter(id => !ids(a).slice(0, 8).includes(id)).length;
const keywords = (papers, weight) => searchScores(papers, {
  items: [{ term: 'keyword', at: now }], weight,
}, {}, now);

test('a dislike moves the same publication behind other choices without removing it or breaking pagination', () => {
  const pool = Array.from({ length: 19 }, (_, i) =>
    make('p' + i, i % 2 ? 'Minerals' : 'Transport keyword', i ? 18 : 21));
  pool[0].doi = '10.1234/Article';
  const vote = { id: 'doi:10.1234/article', title: pool[0].title, choice: -1 };
  const matches = new Map(pool.map(p => [p.id, ['Topic']]));
  const reading = { progress: 'unread', isRead: p => p.id === 'p1' };
  const feed = (votes, page) => recommendationFeed(pool, votes, matches, {
    searches: keywords(pool, 3), bookmarks: [source], isRead: reading.isRead,
  }, page, true, reading);
  const original = feed([like], Infinity);
  const all = feed([like, vote], Infinity);
  assert.equal(ids(original.shown)[0], 'p0');
  assert.equal(ids(all.shown).at(-1), 'p0');
  assert.deepEqual(ids(all.shown).sort(), ids(original.shown).sort());
  assert.deepEqual(all.counts, original.counts);
  for (const n of [1, 2, 3]) {
    const part = feed([like, vote], n);
    assert.deepEqual(ids(part.shown), ids(all.shown).slice(0, n * 8));
    assert.equal(part.remaining, all.shown.length - part.shown.length);
  }
  assert.deepEqual(ids(feed([like], Infinity).shown), ids(original.shown));
  assert.deepEqual(ids(recommendationFeed(pool.slice(0, 1), [vote], matches, {}, 1, true).shown), ['p0']);
});

test('a single outside like still promotes matches without displacing the entire first eight', () => {
  const pool = Array.from({ length: 26 }, (_, i) => make('p' + i, i < 12 ? 'Minerals' : 'Transport feedback'));
  const feed = (votes, options = {}, page = 1) =>
    recommendationFeed(pool, votes, new Map(), options, page, false).shown;
  const fresh = feed([]);
  const liked = feed([like]);
  assert.equal(entering(fresh, liked), 4);
  assert.ok(liked.slice(0, 4).every(r => r.score === 2));
  const saved = feed([], { bookmarks: [source] });
  const picked = feed([], { picks: [source] });
  assert.equal(entering(fresh, saved), 4);
  assert.equal(entering(fresh, picked), 4);
  assert.deepEqual(ids(feed([like], { bookmarks: [source], picks: [source] })), ids(liked));
  const all = feed([like], {}, Infinity);
  assert.deepEqual(ids(liked), ids(all).slice(0, 8));
  assert.deepEqual(ids(feed([like], {}, 2)), ids(all).slice(0, 16));
  assert.deepEqual(ids(all).sort(), pool.map(p => p.id).sort());
  assert.equal(firstPageImpact(liked, feed([], {}, Infinity)).entered, 4);
  assert.deepEqual(ids(feed([])), ids(fresh));
});

test('keyword and positive feedback limits apply together after read, language and topic filters', () => {
  const pool = Array.from({ length: 80 }, (_, i) => make('p' + i,
    [i >= 25 ? 'Transport feedback' : 'Minerals', i % 5 ? '' : 'keyword', i % 11 ? '' : 'unrelated'].join(' '),
    i % 3 === 2 ? 19 : 20));
  const matches = new Map(pool.filter((p, i) => i % 3 === 2).map(p => [p.id, ['Local']]));
  const isRead = p => Number(p.id.slice(1)) % 4 === 0;
  const isBilingual = p => Number(p.id.slice(1)) % 7 !== 0;
  for (const only of [false, true]) for (const progress of ['all', 'read', 'unread']) {
    const reading = { progress, isRead, bilingualOnly: true, isBilingual };
    const feed = (votes, weight, bookmarks = [], page = 1) => recommendationFeed(pool, votes, matches,
      { bookmarks, isRead, searches: keywords(pool, weight) }, page, only, reading);
    const plain = feed([reject, like], 0, [source], Infinity);
    for (const weight of [1, 2, 3]) {
      const before = feed([reject], weight, [], Infinity);
      const liked = feed([reject, like], weight, [source], Infinity);
      const saved = feed([reject], weight, [source], Infinity);
      assert.ok(entering(before.shown, liked.shown) <= 4);
      assert.ok(entering(saved.shown, liked.shown) <= 4);
      assert.ok(entering(plain.shown, liked.shown) <= weight);
      assert.deepEqual(liked.counts, before.counts);
      assert.equal(liked.topicCount, before.topicCount);
      assert.equal(liked.candidateCount, pool.length);
      assert.ok(liked.topicCount > 0 && liked.topicCount < liked.candidateCount);
      assert.equal(liked.bilingualCount, before.bilingualCount);
      assert.deepEqual(ids(before.shown).sort(), ids(liked.shown).sort());
      const head = feed([reject, like], weight, [source]);
      assert.deepEqual(ids(head.shown), ids(liked.shown).slice(0, 8));
      assert.equal(head.remaining + head.shown.length, liked.shown.length);
      const neg = recommendationPage(rankRecommendations(pool, [reject], matches,
        { isRead, searches: keywords(pool, weight) }), Infinity, only, reading);
      assert.deepEqual(ids(before.shown), ids(neg.shown));
      assert.deepEqual(ids(feed([reject], weight, [make('unseen', 'Elsewhere')], Infinity).shown), ids(neg.shown));
    }
  }
});

test('local topic matches already promoted in the neutral view remain visible under heavy positive feedback', () => {
  const pool = Array.from({ length: 24 }, (_, i) =>
    make('p' + i, i >= 8 && i < 20 ? 'Transport feedback' : 'Minerals', i > 19 ? 12 : 20));
  const matches = new Map([['p20', ['A']], ['p21', ['B']]]);
  const fresh = recommendationFeed(pool, [], matches, {}, 1, false);
  const liked = recommendationFeed(pool, [like], matches, {}, 1, false);
  for (const result of [fresh, liked]) {
    assert.ok(ids(result.shown).includes('p20'));
    assert.ok(ids(result.shown).includes('p21'));
  }
  assert.equal(entering(fresh.shown, liked.shown), 4);
});

test('ties reward specific positive terms and leave unrelated dates, negative feedback and retractions intact', () => {
  const pool = Array.from({ length: 14 }, (_, i) => make('p' + i, i === 13 ? 'Feedback' : 'Transport'));
  pool.push(make('prior', 'Feedback', 19));
  const liked = recommendationFeed(pool, [like], new Map(), {}, Infinity, false);
  assert.equal(liked.shown[0].paper.id, 'p13');
  assert.equal(liked.shown.at(-1).paper.id, 'prior');
  const retracted = { ...pool[1], isRetraction: true };
  const hidden = recommendationFeed(pool, [like], new Map(), { bookmarks: [retracted] }, Infinity, false);
  assert.ok(!ids(hidden.shown).includes(retracted.id));
  assert.equal(hidden.candidateCount, pool.length - 1);
  const votes = [{ ...like, choice: -1 }];
  const old = recommendationPage(rankRecommendations(pool, votes), Infinity, false);
  assert.deepEqual(ids(recommendationFeed(pool, votes, new Map(), {}, Infinity, false).shown), ids(old.shown));
});
