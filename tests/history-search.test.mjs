import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { hash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, basename } from 'node:path';
import { buildHistory } from '../scripts/build-history.mjs';
import { verifyHistory } from '../scripts/verify-history.mjs';
import { openHistory, historyQuery, suggestHistory, retryTitle, bilingualPair, emptyReaderLookup } from '../dist/history-search.js';
import { PAGE, lookup, DenseIds } from '../dist/history-codec.js';
import { exportCitation } from '../dist/catalog-export.js';

test('the empty reader offers exact lookups and distinct names without changing a filtered or successful search', () => {
  const queries = ['D-泛醇', '81-13-0', '蛋白质组学', '大肠杆菌 右泛醇', 'D-panthenol + E. coli',
    'PMID:21605578', 'PMC3179774', '10.1016/j.physbeh.2011.04.056', '21605578'];
  for (const query of queries) assert.deepEqual(emptyReaderLookup(' ' + query + ' '), { query });
  const pair = '肠道菌群 益生菌';
  assert.deepEqual(emptyReaderLookup(pair), { query: '肠道菌群', within: '益生菌' });
  for (const query of [...queries, pair]) {
    assert.equal(emptyReaderLookup(query, { filtered: true }), null);
    assert.equal(emptyReaderLookup(query, { hasMatches: true }), null);
    assert.equal(emptyReaderLookup(query, { error: 'invalid' }), null);
  }
  for (const query of [' ', '未收录 益生菌', '肠道菌群 肠道微生物群', '作者 词', '"泛酸 维生素"', 'PMC3179774 21605578',
    '肠道菌群 NOT 益生菌', '肠道菌群 + 益生菌', '其他词'.repeat(190)]) assert.equal(emptyReaderLookup(query), null, query);
});

test('a bilingual retry needs two distinct, complete Chinese names with one unambiguous boundary', () => {
  for (const [left, right] of [
    ['肠道菌群', '益生菌'], ['益生菌', '肠道微生物群'], ['肠道菌群', '维生素 B12'],
    ['维生素 B2', '生物素'], ['自然语言处理', '数据挖掘'], ['维生素 Ｂ２', '生物素'],
  ]) {
    const query = ' ' + left + '　 ' + right + ' ';
    assert.deepEqual(bilingualPair(query), [left, right]);
    assert.equal(historyQuery({ query }).clauses.length, 1);
    assert.equal(historyQuery({ query: left, within: right }).clauses.length, 2);
  }
  for (const query of [
    '', '肠道菌群', '肠道菌群 益生菌 叶酸', '益生菌 益生菌', '肠道菌群 肠道微生物群', '维生素 B2',
    '微生物群落 断词', '机器学习 AND 计算机视觉', '机器学习+计算机视觉', '"微生物组 多组学"',
    '肠道菌群 probiotic', 'gut microbiota probiotic', 'D-泛醇 大肠杆菌', 'D-(+)-panthenol',
    '12345678 益生菌', 'PMC12345 PMC23456', '10.9999/肠道菌群 益生菌', '肠道菌群' + ' '.repeat(512) + '益生菌',
  ]) assert.equal(bilingualPair(query), null, query);
});

