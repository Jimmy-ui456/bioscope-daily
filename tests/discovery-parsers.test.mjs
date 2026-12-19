import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOpenAlex, parseBioRxiv, parseArxiv } from '../backend/discovery-parsers.mjs';

test('OpenAlex selects valid articles and maps identifiers', () => {
  const out = parseOpenAlex({results:[{id:'https://openalex.org/W123',type:'article',is_retracted:false,doi:'https://doi.org/10.1234/ABC',publication_date:'2026-01-02',title:'<i>Study</i>',ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/12345/'}},{id:'https://openalex.org/W2',type:'book',is_retracted:false,doi:'10.1234/x',publication_date:'2026-01-02',title:'No'}]});
  assert.deepEqual(out,[{provider:'openalex',sourceId:'W123',title:'Study',publishedAt:'2026-01-02',abstract:'',doi:'10.1234/abc',pmid:'12345',version:null,publishedDoi:null}]);
});
test('OpenAlex rejects unknown, malformed and retracted candidates',()=>{
  assert.throws(()=>parseOpenAlex({}),/Malformed/);
  assert.equal(parseOpenAlex({results:[{id:'https://openalex.org/W1',type:'article',doi:'10.1234/x',publication_date:'2020-01-01',title:'x'},{id:'https://openalex.org/W2',type:'article',is_retracted:true,doi:'10.1234/y',publication_date:'2020-01-01',title:'y'}]}).length,0);
});
test('bioRxiv parses versioned DOI and published DOI',()=>{
  const [p]=parseBioRxiv({messages:[{status:'ok'}],collection:[{type:'new results',server:'bioRxiv',doi:'10.1101/2026.01.01.123456',date:'2026-01-02',version:'2',title:'A &amp; B',abstract:'<p>Text</p>',published:'10.5555/PUB'}]});
  assert.deepEqual(p,{provider:'biorxiv',sourceId:'10.1101/2026.01.01.123456',title:'A & B',publishedAt:'2026-01-02',abstract:'Text',doi:'10.1101/2026.01.01.123456',pmid:null,version:2,publishedDoi:'10.5555/pub'});
  assert.throws(()=>parseBioRxiv({}),/Malformed/);
  const row = { doi:'10.64898/2026.12.12.123456', type:'new results', server:'bioRxiv', version:1, published:'NA', date:'2026-12-12', title:'Example' };
  const candidates = parseBioRxiv({messages:[{status:'ok'}],collection:[row,{...row,server:'medRxiv'},{...row,type:'withdrawn'},{...row,title:'Withdrawn by author'}]});
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].doi,row.doi);
  assert.equal(candidates[0].publishedDoi,null);
});
test('arXiv parses Atom entry and associated DOI',()=>{
  const xml='<feed xmlns:arxiv="http://arxiv.org/schemas/atom"><entry><id>http://arxiv.org/abs/2612.12345v3</id><published>2026-12-01T00:00:00Z</published><title>Title &amp; more</title><summary>Body</summary><arxiv:doi>10.1234/Journal</arxiv:doi></entry></feed>';
  assert.deepEqual(parseArxiv(xml),[{provider:'arxiv',sourceId:'2612.12345',title:'Title & more',publishedAt:'2026-12-01',abstract:'Body',doi:null,pmid:null,version:3,publishedDoi:'10.1234/journal'}]);
  assert.throws(()=>parseArxiv('<html>error</html>'),/Malformed/);
});
