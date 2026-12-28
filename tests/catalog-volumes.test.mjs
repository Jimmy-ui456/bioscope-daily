import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { parseVolume, readVolume, volumeLibrary, deferCatalogVolumes } from '../dist/catalog-volumes.js';
import { catalogAccess, catalogFromHash, identifierPath, catalogIndex, catalogSearch, catalogCitation, savedCatalogScope } from '../dist/library-catalog.js';
import { catalogBatches, catalogFile, exportCitation } from '../dist/catalog-export.js';

test('defer automatic volumes on a small page heap without assuming a missing limit is small', () => {
  const reported = n => ({ memory: { jsHeapSizeLimit: n } });
  const mib = 1024 ** 2;
  for (const limit of [254 * mib, 512 * mib, 768 * mib - 1]) {
    assert.equal(deferCatalogVolumes(false, reported(limit)), 'memory');
  }
  for (const limit of [0, -1, null, '1', NaN, Infinity, 768 * mib, 816 * mib, 4096 * mib]) {
    assert.equal(deferCatalogVolumes(false, reported(limit)), '');
  }
  const blocked = { get memory() { throw new Error('unavailable'); } };
  for (const api of [null, {}, { memory: {} }, blocked]) {
    assert.equal(deferCatalogVolumes(undefined, api), '');
    assert.equal(deferCatalogVolumes(true, api), 'saver');
  }
  assert.equal(deferCatalogVolumes(true, reported(254 * mib)), 'memory');
  assert.equal(deferCatalogVolumes(true, reported(4096 * mib)), 'saver');
});

test('group links opt in to exactly two or three distinct canonical public identifiers', () => {
  const ids = ['41958913', '10.21203/rs.3.rs-11716461/v1', 'PMC12844742'];
  for (const parts of [ids, ids.slice(0, 2), ids.slice(1).reverse(), ['41958913', '41599807']]) {
    const fragment = identifierPath(parts);
    assert(fragment);
    assert.deepEqual(catalogFromHash(fragment),
      { quick: true, identifiers: true, query: parts.join(' '), within: '' });
  }
  assert.equal(identifierPath(['41958913', '10.21203/rs.3.rs-11716461/v1']),
    '#library/ids/41958913/10.21203%2Frs.3.rs-11716461%2Fv1');
  for (const bad of [null, [], ids.slice(0, 1), [...ids, '12345'], ['12345', '12345'], [99999, '12345']]) {
    assert.equal(identifierPath(bad), null);
  }
  for (const part of ['doi:10.1000/a', 'PMID:12345', 'PMC0', 'pmc123', 'abc', '1234', '01', '1234567890123',
    '10.1234/10.3456/xyz', '10.1234/ab?x', '10.1000/A', '10.1000/' + 'a'.repeat(351), '12345\n', '12345 67891']) {
    assert.equal(identifierPath(['41958913', part]), null, part);
  }
  for (const tail of ['12345', '12345/12345', '12345/67890/54321/67891', '12345/67890?save=yes',
    '12345/67890#overview', '12345/%ZZ', '12345/%36%37%38%39%30', '12345/10.1234/abc',
    '12345/https%3A%2F%2Fexample.com', '12345/10.1234%2Fabc%0A', '12345/67890/']) {
    assert.equal(catalogFromHash('#library/ids/' + tail), null, tail);
  }
  assert.deepEqual(catalogFromHash('#library/quick?q=41958913+41599807'),
    { quick: true, query: '41958913 41599807', within: '' });
});