test('historical title/identifier search reads only verified buckets and pages', async t => {
  const root = mkdtempSync(join(tmpdir(), 'bioscope-history-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const titles = ['D-panthenol evidence in E. coli', 'DL-panthenol in Escherichia coli',
    'Dexpanthenol and skin barrier function', 'Vitamin B12 in yeast',
    'Biofilms and vitamin B1 in microbial communities', 'Isoleucine in yeast', 'Lysine fermentation by E. coli'];
  const rows = Array.from({ length: PAGE + 1 }, (_, i) => [
    3100000 + i, i === 0 ? 123456 : null, i === 0 ? '10.1234/abc-1' : '',
    titles[i] || (i === PAGE ? 'D-pantothenol in historical research' : 'Yeast transcriptomics study ' + i),
    i === PAGE ? 19590203 : 20251101, 'Food Chem', '1873-7072',
  ]);
  const { info, manifest } = await buildHistory(rows, join(root, 'volumes'), join(root, 'work'));
  const audit = verifyHistory(manifest, join(root, 'volumes'));
  assert.equal(audit.lowerBound, PAGE + 1);
  assert.equal(audit.routes, PAGE + 3);
  // Even a correctly hashed manifest is invalid if its identifier list
  // points only to empty buckets.
  const empty = info.identifiers.reduce((a, b) => a.bytes < b.bytes ? a : b);
  const data = gzipSync(JSON.stringify({ ...info, identifiers: info.identifiers.map(() => empty) }));
  const incomplete = { hash: hash('sha256', data, 'hex'), bytes: data.length };
  writeFileSync(join(root, 'volumes', incomplete.hash + '.bin'), data);
  assert.throws(() => verifyHistory(incomplete, join(root, 'volumes')), /Unreachable citation/);
  const paths = [];
  let fail = '', corrupt = '';
  const request = async (url, opts) => {
    paths.push(url);
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.referrerPolicy, 'no-referrer');
    assert.equal(url.search, '');
    assert.ok(url.pathname.endsWith('/hist/' + basename(url.pathname).slice(0, 2) + '/' + basename(url.pathname)));
    if (fail && url.href.includes(fail)) return new Response(null, { status: 404 });
    const bytes = readFileSync(join(root, 'volumes', basename(url.pathname)));
    if (corrupt && url.href.includes(corrupt)) bytes[0] ^= 1;
    return new Response(bytes);
  };
  const archive = await openHistory(manifest, { request, storage: null });
  assert.equal(archive.size, PAGE + 1);
  assert.equal(paths.length, 1);
  const emptyPage = await (await archive.search({ query: 'impossibleword' })).next();
  assert.ifError(emptyPage.error);
  assert.equal(emptyPage.results.length, 0);
  assert.ok(!paths.some(url => url.href.includes(info.venues.hash)));
  const limited = await archive.search({ query: '右泛醇' });
  paths.length = 0;
  const partial = await limited.next(3, 1);
  assert.ifError(partial.error);
  assert.equal(partial.results.length, 2);
  assert.equal(partial.more, true);
  assert.equal(paths.length, 2); // first page and shared journal table
  assert.equal((await limited.next(1)).results.length, 1);
  assert.equal(paths.length, 3);
  const small = await archive.search({ query: '右泛醇' });
  paths.length = 0;
  assert.equal((await small.next(1)).results.length, 1);
  assert.equal(paths.length, 1);
  assert.equal((await small.next(1)).results.length, 1);
  assert.equal(paths.length, 1);
  assert.equal((await small.next(1)).results.length, 1);
  assert.equal(paths.length, 2);
  await openHistory(manifest, { request, storage: null, remote: true });
  assert.equal(paths.at(-1).origin, 'https://jimmy-ui456.github.io');
  assert.ok(paths.at(-1).pathname.startsWith('/bioscope-daily/hist/'));
  async function run(query, opts = {}) {
    const search = await archive.search({ query, ...opts });
    const page = await search.next();
    assert.ifError(page.error);
    return page.results.map(r => r.paper.pmid);
  }
  const d = ['3100000', '3100002', String(3100000 + PAGE)];
  for (const alias of ['D-泛醇', '右旋泛醇', 'Dexpanthenol', 'D-pantothenol', '81-13-0']) {
    assert.deepEqual(await run(alias), d);
  }
  assert.deepEqual(await run('D-泛醇 + 大肠杆菌'), ['3100000']);
  assert.deepEqual(await run('D-泛醇+大肠杆菌'), ['3100000']);
  assert.deepEqual(await run('D-泛醇 大肠杆菌'), ['3100000']);
  assert.deepEqual(await run('大肠埃希氏菌＋ 赖氨酸'), ['3100006']);
  assert.deepEqual(await run('右旋泛醇 E. coli', { toYear: '1960' }), []);
  assert.deepEqual(await run('D-panthenol', { within: 'Escherichia coli' }), ['3100000']);
  assert.deepEqual(await run('赖氨酸', { within: '大肠杆菌' }), ['3100006']);
  assert.deepEqual(await run('维生素B1'), ['3100004']);
  const longTitle = 'Biofilms and vitamin B1 in microbial communities';
  paths.length = 0;
  assert.deepEqual(await run('"' + longTitle + '"'), ['3100004']);
  assert.equal(paths.length, 2); // one selective word, then the verified citation page
  paths.length = 0;
  assert.deepEqual(await run('Biofilms vitamin B1 in microbial communities'), ['3100004']);
  assert.equal(paths.length, 2);
  assert.deepEqual(await run('"Biofilms and vitamin B2 in microbial communities"'), []);
  assert.deepEqual(await run('"Biofilms in vitamin B1 and microbial communities"'), []);
  assert.deepEqual(await run('Biofilms vitamin B2 in microbial communities'), []);
  assert.deepEqual(await run('"' + longTitle + '"', { within: 'yeast' }), []);
  assert.deepEqual(await run('"' + longTitle + '"', { journal: 'other' }), []);
  assert.deepEqual(await run('"' + longTitle + '"', { toYear: '2001' }), []);
  assert.deepEqual(await run('亮氨酸'), []);
  assert.deepEqual(await run('yeast AND transcriptomics', { within: 'study 33' }), ['3100033']);
  assert.deepEqual(await run('yeast AND isoleucine'), ['3100005']);
  assert.deepEqual(await run('D-泛醇', { journal: 'other' }), []);
  paths.length = 0;
  assert.deepEqual(await run('右泛醇', { toYear: '1960' }), [d[2]]);
  assert.equal(paths.length, 2);
  for (const id of ['3100000', 'PMID:3100000', '10.1234/ABC-1', 'https://doi.org/10.1234/abc-1', 'PMC123456', 'PMCID:123456']) {
    paths.length = 0;
    assert.deepEqual(await run(id), ['3100000']);
    assert.equal(paths.length, 2);
  }
  const grouped = await openHistory(manifest, { request, storage: null });
  paths.length = 0;
  const shared = new Map(), signal = new AbortController().signal;
  const cards = await Promise.all(['3100000', 'PMC123456', 'PMID:3100000'].map(async query =>
    (await grouped.search({ query }, signal, shared)).next(2)));
  assert.deepEqual(cards.map(page => page.results[0].paper.pmid), Array(3).fill('3100000'));
  assert.equal(paths.length, new Set(paths.map(u => u.href)).size);
  assert.ok(paths.length <= 4);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(archive.search({ query: 'yeast' }, abort.signal), { name: 'AbortError' });
  const search = await archive.search({ query: '右泛醇' });
  fail = info.pages[1].hash;
  const part = await search.next();
  assert.equal(part.results.length, 2);
  assert.ok(part.more && part.error);
  fail = '';
  const rest = await search.next();
  assert.equal(rest.more, false);
  assert.equal(rest.results[0].paper.publishedAt, '1959-02-03');
  const entry = exportCitation(part.results[0]);
  assert.equal(entry.pmid, '3100000');
  assert.equal(entry.authors, '');
  assert.match(entry.url, /3100000/);
  assert.equal(entry.doi, '10.1234/abc-1');
  corrupt = info.pages[0].hash;
  assert.ok((await (await archive.search({ query: '3100000' })).next()).error);
});

