import test from 'node:test';
import assert from 'node:assert/strict';
import { canCompare, toggleComparison, refreshComparison } from '../dist/compare-selection.js';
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
