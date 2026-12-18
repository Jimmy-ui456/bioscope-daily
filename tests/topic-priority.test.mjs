import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRecommendations, recommendationPage } from '../dist/recommendations.js';

const papers = Array.from({ length: 14 }, (_, i) => ({
  id: `p${i}`, title: `Archive${i}`, publishedAt: i < 8 ? '2026-12-19' : '2026-12-09'
}));
const topicMatches = new Map(papers.slice(8).map(p => [p.id, ['Local topic']]));
const ids = rows => rows.map(row => row.paper.id);
const promoted = rows => ids(rows.filter(row => row.topicPriority));

test('本机主题把近期未读命中提入前八且保留原排序与输入', () => {
  const original = structuredClone(papers);
  const rows = rankRecommendations(papers, [], topicMatches);
  assert.deepEqual(ids(rows), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p8', 'p9', 'p6', 'p7', 'p10', 'p11', 'p12', 'p13']);
  assert.deepEqual(promoted(rows), ['p8', 'p9']);
  assert.deepEqual(papers, original);
});

test('已读、点踩、净负分和撤稿匹配不获得额外提位', () => {
  const votes = [{ id: 'id:p8', title: 'Archive8 Archive10', choice: -1 }];
  const withdrawn = papers.map(p => p.id === 'p11' ? { ...p, isRetraction: true } : p);
  const rows = rankRecommendations(withdrawn, votes, topicMatches, { isRead: paper => paper.id === 'p9' });
  assert.equal(rows.find(row => row.paper.id === 'p10').score, -1);
  assert.deepEqual(promoted(rows), ['p12', 'p13']);
  assert.ok(!rows.some(row => row.paper.id === 'p11'));
  assert.deepEqual(promoted(rankRecommendations(withdrawn, [], topicMatches)), ['p8', 'p9']);
});

test('没有本机主题或候选不足八篇时不触发提位', () => {
  const plain = rankRecommendations(papers, [], new Map());
  assert.deepEqual(ids(plain), papers.map(p => p.id));
  assert.ok(plain.every(row => !row.topicPriority));
  const short = rankRecommendations(papers.slice(-7), [], topicMatches);
  assert.deepEqual(ids(short), papers.slice(-7).map(p => p.id));
  assert.ok(short.every(row => !row.topicPriority));
});

test('旧记录和无日期记录不额外提前，30 天的边界按最新候选日期计算', () => {
  const dated = papers.map((p, i) => i < 8 ? p : { ...p, publishedAt: i === 8 ? '2026-11-19' : i === 9 ? '2026-11-18' : null });
  assert.deepEqual(promoted(rankRecommendations(dated, [], topicMatches)), ['p8']);
});

test('已有匹配占用优先名额，另一个位置优先覆盖不同主题', () => {
  const topics = new Map([...topicMatches, ['p12', ['Second']]]);
  assert.deepEqual(promoted(rankRecommendations(papers, [], topics)), ['p8', 'p12']);
  topics.set('p0', ['Local topic']);
  assert.deepEqual(promoted(rankRecommendations(papers, [], topics)), ['p12']);
  topics.set('p1', ['Second']);
  assert.deepEqual(promoted(rankRecommendations(papers, [], topics)), []);
});

test('只看本机主题沿用推荐顺序，按论文计数，多主题不重复，撤稿不回流', () => {
  const many = papers.map((paper, i) => i === 12 ? { ...paper, isRetraction: true } : paper);
  const matches = new Map(many.slice(2).map(p => [p.id, ['甲', '乙']]));
  const all = rankRecommendations(many, [], matches);
  const expected = all.filter(row => matches.has(row.paper.id));
  const first = recommendationPage(all, 1, true);
  assert.equal(first.topicCount, 11);
  assert.equal(first.remaining, 3);
  assert.deepEqual(first.shown, expected.slice(0, 8));
  const second = recommendationPage(all, 2, true);
  assert.equal(second.remaining, 0);
  assert.deepEqual(second.shown, expected);
  assert.equal(new Set(ids(second.shown)).size, 11);
  assert.deepEqual(recommendationPage(all, 1, false).shown, all.slice(0, 8));
  assert.deepEqual(recommendationPage(rankRecommendations(many, []), 1, true), { shown: [], topicCount: 0, remaining: 0 });
});
