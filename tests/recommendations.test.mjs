import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRecommendations, recommendationFeed, recommendationId, exactRecommendationRetraction, changeRecommendationVote, restoreRecommendationVotes, pmcVoteView } from '../dist/recommendations.js';
import { persistRecommendationVotes, readLocalReaderState } from '../dist/local-state.js';
import { onlineCitation } from '../dist/online-search.js';
import { readablePapers, readableCatchup } from '../dist/library-catalog.js';

const voted = { id: 'a', doi: '10.1234/item/v1', title: 'Catalytic phosphatase analysis', publishedAt: '2026-11-20', topics: ['synthetic'] };
const similar = { id: 'b', title: 'Phosphatase characterization', publishedAt: '2026-11-19', topics: ['metabolic'] };
const unrelated = { id: 'c', title: 'Spectral imaging', publishedAt: '2026-11-20', topics: ['synthetic'] };
const deprecated = { ...similar, id: 'retracted', isRetraction: true };
const candidate = [voted, similar, unrelated, deprecated];
const signal = { id: recommendationId(voted), title: voted.title, choice: 1 };
const fields = (papers, votes) => rankRecommendations(papers, votes).map(row => [row.paper.id, row.score]);

const oldPmc = { id: 'epmc:PMC:PMC1234567', collection: 'Europe PMC', source: 'PMC',
  pmcid: 'PMC1234567', sourceId: 'PMC1234567', title: 'Regional registry of coastal populations',
  publishedAt: '2026-11-21', topics: ['microbial'], abstract: 'Regional registry comparison.' };
const indexedPmc = { ...oldPmc, doi: '10.12345/coastal', pmid: '7654321' };
const priorVote = { id: recommendationId(oldPmc), title: oldPmc.title, choice: -1 };
const currentVote = { ...priorVote, id: recommendationId(indexedPmc) };

const archivedShell = { ...oldPmc, abstract: '', journal: 'Example Journal', type: 'Article' };
const archivedFull = { ...indexedPmc, id: currentVote.id, source: 'MED', sourceId: indexedPmc.pmid,
  journal: archivedShell.journal, type: archivedShell.type };

function archivedFeed(pool, votes, catchup = true) {
  const reading = { isRead: () => false, progress: 'unread', isBilingual: () => true };
  const matches = new Map(pool.map(p => [p.id, ['coast']]));
  const choices = new Map(votes.map(v => [v.id, v.choice]));
  const eligible = catchup ? readableCatchup(pool, p => choices.get(recommendationId(p))) : readablePapers(pool);
  return recommendationFeed(eligible, votes, matches, {}, 1, false, reading);
}

test('catch-up applies dislikes after choosing the verified record with an abstract', () => {
  const pair = Object.freeze([archivedShell, archivedFull]);
  const votes = Object.freeze([{ ...currentVote }]);
  const feed = archivedFeed(pair, votes);
  assert.deepEqual(feed.shown, []);
  assert.deepEqual(feed.counts, { all: 0, read: 0, unread: 0 });
  assert.deepEqual([feed.candidateCount, feed.topicCount, feed.bilingualCount, feed.remaining], [0, 0, 0, 0]);
  for (const result of [archivedFeed(pair, []), archivedFeed(pair, votes, false),
    archivedFeed(pair, [{ ...currentVote, choice: 1 }])]) {
    assert.deepEqual(result.shown.map(r => r.paper), [archivedFull]);
  }
  assert.deepEqual(votes, [currentVote]);
});

test('opposite explicit choices on two verified sources keep the one liked for catch-up', () => {
  for (const pair of [[archivedFull, archivedShell], [archivedShell, archivedFull]]) {
    const likeShell = [{ ...priorVote, choice: 1 }, currentVote];
    const likeFull = [priorVote, { ...currentVote, choice: 1 }];
    assert.deepEqual(archivedFeed(pair, likeShell).shown.map(r => r.paper), [archivedShell]);
    assert.deepEqual(archivedFeed(pair, likeFull).shown.map(r => r.paper), [archivedFull]);
    assert.deepEqual(archivedFeed(pair, [currentVote, priorVote]).shown, []);
  }
});

