import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { collectDiscoveries, discoveryRequests, discoveryTopics } from '../backend/discovery.mjs';
import { discoveryCitation, discoveryKeys, discoveryView } from '../dist/discovery.js';
import { restoreOnlineCitations } from '../dist/online-search.js';

const at = new Date('2026-12-18T17:00:00Z');
const title = 'A quantitative analysis of synthetic biology publications';
const article = { id:'https://openalex.org/W4040', doi:'https://doi.org/10.1111/TEST', title,
  publication_date:'2026-12-15', type:'article', is_retracted:false, ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/34444'} };
const preprint = { server:'bioRxiv', doi:'10.64898/2026.12.11.123456', version:'1', date:'2026-12-11',
  title:'A bibliographic survey of microbial production', abstract:'Metabolic engineering publications.', type:'new results' };
const atom = '<feed><entry><id>https://arxiv.org/abs/2612.12345v1</id><title>Machine learning in biology</title><published>2026-12-10T00:00:00Z</published></entry></feed>';
const wait = async () => {};
const api = async url => {
  if (url.includes('openalex.org')) return Response.json({ results:[article, {...article,id:'https://openalex.org/W42',publication_date:'2027-01-01'}] });
  if (url.includes('biorxiv.org')) return Response.json({messages:[{status:'ok'}],collection:[preprint, {...preprint,version:'3'}]});
  return new Response(atom);
};
async function run(options = {}) { return collectDiscoveries({ at, known:[], fetchImpl:api, wait, ...options }); }

test('fixed queries use Beijing days, no visitor terms or credentials, and one arXiv connection', () => {
  const plan = discoveryRequests(at);
  assert.equal(plan.arxiv.length, 1);
  assert.equal(plan.openalex.length, 4);
  assert.equal(plan.biorxiv.length, 3);
  for (const u of Object.values(plan).flat()) {
    assert.match(u, /^https:\/\/(?:api\.openalex|api\.biorxiv|export\.arxiv)\.org\//);
    assert.doesNotMatch(u, /api_key|mailto|token/i);
  }
  assert.match(new URL(plan.openalex[0]).searchParams.get('filter'),/2026-11-20,to_publication_date:2026-12-19/);
  assert.deepEqual(discoveryTopics('machine learning for finance'),[]);
  assert.deepEqual(discoveryTopics('microbial cell factory', 'machine learning'),['microbial','bioai']);
});
test('multiple pages, versions and overlapping topics do not create duplicate citations', async () => {
  const data = await run();
  assert.equal(data.items.length, 3);
  assert.equal(data.items.find(r => r.provider === 'biorxiv').version, 3);
  assert.equal(data.items.some(r => r.abstract || r.authors || r.url), false);
  const view = discoveryView(data);
  assert.deepEqual(view.items[1].topics, ['metabolic', 'microbial']);
  assert.equal(view.items[1].url, 'https://www.biorxiv.org/content/' + preprint.doi + 'v3');
  assert.equal(view.items[1].recordUrl, 'https://api.biorxiv.org/details/biorxiv/' + preprint.doi + '/na/json');
  assert.equal(view.items[2].doi, null);
  assert.equal(view.items[2].url, 'https://arxiv.org/abs/2612.12345v1');
  assert.equal(restoreOnlineCitations(view.items).items.length,3);
  const known = [{pmid:'34444'}, {title:preprint.title.toUpperCase()+'.'}, {doi:'10.48550/arXiv.2612.12345'}];
  assert.equal((await run({known})).items.length, 0);
  assert.equal(discoveryView(data, known).items.length,0);
  assert.ok(discoveryKeys({publishedDoi:'10.1111/TEST'}).includes('doi:10.1111/test'));
});
test('id, date and provider are checked again on display and bookmark restoration', async () => {
  const data = await run();
  const [open,bio,arxiv] = data.items;
  for (const row of [{...open,sourceId:'W1/../'}, {...open,doi:'10.1111/a?b'}, {...bio,version:0},
    {...bio,sourceId:'10.64898/other'}, {...arxiv,sourceId:'../../'}, {...arxiv,doi:'10.1111/x'},
    {...arxiv,provider:'__proto__'}, {...open,publishedAt:'2026-11-31'}]) {
    assert.equal(discoveryCitation(row),null);
  }
  assert.equal(discoveryCitation({...arxiv,url:'https://example.org'}).url, 'https://arxiv.org/abs/2612.12345v1');
  assert.equal(discoveryView({...data,items:[{...bio,topics:['unknown']}]}),null);
  assert.equal(discoveryView({...data,version:2}),null);
});
test('rate limits stop that provider, one transient retry, previous rows identified only within the window', async () => {
  const previous=await run();
  let open=0,bio=0;
  const fetchImpl=async url=>{
    if (url.includes('openalex')) {open++;return new Response('',{status:429});}
    if (url.includes('biorxiv') && !bio++) throw new Error('offline');
    return api(url);
  };
  const updated = await run({ at:new Date('2026-12-20T00:00Z'), previous, fetchImpl });
  const source=updated.sources.find(s=>s.provider==='openalex');
  assert.equal(open,1);assert.equal(bio,4);assert.equal(source.limited,true);
  assert.equal(source.previous,'2026-12-19');assert.equal(discoveryView(updated).items.length,3);
  const expired=await run({at:new Date('2027-02-20T12:00Z'),previous,fetchImpl});
  assert.equal(discoveryView(expired).items.length,0);
});
test('the published citation rows contain only approved fields and every separate abstract is bound to one version', async () => {
  const data=JSON.parse(await readFile(new URL('../dist/discovery.json',import.meta.url)));
  const view=discoveryView(data);
  assert.equal(view.items.length,data.items.length);
  assert.equal(view.items.filter(x=>x.abstract).length,Object.keys(data.abstracts || {}).length);
  for(const row of data.items) {
    assert.deepEqual(Object.keys(row).filter(k=>!['provider','sourceId','title','publishedAt','doi','pmid','version','publishedDoi','topics','previous'].includes(k)),[]);
    assert.ok(discoveryCitation(row).url.startsWith('https://'));
  }
});
