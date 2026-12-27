import test from 'node:test';
import assert from 'node:assert/strict';
import { productName } from '../dist/search-terms.js';
import { catalogIndex, catalogSearch, decodeCatalogExtension, personalCatalogScope, catalogRanking } from '../dist/library-catalog.js';
import { readingSearchResults } from '../dist/reader.js';
import { onlineQuery, onlineRequest } from '../dist/online-search.js';
import extra from '../dist/catalog-extension.js';
import base from '../dist/catalog-pack.js';
import { decodeCatalog } from '../dist/library-catalog.js';

const aliases = ['D-泛醇', 'D泛醇', '右泛醇', 'D-泛酰醇', 'Ｄ－泛醇', 'd‑泛醇', 'D−泛醇', 'dexPanthenol', 'D panthenol', 'D-pantothenyl alcohol', 'D(+)-panthenol', '81-13-0'];
const papers = ['Dexpanthenol', 'D‐panthenol', 'panthenol', 'DL-panthenol', 'pantothenic acid', 'D-泛酸', '泛醇', 'and panthenol', 'dexpanthenolamine', 'L-panthenol', '81-13-01', 'control'].map((title, i) =>
  ({ id: 'art' + i, title, abstract: i === 11 ? 'D-panthenol' : '', publishedAt: '2025-01-01', topics: [] }));
test('D-specific aliases match compounds in the same citation and preserve literal limits', () => {
  for (const term of aliases) {
    assert.ok(productName(term)?.specific);
    assert.deepEqual(readingSearchResults(papers, term).papers, [papers[0], papers[1], papers[11]]);
  }
  assert.equal(productName('泛酸'), null);
  assert.equal(productName('D-泛醇 OR vitamin'), null);
  assert.equal(productName('"D-泛醇"'), null);
  assert.equal(productName('panthenol').specific, false);
  assert.deepEqual(readingSearchResults(papers, '"D-泛醇"').papers, []);
  assert.equal(readingSearchResults(papers, 'D-泛醇 AND NOT control').papers.length, 2);
});
test('a known name and organism in one field share evidence within the same paper', () => {
  const papers = [
    { title: 'Lycopene evidence', abstract: 'Compared with Escherichia coli.' },
    { title: 'Lycopene alone', journal: 'E. coli' },
    { title: 'E. coli article', authors: 'Lycopene' },
    { title: 'E. coli and vitamin B12' },
    { title: 'E. coli and isoleucine' },
    { title: 'Dexpanthenol and E. coli' },
    { title: 'DL-panthenol and E. coli' },
    { title: 'Antimicrobial effects in E. coli' },
  ].map((paper, i) => ({ id: 'test-' + i, publishedAt: '2025-01-01', topics: [], ...paper }));
  const records = catalogIndex({ current: papers }).records;
  for (const query of ['番茄红素 大肠杆菌', 'lycopene +大肠杆菌', 'Escherichia coli＋ 番茄红素']) {
    const result = readingSearchResults(papers, query, {}, { locate: true, titleFirst: true });
    assert.deepEqual(result.papers, [papers[0]]);
    assert.equal(result.matchedTerms(papers[0]).length, 2);
    assert.deepEqual(catalogSearch(records, { query }).papers.map(row => row.paper), [papers[0]]);
    assert.equal(catalogSearch(records, { query, titleOnly: true }).papers.length, 0);
  }
  assert.deepEqual(readingSearchResults(papers, '右泛醇 E. coli').papers, [papers[5]]);
  for (const query of ['"番茄红素 大肠杆菌"', '维生素 B1 E. coli', '亮氨酸 大肠杆菌', '微生物 大肠杆菌']) {
    assert.deepEqual(readingSearchResults(papers, query).papers, [], query);
  }
  assert.deepEqual(readingSearchResults(papers, 'lycopene AND NOT 大肠杆菌').papers, [papers[1]]);
  assert.deepEqual(catalogSearch(records, { query: '"番茄红素 大肠杆菌"' }).papers, []);
});

