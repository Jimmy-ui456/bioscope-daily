import test from 'node:test';
import assert from 'node:assert/strict';
import { collectDiscoveries } from '../backend/discovery.mjs';
import { discoveryView } from '../dist/discovery.js';

const work = (id, patch={}) => ({
  id:'https://openalex.org/W'+id, doi:'https://doi.org/10.1000/'+id, type:'article',
  is_retracted:false, title:'An index of synthetic biology publications '+id,
  publication_date:'2026-12-16', ...patch
});
async function trial(day, pages, previous, known=[]) {
  let index=0;
  return collectDiscoveries({
    at:new Date('2026-12-'+day+'T01:00:00Z'), previous, known, wait:async()=>{},
    fetchImpl:async url => {
      if (!url.includes('openalex.org')) return new Response('',{status:429});
      const page=pages[index++];
      if (page==='malformed') return new Response('{');
      if (!page) return new Response('',{status:429});
      return Response.json({results:page});
    },
  });
}
test('an incomplete source keeps missing rows with their original verification day', async () => {
  const original = await trial(17, [[work(1),work(2)],[],[],[]]);
  const partial = await trial(18, [[work(1),work(3)],'malformed',[],[]],original);
  const rows=discoveryView(partial).items;
  assert.equal(rows.length,3);
  assert.deepEqual(rows.filter(x=>x.previous).map(x=>[x.sourceId,x.previous]),[['W2','2026-12-17']]);
  const later = await trial(19, [[work(3)]],partial);
  assert.deepEqual(discoveryView(later).items.map(x=>[x.sourceId,x.previous]),[
    ['W1','2026-12-18'],['W2','2026-12-17'],['W3',undefined],
  ]);
  const down = await trial(20, [],later);
  assert.deepEqual(discoveryView(down).items.map(x=>x.previous),['2026-12-18','2026-12-17','2026-12-19']);
  const ready = await trial(21, [[work(3)],[],[],[]],down);
  assert.deepEqual(discoveryView(ready).items.map(x=>x.sourceId),['W3']);
  const empty = await trial(22,[[],[],[],[]],ready);
  assert.equal(empty.items.length,0);
});
test('never restore withdrawn, superseded, out of scope or already known citations', async () => {
  const old = await trial(17, [[1,2,3,4,5].map(n=>work(n)),[],[],[]]);
  const updated = await trial(18, [[work(1,{is_retracted:true}),work(2,{title:'Unrelated correction'}),
    work(3,{is_retracted:null}),work(5)], [work(1)]],old,[{doi:'10.1000/4'}]);
  assert.deepEqual(discoveryView(updated).items.map(x=>x.sourceId),['W5']);
  assert.ok(!updated.sources.find(x=>x.provider==='openalex').retained);
});
test('invalid fallback labels and overstated counts are rejected even before filtering duplicates',async()=>{
  const original=await trial(17,[[work(1),work(2)],[],[],[]]);
  const data=await trial(18,[[work(2)]],original);
  assert.equal(discoveryView(data,[{doi:'10.1000/1'}]).items.length,1);
  const changed=structuredClone(data);
  changed.items[0].previous='2026-12-20';
  assert.equal(discoveryView(changed),null);
  data.sources.find(s=>s.provider==='openalex').retained++;
  assert.equal(discoveryView(data),null);
});