test('a disliked record cannot hide an unverified source or a separate eligible work', () => {
  for (const fields of [{ title: 'Another article' }, { pmid: '98765' }, { journal: 'Other' },
    { doi: '10.9999/different' }, { abstract: 'Different source text' }]) {
    const other = { ...archivedShell, ...fields };
    const feed = archivedFeed([other, archivedFull, unrelated], [currentVote, signal]);
    assert.deepEqual(new Set(feed.shown.map(row => row.paper)), new Set([other, unrelated]));
    assert.equal(feed.candidateCount, 2);
  }
  assert.deepEqual(archivedFeed([archivedShell], [currentVote]).shown.map(r => r.paper), [archivedShell]);
  const extra = { ...archivedFull, doi: '10.9999/extra', id: 'another', pmid: '333', sourceId: '333' };
  const ambiguous = archivedFeed([archivedShell, archivedFull, extra], [currentVote]);
  assert.deepEqual(new Set(ambiguous.shown.map(r => r.paper)), new Set([archivedShell, extra]));
});

test('a shared PMC record that acquires a DOI keeps an old dislike and cannot recommend itself', () => {
  const raw = Object.freeze([Object.freeze(priorVote), Object.freeze(signal)]);
  const view = pmcVoteView(raw, [undefined, [indexedPmc]]);
  assert.deepEqual(view, [{ ...currentVote, pmcId: priorVote.id, storedId: priorVote.id }, signal]);
  assert.equal(view[1], signal);
  const pool = [indexedPmc, unrelated];
  assert.deepEqual(recommendationFeed(pool, view, new Map(), {}, 1).shown.map(row => row.paper), [unrelated, indexedPmc]);
  for (const choice of [1, -1]) {
    const [vote] = pmcVoteView([{ ...priorVote, choice }], [[indexedPmc]]);
    const peer = { ...unrelated, title: 'Coastal registry comparison' };
    const scores = fields([indexedPmc, peer], [vote]);
    assert.deepEqual(scores, fields([indexedPmc, peer], [{ ...currentVote, choice }]));
    assert.equal(new Map(scores).get(indexedPmc.id), 0);
    assert.equal(Math.sign(new Map(scores).get(peer.id)), choice);
  }
  assert.equal(raw[0].id, 'id:epmc:PMC:PMC1234567');
});

test('only a complete, exact shared PMC match can resolve a vote, and existing DOI votes stay separate', () => {
  const raw = [priorVote];
  const plain = [signal];
  assert.equal(pmcVoteView(plain, [[indexedPmc]]), plain);
  assert.deepEqual(pmcVoteView(raw, [], [indexedPmc]), raw);
  for (const edit of [
    { id: 'local:1' }, { title: oldPmc.title + '.' }, { sourceId: 'PMC1234568' }, { source: 'MED' },
    { pmcid: null }, { collection: 'PubMed' }, { version: 1 }, { isPreprint: true },
    { publicationType: 'preprint' }, { publishedDoi: indexedPmc.doi }, { doi: 'unknown' }, { pmid: '01' }
  ]) assert.deepEqual(pmcVoteView(raw, [[{ ...indexedPmc, ...edit }]]), raw, JSON.stringify(edit));
  const long = [{ ...priorVote, title: 'x'.repeat(300) }];
  assert.deepEqual(pmcVoteView(long, [[{ ...indexedPmc, title: long[0].title }]]), long);
  const both = [priorVote, { ...currentVote, choice: 1 }];
  assert.deepEqual(pmcVoteView(both, [[indexedPmc]]), both);
});

test('conflicting PMC, PMID, DOI or version evidence anywhere prevents a vote transfer', () => {
  const raw = [priorVote];
  for (const other of [
    { ...indexedPmc, doi: '10.12345/another' }, { ...oldPmc, title: 'Other edition' },
    { ...indexedPmc, sourceId: 'PMC999' }, { ...indexedPmc, isPreprint: true },
    { pmcid: indexedPmc.pmcid, pmid: '456' }, { pmid: indexedPmc.pmid, doi: '10.12345/conflict' },
    { doi: indexedPmc.doi, pmcid: 'PMC999' }, { doi: indexedPmc.doi, pmid: '123' },
    { doi: indexedPmc.doi, source: 'MED', sourceId: '456' }
  ]) {
    assert.deepEqual(pmcVoteView(raw, [[indexedPmc]], [other]), raw, JSON.stringify(other));
    assert.deepEqual(pmcVoteView(raw, [[other], [indexedPmc]]), raw, JSON.stringify(other));
  }
  assert.equal(pmcVoteView(raw, [[indexedPmc]], [oldPmc, { doi: indexedPmc.doi }])[0].id, currentVote.id);
});

