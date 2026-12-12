import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRecommendations, recommendationId, exactRecommendationRetraction, changeRecommendationVote, restoreRecommendationVotes } from '../dist/recommendations.js';
import { persistRecommendationVotes, readLocalReaderState } from '../dist/local-state.js';
import { onlineCitation } from '../dist/online-search.js';

const voted = { id: 'a', doi: '10.1234/item/v1', title: 'Catalytic phosphatase analysis', publishedAt: '2026-11-20', topics: ['synthetic'] };
const similar = { id: 'b', title: 'Phosphatase characterization', publishedAt: '2026-11-19', topics: ['metabolic'] };
const unrelated = { id: 'c', title: 'Spectral imaging', publishedAt: '2026-11-20', topics: ['synthetic'] };
const deprecated = { ...similar, id: 'retracted', isRetraction: true };
const candidate = [voted, similar, unrelated, deprecated];
const signal = { id: recommendationId(voted), title: voted.title, choice: 1 };
const fields = (papers, votes) => rankRecommendations(papers, votes).map(row => [row.paper.id, row.score]);

test('收藏轻推其他题名相似论文，取消后还原，站内和在线同 DOI 只计一次', () => {
  const recent = [unrelated, { ...similar, publishedAt: unrelated.publishedAt }, voted];
  const crossref = onlineCitation({ provider: 'crossref', doi: voted.doi.toUpperCase(), title: voted.title });
  const rank = bookmarks => rankRecommendations(recent, [], new Map(), { bookmarks });
  const before = rank([]);
  const after = rank([voted, crossref]);
  assert.equal(before[0].paper.id, unrelated.id);
  assert.equal(after[0].paper.id, similar.id);
  assert.deepEqual(after[0].matched, ['phosphatase']);
  assert.equal(after[0].bookmarkDays, 1);
  assert.equal(after.find(row => row.paper === voted).bookmarkDays, 0);
  assert.deepEqual(after, rank([crossref]));
  assert.deepEqual(rank([]), before);
});

test('显式反馈优先，撤回后恢复收藏影响，已知撤稿不贡献偏好或进入推荐', () => {
  const options = { bookmarks: [voted] };
  const first = votes => rankRecommendations([similar], votes, new Map(), options)[0];
  assert.equal(first([signal]).bookmarkDays, 0);
  const down = first([{ ...signal, choice: -1 }]);
  assert.equal(down.rankDay, down.date - 2);
  assert.equal(first([]).bookmarkDays, 1);
  const withdrawn = { ...voted, id: 'another-source', isRetraction: true };
  const rows = rankRecommendations([voted, similar], [signal], new Map(), { ...options, knownPapers: [withdrawn] });
  assert.deepEqual(rows.map(r => [r.paper.id, r.score, r.bookmarkDays]), [['b', 0, 0]]);
  assert.equal(rankRecommendations([similar], [], new Map(), { bookmarks: [withdrawn] })[0].bookmarkDays, 0);
});

test('单一常见词不扩散收藏偏好，多项收藏合计最多提前三天', () => {
  const many = Array.from({ length: 6 }, (_, i) => ({ ...similar, id: 'other-' + i }));
  const rank = bookmarks => rankRecommendations(many, [], new Map(), { bookmarks });
  assert.ok(rank([voted]).every(r => !r.bookmarkDays));
  const saved = Array.from({ length: 5 }, (_, i) => ({ ...similar, id: 'saved-' + i }));
  assert.ok(rank(saved).every(r => r.bookmarkDays === 3 && r.rankDay === r.date + 3));
  const unknown = { ...similar, publishedAt: null };
  assert.equal(rankRecommendations([unknown, unrelated], [], new Map(), { bookmarks: saved }).at(-1).paper, unknown);
});

