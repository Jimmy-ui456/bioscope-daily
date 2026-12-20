import assert from 'node:assert/strict';
import test from 'node:test';
import { readingShortlist } from '../dist/shortlist.js';
import { readMarkFor, indexReadMarks, filterByReadProgress, matchingReadMarks, restoreReadMarks } from '../dist/read-progress.js';

const day = '2026-12-19';
function paper(n, extra = {}) {
  return { id:`paper-${n}`, title:`Distinctive biology topic ${n}`, abstract:`Abstract for distinctive biology topic ${n}.`,
    publishedAt:day, topics:['alpha'], provider:`source-${n}`, ...extra };
}
const run = (papers, options = {}) => readingShortlist({ papers, topics:['alpha','beta'], day, ...options });

test('a saved read mark removes an exact supplemental abstract and permits revised versions', () => {
  for (const provider of ['arxiv', 'biorxiv']) {
    const original = paper(1, { provider, version: 2, id: provider + ':record', doi: provider === 'biorxiv' ? '10.1101/example' : null });
    const newer = { ...original, version: 3 };
    const edited = { ...original, abstract: original.abstract + ' Revised.' };
    const saved = JSON.stringify(readMarkFor(original));
    assert.ok(!saved.includes(original.abstract));
    const restored = restoreReadMarks([JSON.parse(saved)]);
    assert.equal(restored.skipped, 0);
    const index = indexReadMarks(restored.marks);
    const isRead = p => matchingReadMarks(index, readMarkFor(p)).size > 0;
    assert.deepEqual(run([], { extras: [original], isRead }), []);
    for (const revised of [newer, edited]) assert.equal(run([], { extras: [revised], isRead })[0].paper, revised);
    assert.deepEqual(filterByReadProgress([original,newer,edited], 'read', index), [original]);
    assert.deepEqual(filterByReadProgress([original,newer,edited], 'unread', index), [newer, edited]);
  }
});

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

test('checkpoint selection admits late and restored abstracts without broadening the two-week list', () => {
  const papers = [paper(1,{publishedAt:'2026-09-10'}),paper(2),paper(3,{publishedAt:'2025-07-01'})];
  const options = { extras:[paper(4)], changes:{ added:new Set(['paper-1','paper-4']), restored:new Set(['paper-3']) } };
  assert.deepEqual(run(papers).map(r=>r.paper.id),['paper-2']);
  const rows = run(papers,options);
  assert.deepEqual(Object.fromEntries(rows.map(r=>[r.paper.id,r.change])),{'paper-1':'added','paper-3':'restored'});
  assert.deepEqual(run(papers,{changes:{added:new Set(),restored:new Set()}}),[]);
});

test('even a changed item must pass date, direction, abstract, negative-feedback and version checks', () => {
  const papers = [paper(1,{publishedAt:'2026-12-20'}),paper(2,{publishedAt:null}),paper(3,{abstract:' '}),
    paper(4,{topics:['outside']}),paper(5,{isRetraction:true}),paper(6),paper(7),paper(8)];
  const changes = {added:new Set(papers.map(p=>p.id)),restored:new Set()};
  const rows = run(papers,{changes,isRead:p=>p.id==='paper-6',votes:[{id:'id:paper-7',choice:-1}]});
  assert.deepEqual(rows.map(r=>r.paper.id),['paper-8']);
});

test('busy change lists keep late papers, backfills and local interests without duplicate slots', () => {
  const papers = Array.from({length:30},(_,i)=>paper(i));
  papers[28].publishedAt='2026-07-02';
  papers[29].publishedAt='2026-12-18';
  const changes={added:new Set(papers.slice(0,29).map(p=>p.id)),restored:new Set(['paper-29'])};
  const rows=run(papers,{changes,matches:new Map([['paper-27',['local']]])});
  assert.equal(rows[0].paper.id,'paper-27');
  assert.equal(new Set(rows.map(r=>r.paper.id)).size,12);
  assert.ok(rows.some(r=>r.paper.id==='paper-28'));
  assert.ok(rows.some(r=>r.change==='restored'));
});
