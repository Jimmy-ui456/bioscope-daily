import test from 'node:test';
import assert from 'node:assert/strict';
import { collectDiscoveries } from '../backend/discovery.mjs';
import { discoveryView, discoveryCitation, discoveryAbstract } from '../dist/discovery.js';
import { onlineCitation } from '../dist/online-search.js';
import { readingSearchResults } from '../dist/reader.js';

const bio = { type: 'new results', server: 'bioRxiv', title: 'Metadata note', doi: '10.64898/2026.12.12.987654',
  version: '2', date: '2026-12-12', abstract: 'An index of synthetic biology publications.', authors: 'A. Author', license: 'cc_by' };
const atom = '<feed><entry><id>https://arxiv.org/abs/2612.10000v2</id><title>Bibliography</title><author><name>B. Reader</name></author>'
  + '<summary>Machine learning in biology. A &lt; B &amp; C &gt; D.</summary><published>2026-12-13T09:05:00Z</published></entry></feed>';
const at = new Date('2026-12-19T01:00:00Z');
const collect = (record = bio, previous, offline = false) => collectDiscoveries({
  at, previous, known: [], wait: async () => {}, fetchImpl: async url => {
    if (offline) return new Response('',{status:429});
    if (url.includes('biorxiv')) return Response.json({ messages:[{status:'ok'}],collection:[record] });
    if (url.includes('openalex')) return Response.json({results:[]});
    return new Response(atom);
  },
});

test('public preprint abstracts retain source, authors, comparison operators and article versions', async () => {
  const data=await collect();
  const {items}=discoveryView(data);
  assert.equal(items.length,2);
  assert.equal(items[0].abstract,'Machine learning in biology. A < B & C > D.');
  assert.equal(items[0].rights,'arxiv_metadata');
  assert.equal(items[1].abstract,bio.abstract);
  assert.equal(items[1].attribution,bio.authors);
  assert.equal(items[1].rights,'cc_by');
  assert.equal(onlineCitation(items[1]).abstract,undefined);
  assert.equal(onlineCitation(items[1]).attribution,undefined);
  assert.equal(readingSearchResults(items,'TIAB:"index"').papers[0].version,2);
  const fallback=discoveryView(await collect(bio, data, true));
  assert.equal(fallback.items[1].abstract,bio.abstract);
});

test('unverified author or license leaves the citation readable without a copied abstract', async () => {
  for (const patch of [{license:'cc_no'}, {license:'cc_by_nc'}, {license:null}, {authors:''}, {abstract:'<em>synthetic biology</em>'}]) {
    const data=await collect({...bio,...patch});
    assert.equal(discoveryView(data).items[1].abstract,undefined);
    assert.equal(Object.keys(data.abstracts).length,1);
  }
});
test('unrelated, stale or malformed abstracts cannot appear, and do not suppress the citation',async()=>{
  const data=await collect();
  const item=discoveryCitation(data.items[1]),e=data.abstracts[item.id];
  for(const patch of [{sourceId:'10.1234/wrong'}, {provider:'arxiv'}, {version:1}, {title:'Correction'}, {publishedAt:'2026-12-14'},
    {rights:'unknown'}, {attribution:false}, {abstract:' '}, {abstract:'\0bad'}]) {
    assert.equal(discoveryAbstract(item,{...e,...patch}),null);
  }
  data.abstracts[item.id].version++;
  assert.equal(discoveryView(data).items[1].abstract,undefined);
  assert.equal(discoveryView(data).items[1].doi,bio.doi);
});