test('example links can only prefill two plain catalog terms', () => {
  assert.deepEqual(catalogFromHash('#library?q=D-panthenol'), { query: 'D-panthenol', within: '' });
  const params = new URLSearchParams({ q: 'D-泛醇', within: 'E. coli' });
  assert.deepEqual(catalogFromHash('#library?' + params), { query: 'D-泛醇', within: 'E. coli' });
  for (const v of ['', 'q=', 'q=+%20', 'within=E.coli', 'q=AI&q=ML', 'q=AI&within=A&within=B', 'q=AI&save=yes',
    'q=%3Cscript%3E', 'q=ABC%00', 'q=AI%0A', 'q=https%3A%2F%2Fexample.org', 'q=auth%3ALi',
    'q=AI&__proto__=x', 'q=%FF', 'q=' + 'x'.repeat(161)]) {
    assert.equal(catalogFromHash('#library?' + v), null);
  }
  assert.equal(catalogFromHash('#online?q=vitamin'), null);
  assert.equal(catalogFromHash('#library'), null);
});

test('history links opt in explicitly and cannot set actions, filters or addresses', () => {
  const path = '#library/quick?';
  assert.deepEqual(catalogFromHash(path + 'q=D-panthenol'), { query: 'D-panthenol', within: '', quick: true });
  const params = new URLSearchParams({ q: ' D-泛醇 ', within: 'E. coli' });
  assert.deepEqual(catalogFromHash(path + params), { query: 'D-泛醇', within: 'E. coli', quick: true });
  for (const suffix of ['q=one&quick=true', 'q=one&section=earlier', 'q=one&author=Li', 'q=one&within=%09',
    'q=one&q=two', 'q=one&within=two&within=three', 'q=one&save=yes', 'q=%3Cscript%3E', 'q=ABC%00',
    'q=https%3A%2F%2Fexample.org', 'q=%FF', 'q=' + 'x'.repeat(161), 'q=one' + '&'.repeat(3100)]) {
    assert.equal(catalogFromHash(path + suffix), null);
  }
  for (const hash of ['#library?quick=true&q=text', '#library/quick', '#library/quickly?q=a',
    '#library/quick/next?q=two', '#online/quick?q=one']) assert.equal(catalogFromHash(hash), null);
});

const through = '2026-12-23';
const data = () => [1,
  ['A publication with its experimental title.', 'A second article about vitamins.', 'A third publication in another journal.'],
  ['10.9999/example.11','10.9999/example.22','10.9999/example.33'],
  ['98760001','',''], ['PMC9876091','',''], ['2026-12-02','2023','2021'], ['Broad Journal', 'Second Journal'], [0,1,0],
  [[0,'','dexpanthenol',''], [1,'a'.repeat(32),'','']]];
function build(value) {
  const bytes = gzipSync(JSON.stringify(value));
  return { bytes, descriptor: { hash: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length } };
}
function fixture() {
  const rows = build(data()), names = build([1, rows.descriptor.hash, ['Author A', 'Author B', '']]);
  const spec = { format: 1, through, count: 3, blocks: [{ count: 3, named: 2, entries: rows.descriptor, authors: names.descriptor }] };
  const requests = [];
  const request = async (url, settings) => {
    assert.equal(settings.credentials, 'omit');
    assert.equal(settings.referrerPolicy, 'no-referrer');
    assert.equal(settings.redirect, 'error');
    assert.equal(url.search, '');
    requests.push(url);
    return new Response(url.pathname.endsWith(rows.descriptor.hash + '.bin') ? rows.bytes : names.bytes);
  };
  return { spec, request, requests, rows, names };
}

test('large filtered exports have no gaps, duplicate positions or renumbered rows', async () => {
  assert.deepEqual(catalogBatches(25000), []);
  const batches = catalogBatches(623451);
  assert.equal(batches.length, 25);
  assert.equal(batches[0].start, 0);
  assert.equal(batches.at(-1).end, 623451);
  assert(batches.every((b,i) => (!i || b.start === batches[i-1].end) && b.end - b.start <= 25000));
  const block = parseVolume(data(), 3, 0, through).rows;
  const csv = await catalogFile(block, { format: 'csv', offset: batches[2].start });
  assert.match(await csv.file.text(), /\r\n"50001",/);
  await assert.rejects(catalogFile(block, { format: 'csv', offset: -1 }));
});

