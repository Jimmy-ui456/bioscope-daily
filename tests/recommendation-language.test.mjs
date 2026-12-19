import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendationPage } from '../dist/recommendations.js';
import { readingAvailability, sourceFingerprint } from '../dist/enrichment.js';

const ranked = Array.from({ length: 36 }, (_, i) => ({
  paper: { id: String(i), title: 'Title ' + i, abstract: 'Text ' + i },
  topicNames: i % 3 === 0 ? ['Test'] : [],
}));
const options = { progress: 'unread', isRead: p => +p.id < 4, isBilingual: p => +p.id % 2 === 0 };

test('reading with existing translations preserves ordering and leaves the default list untouched', () => {
  const snapshot = structuredClone(ranked);
  const all = recommendationPage(ranked, 1, false, options);
  assert.equal(all.bilingualCount, 18);
  assert.deepEqual(all.shown, ranked.slice(4, 12));
  const filter = { ...options, bilingualOnly: true };
  const first = recommendationPage(ranked, 1, false, filter);
  const rest = recommendationPage(ranked, 2, false, filter);
  assert.equal(first.remaining, 8);
  assert.equal(rest.remaining, 0);
  assert.deepEqual(rest.shown, ranked.filter(r => +r.paper.id >= 4 && +r.paper.id % 2 === 0));
  assert.deepEqual(first.shown, rest.shown.slice(0, 8));
  assert.deepEqual(ranked, snapshot);
});

test('language applies within local topics before read counts and handles empty scopes', () => {
  const filter = { ...options, bilingualOnly: true, progress: 'read' };
  const scoped = recommendationPage(ranked, 1, true, filter);
  assert.equal(scoped.topicCount, 12);
  assert.equal(scoped.bilingualCount, 6);
  assert.deepEqual(scoped.counts, { all: 6, read: 1, unread: 5 });
  assert.deepEqual(scoped.shown, [ranked[0]]);
  const empty = recommendationPage(ranked, 1, true, { ...filter, isBilingual: () => false });
  assert.equal(empty.bilingualCount, 0);
  assert.equal(empty.counts.all, 0);
  assert.deepEqual(empty.shown, []);
  assert.equal(empty.topicCount, 12);
});

test('a changed abstract, missing abstract or blank translation does not pass the language filter', () => {
  const rows = structuredClone(ranked.slice(0,4));
  const catalog = {};
  rows[2].paper.abstract = '';
  for (const { paper } of rows) catalog[paper.id] = {
    sourceFingerprint: sourceFingerprint(paper), sourceTitle: paper.title, sourceAbstract: paper.abstract,
    titleZh: '中文题目', abstractZh: paper.id === '3' ? '  ' : '中文摘要',
  };
  rows[1].paper.abstract += ' revised';
  const result = recommendationPage(rows, 1, false, { ...options, progress: 'all', bilingualOnly: true,
    isBilingual: p => readingAvailability(p, catalog).bilingual });
  assert.equal(result.bilingualCount, 1);
  assert.deepEqual(result.shown, [rows[0]]);
});
