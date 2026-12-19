import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRecommendations, recommendationPage } from '../dist/recommendations.js';
import { readMarkFor, indexReadMarks, matchingReadMarks } from '../dist/read-progress.js';

const papers = Array.from({ length: 24 }, (_, i) => ({
  id: 'doi:10.1234/paper-' + i, doi: '10.1234/paper-' + i, pmid: String(2000 + i),
  title: 'Title ' + i, abstract: 'Abstract ' + i, publishedAt: '2026-12-01',
}));
const ranked = rankRecommendations(papers, []);
function view(rows, marks, progress = 'unread', page = 1, topicsOnly = false) {
  const idx = indexReadMarks(marks);
  return recommendationPage(rows, page, topicsOnly, {
    progress, isRead: paper => matchingReadMarks(idx, readMarkFor(paper)).size > 0,
  });
}

test('recommendations refill the first screen with unread papers, keeping stable pages and access to every row', () => {
  const marks = papers.slice(0, 8).map(readMarkFor);
  const first = view(ranked, marks), next = view(ranked, marks, 'unread', 2);
  assert.deepEqual(first.counts, { all: 24, read: 8, unread: 16 });
  assert.equal(first.remaining, 8);
  assert.deepEqual(first.shown, ranked.slice(8, 16));
  assert.deepEqual(next.shown, ranked.slice(8));
  assert.equal(next.remaining, 0);
  assert.deepEqual(view(ranked, marks, 'all').shown, ranked.slice(0, 8));
  assert.deepEqual(view(ranked, marks, 'read').shown, ranked.slice(0, 8));
  assert.deepEqual(view(ranked, marks.slice(1)).shown[0], ranked[0]);
});

test('reader progress is calculated within the chosen topic scope without changing ranking or counts for other topics', () => {
  const topics = new Map(papers.filter((_, i) => i % 2 === 0).map(p => [p.id, ['Example']]));
  const rows = rankRecommendations(papers, [], topics);
  const before = structuredClone(rows);
  const marks = [papers[0], papers[1], papers[2]].map(readMarkFor);
  const result = view(rows, marks, 'unread', 1, true);
  assert.deepEqual(result.counts, { all: 12, read: 2, unread: 10 });
  assert.equal(result.topicCount, 12);
  assert.equal(result.remaining, 2);
  assert.deepEqual(result.shown, rows.filter(r => topics.has(r.paper.id) && ![papers[0], papers[2]].includes(r.paper)).slice(0, 8));
  assert.deepEqual(view(rows, marks).counts, { all: 24, read: 3, unread: 21 });
  assert.deepEqual(rows, before);
});

test('only the marked source version counts as read and the all-read state is reversible', () => {
  const all = papers.map(readMarkFor);
  assert.equal(view(ranked, all).shown.length, 0);
  assert.equal(view(ranked, all).remaining, 0);
  assert.equal(view(ranked, all, 'read', 3).shown.length, 24);
  for (const patch of [{ title: 'Revised' }, { abstract: 'Updated' }, { version: 2 }]) {
    const latest = rankRecommendations([{ ...papers[0], ...patch }, ...papers.slice(1)], []);
    assert.deepEqual(view(latest, all).shown.map(r => r.paper.id), [papers[0].id]);
  }
});

test('withdrawn papers do not re-enter recommendations via the read or all filters', () => {
  const rows = rankRecommendations(papers, [], new Map(), { knownPapers: [{ ...papers[0], isRetraction: true }] });
  const marks = papers.map(readMarkFor);
  for (const scope of ['all','read','unread']) {
    const filtered = view(rows, marks, scope, 4);
    assert.equal(filtered.counts.all, 23);
    assert.equal(filtered.shown.some(row => row.paper.id === papers[0].id), false);
  }
});