test('older saved online PMC citations lack collection and PMCID fields but still share the verified choice', () => {
  const saved = onlineCitation(oldPmc);
  assert.equal(saved.id, oldPmc.id);
  assert.equal(saved.pmcid, undefined);
  for (const vote of [priorVote, currentVote]) {
    const [visible] = pmcVoteView([vote], [[indexedPmc]], [saved]);
    assert.equal(visible.id, currentVote.id);
    assert.equal(visible.pmcId, priorVote.id);
    assert.equal(visible.storedId, vote.id);
    assert.deepEqual(changeRecommendationVote([vote], visible.id, -1, saved, visible.storedId).next, []);
    assert.deepEqual(changeRecommendationVote([vote], visible.id, 1, saved, visible.storedId).next,
      [{ ...currentVote, choice: 1 }]);
    for (const change of [{ title: 'Other edition' }, { source: 'MED' }, { collection: 'PubMed' }]) {
      assert.deepEqual(pmcVoteView([vote], [[indexedPmc]], [{ ...saved, ...change }]), [vote]);
    }
    assert.deepEqual(pmcVoteView([vote], [], [saved, indexedPmc]), [vote]);
  }
});

test('a retired DOI suppresses the matching PMC vote as a similarity signal', () => {
  const peer = { ...unrelated, title: 'Regional registry of coastal populations in a city' };
  const held = { ...indexedPmc, isRetraction: true };
  const view = pmcVoteView([priorVote], [[held]]);
  assert.deepEqual(rankRecommendations([peer], view, new Map(), { knownPapers: [held] }), rankRecommendations([peer], []));
});

test('a withdrawn source-only PMC copy cannot transfer a live vote or reappear under the new DOI', () => {
  const peer = { ...unrelated, title: 'Regional registry of coastal populations in a city' };
  const held = { ...oldPmc, isRetraction: true };
  const knownPapers = [held, { ...indexedPmc }];
  const view = pmcVoteView([{ ...priorVote, choice: 1 }], [[indexedPmc]], knownPapers);
  const ranked = papers => rankRecommendations(papers, view, new Map(), { knownPapers });
  assert.deepEqual(ranked([peer]), rankRecommendations([peer], []));
  assert.deepEqual(ranked([indexedPmc]), []);
  assert.equal(exactRecommendationRetraction(indexedPmc, [held]), true);
  assert.equal(exactRecommendationRetraction(indexedPmc, [{ ...onlineCitation(oldPmc), isRetraction: true }]), true);
  assert.equal(exactRecommendationRetraction(oldPmc, [{ ...indexedPmc, isRetraction: true }]), true);
  for (const edit of [{ version: 1 }, { doi: '10.12345/not-the-same' }, { pmid: '111' }, { title: 'Other edition' }]) {
    assert.equal(exactRecommendationRetraction(indexedPmc, [{ ...held, ...edit }]), false);
  }
});

test('toggling an old PMC choice edits only that record, including at capacity', () => {
  const raw = [priorVote, ...Array.from({ length: 199 }, (_, i) => ({ ...signal, id: 'id:other' + i }))];
  const [vote] = pmcVoteView(raw, [[indexedPmc]]);
  const toggle = choice => changeRecommendationVote(raw, vote.id, choice, indexedPmc, vote.storedId);
  assert.deepEqual(toggle(-1), { removed: true, next: raw.slice(1) });
  assert.deepEqual(toggle(1), { removed: false, next: [...raw.slice(1), { ...currentVote, choice: 1 }] });
  assert.deepEqual(changeRecommendationVote(raw, priorVote.id, 0), toggle(-1));
  assert.deepEqual(restoreRecommendationVotes(toggle(1).next), { votes: toggle(1).next, skipped: 0 });
  assert.equal(raw.length, 200);
});

const oldMed = { id: 'pmid:987654321', pmid: '987654321', source: 'MED', sourceId: '987654321',
  title: 'Regional registry of study populations' };
const indexedMed = { ...oldMed, id: 'doi:10.12345/registry', doi: '10.12345/registry' };
const retractedMed = { ...indexedMed, isRetraction: true };

