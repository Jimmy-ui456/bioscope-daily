import test from 'node:test';
import assert from 'node:assert/strict';
import { canCompare, comparisonBookmark, comparisonById, toggleComparison, refreshComparison } from '../dist/compare-selection.js';
const p=(id, extra={})=>({id,title:`Paper ${id} synthetic biology`,abstract:`Abstract ${id}`,url:`https://doi.org/10.1234/${id}`,doi:`10.1234/${id}`,...extra});
test('qualification and safe URL allowlist',()=>{assert.equal(canCompare(p('a')),true); for(const url of ['http://doi.org/x','https://evil.org/x','https://doi.org.evil/x','javascript:alert(1)']) assert.equal(canCompare(p('x',{url})),false); assert.equal(canCompare(p('x',{abstract:''})),false); assert.equal(canCompare(p('x',{isRetraction:true})),false);});
test('toggle states, limit, and overlap',()=>{let picks=[]; for(const id of ['a','b','c']) {const r=toggleComparison(picks,p(id)); assert.equal(r.status,'added'); picks=r.picks;} assert.equal(toggleComparison(picks,p('d')).status,'full'); assert.equal(toggleComparison(picks,p('a')).status,'removed'); assert.equal(toggleComparison([p('a')],p('x',{doi:'10.1234/a'})).status,'duplicate'); assert.equal(toggleComparison([],{}).status,'invalid');});
test('only the exact source version can remain selected', () => {
  const a = p('a'), b = p('b',{version:1}), c = p('c');
  for (const edit of [{id:'copy'}, {version:2}, {abstract:'changed'}, {title:'changed'}, {isRetraction:true},
    {url:'https://doi.org/new'}, {doi:'10.9999/changed'}, {pmid:'1'}]) {
    assert.deepEqual(refreshComparison([b],[{...b,...edit}]),[]);
  }
  assert.deepEqual(refreshComparison([a,b,c],[{...c},{...a}]),[a,c]);
  assert.equal(canCompare(p('x',{url:'https://doi.org:8443/x'})),false);
});

test('short titles sharing a PMC identifier or a single archive record count as one paper', () => {
  for (const extra of [{ pmcid: 'PMC3124' }, { source: 'PPR', sourceId: 'PPR3124' }]) {
    const a = p('a', { title: 'Brief report', ...extra });
    const b = p('b', { title: 'Another title', ...extra });
    assert.equal(toggleComparison([a], b).status, 'duplicate');
  }
});
test('an ambiguous selection never silently switches between a preview and a local record', () => {
  const a = p('same-id'), b = { ...a, catalogPreview: true, abstract: 'Online abstract' };
  assert.equal(comparisonById([a, b], a.id), undefined);
  assert.deepEqual(refreshComparison([b], [a, b]), []);
  assert.equal(comparisonById([a, { ...a }], a.id), a);
  assert.equal(comparisonById([b], b.id), b);
});

test('comparison saves use public records, distinguish earlier bookmarks and refuse conflicting versions', () => {
  const preview = { ...p('epmc-preview:9'), catalogPreview: true, title: 'A verified article',
    source: 'MED', sourceId: '12345', pmid: '12345', doi: '10.1000/checked' };
  const citation = { id: 'doi:10.1000/checked', title: preview.title, doi: preview.doi, source: 'MED', sourceId: '12345' };
  const shelf = { bookmarks: [], online: [] };
  const action = (extra = {}) => comparisonBookmark(preview, { ...shelf, citation, ...extra });
  assert.equal(action().status, 'available');
  assert.equal(action({citation:null}).status, 'unavailable');
  assert.equal(action({bookmarks:['pmid:12345']}).status, 'saved');
  const earlier = { ...citation, id: 'local-older', pmid: '12345' };
  assert.equal(action({local:[earlier]}).status, 'saved');
  assert.equal(action({local:[{ ...earlier, title:'Different title' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, id: 'other', source: undefined, pmid: '12345' }]}).status, 'saved');
  assert.equal(action({online:[{ ...citation, title:'Contradictory record' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, sourceId:'999' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, sourceId:'999', id:'other', doi:'10.1000/other' }]}).status, 'available');
  assert.equal(comparisonBookmark(p('other'), { ...shelf, bound: new Set(['other']) }).status, 'saved');
  assert.equal(comparisonBookmark(p('other'), shelf).status, 'available');
});