test('在线题录可影响主库的其他近期论文，完整 DOI 跨来源共用同一可撤回偏好', () => {
  const doi = '10.12345/supplement/v1';
  const citation = onlineCitation({ provider: 'crossref', doi, title: 'Phosphatase observations' });
  const twin = onlineCitation({ provider: 'datacite', doi: doi.toUpperCase(), title: citation.title });
  const epmc = onlineCitation({ source: 'PPR', id: 'PPR1', doi, title: citation.title });
  const id = recommendationId(citation);
  assert.equal(id, recommendationId(twin));
  assert.equal(id, recommendationId(epmc));
  assert.equal(id, recommendationId({ ...voted, doi }));
  assert.notEqual(id, recommendationId({ ...voted, doi: doi.replace('/v1', '/v2') }));
  assert.equal(recommendationId(onlineCitation({ source: 'MED', id: '1234', title: 'Example' })), 'id:pmid:1234');

  const recent = [unrelated, similar, { ...voted, title: 'Older unrelated publication', publishedAt: '2026-11-18' }];
  const neutral = fields(recent, []);
  const positive = changeRecommendationVote([], id, 1, citation);
  assert.equal(fields(recent, positive.next)[0][0], 'b');
  const negative = changeRecommendationVote(positive.next, id, -1, twin);
  assert.equal(negative.next.length, 1);
  assert.equal(fields(recent, negative.next).at(-1)[0], 'b');
  assert.deepEqual(fields(recent, changeRecommendationVote(negative.next, id, -1, epmc).next), neutral);
  assert.deepEqual(restoreRecommendationVotes(JSON.parse(JSON.stringify(negative.next))).votes, negative.next);
});
test('已知撤稿只拦截同一完整 DOI，版本不同仍独立', () => {
  const doi = '10.12345/citation/v1';
  const citation = onlineCitation({ provider: 'datacite', doi, title: 'Different title' });
  const retracted = { ...voted, doi, isRetraction: true };
  assert.equal(exactRecommendationRetraction(citation, [retracted]), true);
  assert.equal(exactRecommendationRetraction(citation, [{ ...retracted, doi: doi.replace('/v1', '/v2') }]), false);
  assert.equal(exactRecommendationRetraction(citation, undefined), false);
});

test('喜欢和不喜欢立即提升或降低其他相似记录，撤回恢复原排序', () => {
  const neutral = [['a', 0], ['c', 0], ['b', 0]];
  assert.deepEqual(fields(candidate, []), neutral);
  assert.deepEqual(fields(candidate, [signal]), [['b', 1], ['a', 0], ['c', 0]]);
  assert.deepEqual(fields([similar, { ...unrelated, publishedAt: '2026-11-18' }], [signal]), [['b', 1], ['c', 0]]);
  assert.deepEqual(fields([similar, { ...unrelated, publishedAt: '2026-11-18' }], [{ ...signal, choice: -1 }]), [['c', 0], ['b', -1]]);
  assert.deepEqual(fields(candidate, []), neutral);
});

test('阅读偏好不会跨越大于有界日期位移的文献，缺失日期保留最后的稳定顺序', () => {
  const distant = { ...unrelated, publishedAt: '2026-10-01' };
  const undated = { ...similar, id: 'undated', publishedAt: null };
  const negative = Array.from({ length: 20 }, (_, i) => ({ ...signal, id: 'id:' + i, choice: -1 }));
  assert.deepEqual(fields([distant, undated, similar], negative), [['b', -8], ['c', 0], ['undated', -8]]);
});

test('版本化 DOI 独立、旧偏好仍能作用于其他文献、影响幅度有限', () => {
  assert.notEqual(recommendationId(voted), recommendationId({ ...voted, doi: '10.1234/item/v2' }));
  assert.deepEqual(fields([similar], Array.from({ length: 40 }, (_, i) => ({ ...signal, id: 'id:' + i }))), [['b', 8]]);
  assert.deepEqual(restoreRecommendationVotes([signal, signal, { ...signal, choice: 0 }]), { votes: [signal], skipped: 2 });
});

test('偏好只写本机专用记录并拒绝用旧版本覆盖跨标签页更新', () => {
  let raw = null;
  const storage = { getItem: key => key.endsWith('.recommendationVotes') ? raw : null,
    setItem: (key, value) => { assert.equal(key, 'bioscope.v1.recommendationVotes'); raw = value; } };
  const saved = persistRecommendationVotes(storage, [signal], null);
  assert.equal(saved.status, 'saved');
  assert.deepEqual(readLocalReaderState(storage).recommendationVotes, [signal]);
  assert.equal(persistRecommendationVotes(storage, [], null).status, 'changed');
  assert.equal(persistRecommendationVotes(storage, [], saved.raw).status, 'saved');
});