test('a later DOI cannot bring a known withdrawn PMID back into the feed, in either direction', () => {
  const epmc = onlineCitation({ source: 'MED', id: oldMed.pmid, title: oldMed.title });
  const pubmed = onlineCitation({ provider: 'pubmed', pmid: oldMed.pmid, title: oldMed.title });
  for (const prior of [oldMed, epmc, pubmed]) {
    assert.equal(exactRecommendationRetraction(prior, [retractedMed]), true);
    assert.equal(exactRecommendationRetraction(indexedMed, [{ ...prior, isRetraction: true }]), true);
    const rank = (paper, known) => rankRecommendations([unrelated, paper], [], new Map(), { knownPapers: [known] });
    assert.deepEqual(rank(prior, retractedMed).map(r => r.paper), [unrelated]);
    assert.deepEqual(rank(indexedMed, { ...prior, isRetraction: true }).map(r => r.paper), [unrelated]);
  }
  assert.equal(recommendationId(oldMed), 'id:pmid:987654321');
  assert.equal(recommendationId(indexedMed), 'doi:10.12345/registry');
});

test('old votes, bookmarks and picks for a withdrawn PMID provide no ranking signal', () => {
  const peer = { ...unrelated, title: 'Regional registry of study populations in a city' };
  const rank = (votes, options) => rankRecommendations([peer], votes, new Map(), options)[0];
  const baseline = rank([], {});
  for (const id of ['id:pmid:987654321', 'id:pubmed:987654321']) {
    const votes = [{ id, choice: 1, title: oldMed.title }];
    assert.ok(rank(votes, {}).score > 0);
    assert.deepEqual(rank(votes, { knownPapers: [retractedMed] }), baseline);
  }
  for (const source of ['bookmarks', 'picks']) {
    const boost = source === 'bookmarks' ? 'bookmarkDays' : 'pickDays';
    assert.ok(rank([], { [source]: [oldMed] })[boost] > 0);
    assert.deepEqual(rank([], { knownPapers: [retractedMed], [source]: [oldMed] }), baseline);
  }
});

test('no propagation by title, conflicting identifiers, version or an ambiguous PMID bridge', () => {
  const alternate = { ...indexedMed, doi: '10.12345/other', id: 'doi:10.12345/other' };
  const conflicting = { ...indexedMed, pmid: '987654322', sourceId: '987654322' };
  for (const edit of [
    { sourceId: '987654322' }, { id: 'pmid:987654322' }, { sourceId: null, pmid: null, id: 'no-id' },
    { pmid: '0987654321', sourceId: '0987654321' }, { pmid: '987654321x' },
    { doi: 'bad-doi' }, { version: 2 }, { isPreprint: true }, { publicationType: 'preprint' },
    { publishedDoi: indexedMed.doi }, { pmcid: 'invalid' }, { pmcid: 'PMC67892' }
  ]) {
    assert.equal(exactRecommendationRetraction({ ...oldMed, ...edit }, [{ ...retractedMed, pmcid: 'PMC67891' }]), false, JSON.stringify(edit));
  }
  assert.equal(exactRecommendationRetraction(oldMed, [retractedMed, alternate]), false);
  assert.equal(exactRecommendationRetraction(indexedMed, [{ ...oldMed, isRetraction: true }, conflicting]), false);
  assert.equal(exactRecommendationRetraction(alternate, [retractedMed]), false);
  assert.equal(exactRecommendationRetraction(oldMed, [retractedMed, { ...indexedMed }]), true);
  assert.equal(exactRecommendationRetraction(indexedMed, [retractedMed, alternate]), true);
});

test('malformed source records do not create a recommendation hold for another identifier', () => {
  const prior = { ...oldMed, isRetraction: true };
  for (const edit of [
    { source: 'PMC', sourceId: 'not-a-pmcid', id: 'local:notice' },
    { source: undefined, sourceId: undefined, provider: 'crossref', id: 'external-key' },
    { provider: 'crossref' }, { sourceId: '' }, { id: 'epmc:MED:123456' },
    { id: 'doi:10.1234/mismatch' }, { source: 'PPR' }
  ]) assert.equal(exactRecommendationRetraction(indexedMed, [{ ...prior, ...edit }]), false, JSON.stringify(edit));
  assert.equal(exactRecommendationRetraction(oldMed, [{ ...retractedMed, id: 'doi:10.1234/other' }]), false);
  const other = { pmid: '987654322', sourceId: '987654322' };
  const both = [prior, { ...prior, ...other, id: 'pmid:987654322' }, indexedMed, { ...indexedMed, ...other }];
  for (const order of [both, both.slice().reverse()]) {
    assert.equal(exactRecommendationRetraction(indexedMed, order), false);
    assert.equal(exactRecommendationRetraction({ ...indexedMed, ...other }, order), false);
  }
});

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
