import assert from 'node:assert/strict';
import test from 'node:test';
import { readingShortlist } from '../dist/shortlist.js';

const day = '2026-12-19';
function paper(n, extra = {}) {
  return { id:`paper-${n}`, title:`Distinctive biology topic ${n}`, abstract:`Abstract for distinctive biology topic ${n}.`,
    publishedAt:day, topics:['alpha'], provider:`source-${n}`, ...extra };
}
const run = (papers, options = {}) => readingShortlist({ papers, topics:['alpha','beta'], day, ...options });

test('balances directions and never exceeds twelve', () => {
  const papers = Array.from({length:18}, (_,i) => paper(i, { topics:[i % 2 ? 'beta':'alpha'] }));
  const picked = run(papers);
  assert.equal(picked.length,12);
  assert.ok(picked.filter(x => x.focus === 'alpha').length >= 5);
  assert.ok(picked.filter(x => x.focus === 'beta').length >= 5);
});

test('prefers source diversity and removes duplicate DOI across sources', () => {
  const papers = [paper(1,{doi:'10.1000/same'}), paper(2,{doi:'https://doi.org/10.1000/same',provider:'other'}),
    ...Array.from({length:5},(_,i)=>paper(i+3,{provider:i ? 'bulk':'fresh'}))];
  const picked = run(papers);
  assert.equal(picked.filter(x => /same/.test(x.paper.doi || '')).length,1);
  assert.equal(picked[0].paper.provider,'source-1');
  assert.ok(picked.some(x => x.paper.provider === 'fresh'));
});

test('filters missing abstracts, future and older than fourteen days', () => {
  const picked = run([paper(1,{abstract:''}), paper(2,{publishedAt:'2026-12-20'}),
    paper(3,{publishedAt:'2026-12-05'}), paper(4,{publishedAt:'2026-12-06'})]);
  assert.deepEqual(picked.map(x=>x.paper.id),['paper-4']);
});

test('excludes disliked, read and retracted papers', () => {
  const papers = [paper(1),paper(2),paper(3),paper(4,{isRetraction:true})];
  const picked = run(papers,{votes:[{id:'id:paper-1',choice:-1}],isRead:p=>p.id==='paper-2'});
  assert.deepEqual(picked.map(x=>x.paper.id),['paper-3']);
});

test('reserves early places for local topic matches', () => {
  const papers = [paper(1),paper(2),paper(3,{title:'A locally relevant title'})];
  const picked = run(papers,{matches:new Map([['paper-3',['local']]])});
  assert.equal(picked[0].paper.id,'paper-3');
});

test('returns only available candidates and does not mutate inputs', () => {
  const papers = [paper(1),paper(2,{topics:['beta']})];
  const snapshot = structuredClone(papers);
  const picked = run(papers);
  assert.equal(picked.length,2);
  assert.deepEqual(papers,snapshot);
});