test('frequent words use a bit per row and preserve numeric order across word boundaries', () => {
  const ids = lookup(Uint8Array.of(0, 6, 0, 1, 30, 1, 31, 1), 0, 100);
  assert.ok(ids instanceof DenseIds);
  assert.deepEqual([...ids.positions()], [0, 1, 31, 32, 63, 64]);
  assert.deepEqual([...ids.positions(31)], [31, 32, 63, 64]);
  assert.equal(ids.bits.byteLength, 16);
  assert.equal(ids.has(64), true);
  assert.equal(ids.has(65), false);
});

test('retain year-only sources, links and non-title evidence without guessing a date or journal', async t => {
  const root = mkdtempSync(join(tmpdir(), 'bioscope-history-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const rows = [
    [33523616, 0, '', 'Multivitamin therapy review', 20201015, '', '', ['europepmc', 'MED', '33523616', ['dexpanthenol']]],
    [0, 0, '10.1234/test', 'Synthesis of D(+)‐panthenol', 19770000, 'Chemical reports', '', ['crossref', '', '', []]],
  ];
  const { manifest } = await buildHistory(rows, join(root, 'volumes'), join(root, 'work'));
  assert.equal(verifyHistory(manifest, join(root, 'volumes')).byYear, 1);
  const request = async url => new Response(readFileSync(join(root, 'volumes', basename(url.pathname))));
  const archive = await openHistory(manifest, { request, storage: null });
  const both = await (await archive.search({ query: 'D-泛醇' })).next();
  assert.ifError(both.error);
  assert.equal(both.results.length, 2);
  assert.deepEqual(both.results[0].evidence, ['dexpanthenol']);
  const titles = await (await archive.search({ query: 'D-泛醇', titleOnly: true })).next();
  assert.ifError(titles.error);
  assert.deepEqual(titles.results.map(r => r.paper.doi), ['10.1234/test']);
  assert.equal(historyQuery({ query: 'E. coli', within: 'D-泛醇', titleOnly: true })
    .match({ title: 'E. coli', evidence: ['dexpanthenol'] }), false);
  assert.equal(both.results[0].paper.journal, '');
  const one = await (await archive.search({ query: '10.1234/test', fromYear: '1977', toYear: '1977' })).next();
  const citation = exportCitation(one.results[0]);
  assert.equal(citation.date, '1977');
  assert.equal(citation.pmid, '');
  assert.match(citation.url, /doi\.org\/10\.1234\/test/);
});

test('only recognize an implicit pair at an unambiguous name boundary', () => {
  const keys = (query, within) => historyQuery({ query, within }).clauses.map(c => c.all || c.id);
  for (const name of ['D-泛醇', '右泛醇', 'D-(+)-panthenol', 'D-pantothenyl alcohol', '81-13-0',
    'CAS: 81-13-0', '维生素 B2', 'lactic acid', '番茄红素']) {
    for (const organism of ['大肠杆菌', '大肠埃希菌', 'E. coli', 'E.coli', 'Escherichia coli']) {
      for (const separator of [' ', '　', ' +', '＋ ', ' + ', '+']) {
        assert.deepEqual(keys(name + separator + organism), keys(name, organism));
        assert.deepEqual(keys(organism + separator + name), keys(organism, name));
      }
    }
  }
  const title = 'Escherichia coli', evidence = ['Dexpanthenol'];
  const opts = { query: '右泛醇 E. coli' };
  assert.equal(historyQuery(opts).match({ title, evidence }), true);
  assert.equal(historyQuery({ ...opts, titleOnly: true }).match({ title, evidence }), false);
  assert.equal(historyQuery(opts).match({ title: 'DL-panthenol in E. coli' }), false);
  for (const query of ['"D-泛醇 大肠杆菌"', 'DL-panthenol E. coli', 'NAD+ E. coli',
    'other words E. coli', 'D-泛醇 E. coli more', 'E. coli', 'D-(+)-panthenol']) {
    assert.equal(keys(query).length, 1, query);
  }
  assert.deepEqual(keys('https://doi.org/10.1234/AB+C'), [{ kind: 'doi', value: '10.1234/ab+c' }]);
  assert.throws(() => keys('CAS: 12345 E. coli'));
  assert.throws(() => keys('D-泛醇 OR E. coli'));
  assert.throws(() => keys('D-泛醇 NOT 大肠杆菌'));
});

test('the reader only offers the history shortcut for supported unfiltered lookups', () => {
  for (const raw of ['D-泛醇', '右旋泛醇', 'PMID:12345', 'PMC123456', '10.1234/ab+c', '12345678', '番茄红素']) {
    assert.equal(suggestHistory(raw), true);
    assert.equal(suggestHistory(raw, { hasMatches: true }), false);
    assert.equal(suggestHistory(raw, { filtered: true }), false);
  }
  for (const raw of ['D-泛醇 大肠杆菌', 'E. coli +番茄红素']) {
    assert.equal(suggestHistory(raw, { hasMatches: true }), true);
    assert.equal(suggestHistory(raw, { filtered: true }), false);
  }
  for (const raw of ['', ' ', 'author:Lee', 'yeast OR bacteria', 'TIAB:yeast', '"D-泛醇"', 'NAD+ E. coli', 'x'.repeat(513)]) {
    assert.equal(suggestHistory(raw), false, raw);
  }
});

test('quoted long titles limit index requests but still verify every word, order and filter', () => {
  const title = 'Plant diversity across sites: a long term survey of forest soil in two regions of the world with an additional focus on wet areas around the river';
  const query = '"' + title + '"';
  const plan = historyQuery({ query, within: 'forest', journal: 'Ecology' });
  assert(plan.clauses[0].all.length <= 23);
  const match = (text, journal = 'Ecology') => plan.match({ title: text, journal });
  assert.ok(match(title));
  assert.ok(!match(title.replace('the river', 'a river')));
  assert.ok(!match(title.replace('the river', 'river the')));
  assert.ok(!match(title, 'Botany'));
  assert.ok(!historyQuery({ query, within: 'lake' }).match({ title }));
  assert.throws(() => historyQuery({ query: title }), /复杂逻辑/);
  assert.throws(() => historyQuery({ query: title.replace(':', '') }), /缩短/);
  assert.throws(() => historyQuery({ query: '"' + 'plant '.repeat(100) + '"' }), /缩短/);
  assert.throws(() => historyQuery({ query: '"' + title.repeat(4) + '"' }), /缩短/);
});

test('offer a literal title retry only for a rejected long title with usable remaining filters', () => {
  const title = 'Climate change in forest soils: results of a five year study';
  assert.equal(retryTitle({ query: '  ' + title, within: 'forest' }), '"' + title + '"');
  assert.equal(retryTitle({ query: title, toYear: '1981', fromYear: '1990' }), '');
  assert.equal(retryTitle({ query: title, within: 'title:soil' }), '');
  for (const query of ['title: forest and island plant species checklist',
    'PMID: not a valid article number today', 'https://doi.org/10.1234/forest:soil?key=summer',
    'forest AND NOT river OR plant soil', 'a study on forest soil late in winter',
    'food OR water', 'chapter: a book', '"' + title + '"', 'x'.repeat(500) + title]) {
    assert.equal(retryTitle({ query }), '', query);
  }
});

test('reject malformed postings, invalid dates and unsupported query syntax', () => {
  assert.throws(() => lookup(new Uint8Array([128]), 0, 10));
  assert.throws(() => lookup(new Uint8Array([0, 1, 10]), 0, 10));
  assert.throws(() => lookup(new Uint8Array([0, 2, 1, 0]), 0, 10));
  assert.throws(() => historyQuery({ query: 'yeast', fromYear: '2010', toYear: '1980' }));
  assert.throws(() => historyQuery({ query: 'yeast OR fungi' }));
  assert.throws(() => historyQuery({ query: '   ' }));
  assert.equal(historyQuery({ query: 'PMID:12345' }).match({ pmid: '67890' }), false);
});