test('local name evidence is not a title, a bilingual abstract or a separate article', async () => {
  const original = await decodeCatalog(base);
  const additions = await decodeCatalogExtension(extra);
  const { records } = catalogIndex({ rows: original.concat(additions) });
  const find = (query, rest) => catalogSearch(records, { query, ...rest });
  const first = find(aliases[0]);
  const ids = first.papers.map(x => x.paper.pmid || x.paper.doi);
  assert.ok(ids.length >= 370);
  assert.equal(new Set(ids).size, ids.length);
  for (const query of aliases.slice(1)) assert.deepEqual(find(query).papers.map(x => x.paper.pmid || x.paper.doi), ids);
  const titles = find('D-泛醇', { titleOnly: true }).papers;
  assert(titles.length >= 215 && titles.length < ids.length);
  assert.ok(titles.every(row => productName('D-泛醇').match.test(row.titleText)));
  assert(titles.some(r => r.paper.pmid === '40738312'));
  assert(titles.some(r => r.paper.pmid === '15794335'));
  const indexed = first.papers.find(r => r.paper.pmid === '37935194');
  assert(indexed && !titles.includes(indexed));
  assert.equal(indexed.paper.abstract, '');
  assert.equal(find('D-泛醇', { abstracts: true }).papers.length, 0);
  assert.equal(catalogRanking(first, { query: 'D-泛醇' }).title, titles.length);
  const combined = find('D-泛醇', { within: '大肠杆菌' }).papers;
  assert(combined.includes(indexed));
  assert.deepEqual(find('D-泛醇 + E. coli').papers, combined);
  assert.deepEqual(find('D-泛醇 大肠杆菌').papers, combined);
  assert.deepEqual(find('大肠杆菌＋ 右泛醇').papers, combined);
  assert.deepEqual(find('E. coli D-(+)-panthenol').papers, combined);
  assert.deepEqual(find('D-泛醇 AND Escherichia coli').papers, combined);
  assert(!find('D-泛醇 AND NOT 大肠杆菌').papers.includes(indexed));
  assert(!find('D-泛醇', { within: 'E. coli', titleOnly: true }).papers.includes(indexed));
  assert.equal(find('"D-泛醇"').papers.length, 0);
  assert.ok(find('泛醇').papers.length > ids.length);
  const topic = { name: 'demo', phrases: ['D-泛醇'], bilingual: true };
  assert(personalCatalogScope(records, {topic}).includes(indexed));
  assert(!personalCatalogScope(records, {topic}, true).includes(indexed));
});
test('a specific nutrient or amino acid does not match another name by suffix or digit prefix', () => {
  const titles = ['Vitamin B1 intake', 'Vitamin B12 and vitamin B-12', 'L-leucine use', 'isoleucine',
    'Phenylalanine and L-alanine', 'Phenylalanine', '维生素B12', '异亮氨酸', '亮氨酸与异亮氨酸', '高丝氨酸'];
  const items = titles.map((title, i) => ({ id:'control' + i, title, topics:[], publishedAt:'2025-01-01' }));
  const rows = items.map(paper => ({ paper, section:'current', texts:[paper.title.toLowerCase(), '', '', ''] }));
  for (const [query, expected] of [['维生素B1',[0]],['维生素B12',[1,6]],['亮氨酸',[2,8]],['丙氨酸',[4]],['丝氨酸',[]]]) {
    const results = catalogSearch(rows, {query}).papers;
    assert.deepEqual(results.map(r => rows.indexOf(r)), expected);
    const topic = { name:'sample', phrases:[query], bilingual:true };
    assert.deepEqual(personalCatalogScope(rows, {topic}).map(r => rows.indexOf(r)), expected);
  }
  assert.deepEqual(readingSearchResults(items, 'vitamin B1').papers, [items[0]]);
});
test('only public term or title queries expand on supported online sources', () => {
  const ep = onlineQuery({title:'D-泛醇',journal:'D-泛醇',author:'D-泛醇'}).query;
  assert(ep.includes('TITLE:"dexpanthenol"') && ep.includes('OR TITLE:"D-panthenol"'));
  assert(ep.includes('AUTH:"D-泛醇"') && ep.includes('JOURNAL:"D-泛醇"'));
  assert(!ep.includes('TITLE:"panthenol"'));
  const pm = onlineRequest({provider:'pubmed',terms:'右泛醇',title:'D-泛醇',journal:'D-泛醇'}).url.searchParams.get('term');
  assert(pm.includes('"D-panthenol"[All Fields]') && pm.includes('"dexpanthenol"[Title]') && pm.includes('"D-泛醇"[Journal]'));
  assert.equal(onlineQuery({terms:'泛酸'}).query, '"泛酸"');
});