test('volume rows keep stable identities, source labels, query evidence and optional bylines', async () => {
  const { spec, request, requests } = fixture();
  const library = volumeLibrary(spec);
  assert.equal(library.complete, false);
  await library.load({ request });
  assert.equal(requests.length, 1);
  const { records } = catalogIndex({ volumes: library.ready });
  assert.equal(records.length, 3);
  const [a,b,c] = records;
  assert.equal(a.paper, a);
  assert.equal(a.authors, '');
  assert.equal(library.needsByline(a), true);
  assert.deepEqual(catalogSearch(records, { query: 'D-泛醇' }).papers, [a]);
  assert.equal(catalogSearch(records, { query: 'D-泛醇', titleOnly: true }).papers.length, 0);
  const results = [a, { paper: {}, texts: ['dexpanthenol', '', '', '', '', 'dexpanthenol'] }];
  assert.deepEqual(catalogAccess(results, { query: 'D-泛醇' }),
    { title: 1, sourceOnly: 1, pmc: 1, active: false });
  assert.deepEqual(catalogAccess([a], { query: 'D-泛醇', within: 'HAS:PMC' }),
    { title: 0, sourceOnly: 1, pmc: 1, active: true });
  assert.equal(catalogAccess(results, { query: 'D-泛醇', within: 'other' }), null);
  assert.equal(catalogAccess(results, { query: 'D-泛醇 OR vitamin' }).sourceOnly, 0);
  assert.equal(catalogSearch(records, { abstracts: true }).papers.length, 0);
  assert.equal(catalogSearch(records, { query: 'HAS:PMC' }).papers[0], a);
  assert.equal(catalogSearch(records, { query: 'PMID:98760001' }).papers[0], a);
  assert.equal(catalogSearch(records, { query: '10.9999/example.22' }).papers[0], b);
  assert.equal(catalogSearch(records, { fromYear: '2023', toYear: '2023' }).papers[0], b);
  assert.equal(catalogCitation(b).url, 'https://doaj.org/article/' + 'a'.repeat(32));
  assert.equal(catalogCitation(c).url, 'https://doi.org/10.9999/example.33');
  assert.equal(savedCatalogScope(records, { online: [catalogCitation(a)] }).rows[0], a);
  assert.equal(exportCitation(a).url, 'https://europepmc.org/article/MED/98760001');
  await library.load({ authors: true, request, rows: [] });
  assert.equal(requests.length, 1);
  await library.load({ authors: true, request, rows: [a] });
  assert.equal(requests.length, 2);
  assert.equal(library.needsAuthors, false);
  assert.equal(exportCitation(a).authors, 'Author A');
  assert.equal(exportCitation(a, undefined, true).authors, '');
  assert.equal(catalogSearch(records, { author: 'Author B' }).papers[0], b);
});

test('fresh DOI, PMID, PMCID and punctuation-equivalent titles take precedence over static volumes', () => {
  const block = parseVolume(data(), 3, 0, through).rows;
  const current = [
    { id: 'a', title: 'New online publication', doi: block[0].doi, publishedAt: '2026-12-15' },
    { id: 'b', title: 'A second article — about vitamins!', publishedAt: '2020-03-03' },
  ];
  const result = catalogIndex({ current, volumes: [block] });
  assert.deepEqual(result.records.map(r => r.date), ['2026-12-15','2021','2020-03-03']);
  for (const match of [{ pmid: block[0].pmid }, { pmcid: block[0].pmcid }, { source: 'MED', sourceId: block[0].pmid }]) {
    const index = catalogIndex({ current: [{ id: 'new', title: 'A newer title', ...match }], volumes: [block] });
    assert.equal(index.records.length, 3);
    assert(!index.records.includes(block[0]));
  }
  const first = 'A shared long prefix from the same journal';
  const fresh = data();
  fresh[1][0] = first + ' one';
  const other = parseVolume(fresh, 3, 0, through).rows;
  assert.equal(catalogIndex({ current: [{ id: 'new', title: first + ' two' }], volumes: [other] }).records.length, 4);
});

test('bad digests, truncated data and mismatched author blocks never become available', async () => {
  const { spec, rows, names, request } = fixture();
  const lib = volumeLibrary(spec);
  for (const bytes of [rows.bytes.subarray(0, 24), Buffer.alloc(rows.bytes.length), Buffer.alloc(rows.bytes.length + 1)]) {
    await assert.rejects(lib.load({ request: async () => new Response(bytes) }));
    assert.equal(lib.ready.length, 0);
  }
  await lib.load({ request, retry: true });
  assert(lib.complete);
  const swapped = build([1, names.descriptor.hash, ['Author B','Author A','']]);
  const other = volumeLibrary({ ...spec, blocks: [{ ...spec.blocks[0], authors: swapped.descriptor }] });
  await other.load({ request });
  await assert.rejects(other.load({ authors: true, request: async () => new Response(swapped.bytes) }));
  assert(other.needsAuthors);
  assert.equal(other.ready[0][0].authors, '');
  assert.throws(() => volumeLibrary({ ...spec, count: 6, blocks: [...spec.blocks, ...spec.blocks] }));
  await assert.rejects(readVolume({ hash: '../bad', bytes: 3 }, { request }));
});

test('gateway retry is bounded, abortable and respects explicit backoff', async () => {
  const { rows } = fixture();
  const calls = [];
  const request = async (_url, options) => {
    calls.push(options.cache);
    return calls.length === 1 ? new Response(null, { status: 502 }) : new Response(rows.bytes);
  };
  assert.deepEqual(await readVolume(rows.descriptor, { request, storage: null }), data());
  assert.deepEqual(calls, ['force-cache', 'reload']);
  for (const status of [404, 429, 503]) {
    let n = 0;
    const stop = async () => {
      n++;
      return new Response(null, { status, headers: status === 503 ? { 'Retry-After': '60' } : {} });
    };
    await assert.rejects(readVolume(rows.descriptor, { request: stop, storage: null }));
    assert.equal(n, 1);
  }
  const ctrl = new AbortController();
  let count = 0;
  const abort = async () => {
    count++;
    setTimeout(() => ctrl.abort(), 15);
    return new Response(null, { status: 504 });
  };
  await assert.rejects(readVolume(rows.descriptor,
    { request: abort, signal: ctrl.signal, storage: null }), { name: 'AbortError' });
  assert.equal(count, 1);
});

test('public bytes can be read offline, and corrupt cached responses are checked before reuse', async () => {
  let body;
  const storage = { async open() { return {
    async match() { return body && new Response(body); },
    async put(_, res) { body = await res.arrayBuffer(); },
  }; } };
  const { rows, request, requests } = fixture();
  await readVolume(rows.descriptor, { request, storage });
  assert.deepEqual(await readVolume(rows.descriptor, { storage, request: () => { throw Error('offline'); } }), data());
  new Uint8Array(body)[0] ^= 1;
  const repair = (url, options) => {
    assert.equal(options.cache, 'reload', 'after a bad local copy, bypass the HTTP cache');
    return request(url, options);
  };
  assert.deepEqual(await readVolume(rows.descriptor, { request: repair, storage }), data());
  assert.deepEqual(await readVolume(rows.descriptor, { storage, request: () => { throw Error('offline'); } }), data());
  assert.equal(requests.length, 2);
  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(readVolume(rows.descriptor, { storage, request, signal: ctrl.signal }), { name: 'AbortError' });
  assert.equal(requests.length, 2);
});

test('invalid IDs, dates, evidence and journals fail as a unit', () => {
  for (const mutate of [
    d => { d[2][0] = '10.9999/../mismatch'; }, d => { d[3][0] = '-1'; },
    d => { d[4][0] = 'PMC../abc'; }, d => { d[5][0] = '2026-12-39'; },
    d => { d[5][0] = '2026-12-30'; }, d => { d[7][1] = -1; },
    d => { d[8][0][2] = 'guess'; }, d => { d[8][1][1] = 'https://invalid.example'; },
  ]) {
    const bad = data();
    mutate(bad);
    assert.throws(() => parseVolume(bad, 3, 0, through));
  }
});
