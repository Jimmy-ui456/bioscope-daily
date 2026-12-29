import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { historyCompacts, historyOpening, indexSource } from '../scripts/build-history-opening.mjs';
import { missingIdentifiers, publicIdentifiers } from '../scripts/build-history-order.mjs';
import { bilingualGroups } from '../dist/search-terms.js';
import { compactCursor, compactEntry, historyQuery, openingCursor, openingKey, openHistory, readOpening } from '../dist/history-search.js';
import edition from '../dist/history-info.js';
import { ID_BITS, PAGE, WORD_BITS, citationAt, identifierKey } from '../dist/history-codec.js';

// Check the release files without materializing millions of citations.
// Run scripts/verify-history.mjs separately for the full row and lookup audit.
function checkedBlock(entry) {
  assert.match(entry.hash, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(entry.bytes) && entry.bytes > 0 && entry.bytes <= 8_000_000);
  const file = entry.hash.slice(0, 2) + '/' + entry.hash + '.bin';
  const bytes = readFileSync(new URL('../dist/hist/' + file, import.meta.url));
  assert.equal(bytes.length, entry.bytes, file);
  assert.equal(hash('sha256', bytes), entry.hash, file);
  return bytes;
}

test('the earlier-first route excludes ambiguous IDs, actual archive hits and secondary PMC links', () => {
  const paper = { pmid: '123456', source: 'MED', sourceId: '123456', pmcid: 'PMC1234', doi: '10.1234/abc' };
  const a = { ...paper, doi: '10.1234/duplicate' };
  const b = { ...paper, pmid: '234567', sourceId: '234567', pmcid: null };
  assert.deepEqual(publicIdentifiers([paper, a, b]), ['10.1234/duplicate', '234567']);
  assert.deepEqual(publicIdentifiers([{ ...paper, isRetraction: true }]), []);
  const archive = {
    read: entry => entry === 'guide' ? { parts: ['part'] } : [[1234, 10, 123456, '10.1234/abc']],
    // Simulate a posting collision with an unrelated PMID and a matching DOI.
    identifierPositions: () => [0, 1],
    paper: i => i === 0 ? { pmid: '888888' } : { doi: paper.doi },
  };
  assert.deepEqual(missingIdentifiers(publicIdentifiers([paper]), archive, 'guide'), ['123456']);
});

test('every earlier-first identifier is absent from this exact historical edition', () => {
  const { base, ids } = edition.earlierFirst;
  assert.equal(base, edition.manifest.hash);
  assert.equal(new Set(ids).size, ids.length);
  assert(ids.length > 0 && ids.length <= 3000);
  assert(gzipSync(JSON.stringify(ids)).length < 12_000);
  const root = fileURLToPath(new URL('../dist/hist/', import.meta.url));
  assert.deepEqual(missingIdentifiers(ids, indexSource(edition.manifest, root), edition.pmcGuide), ids);
});

test('a PMC reference opens the original position with unchanged metadata and honors filters', async () => {
  const ids = ['PMC13302825', '42356119', '10.3390/medicina62061106'];
  const fetched = [];
  const request = async (url, init) => {
    assert.equal(url.search, '');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    const subpath = /\/hist\/(\w{2}\/\w{64}\.bin)$/.exec(url.pathname)[1];
    fetched.push(subpath.slice(3, -4));
    return new Response(readFileSync(new URL('../dist/hist/' + subpath, import.meta.url)));
  };
  const archive = await openHistory(edition.manifest, { request, storage: null, pmcGuide: edition.pmcGuide });
  const group = new Map(), signal = new AbortController().signal;
  const take = async query => (await (await archive.search({ query }, signal, group)).next(2)).results;
  assert.deepEqual(await take(ids[0]), []);
  const [original] = await take(ids[1]);
  assert.equal(original.paper.doi, ids[2]);
  assert.equal(original.paper.pmcid, null);
  assert(!fetched.includes(edition.pmcGuide.hash));
  for (const query of ids.slice(1).concat('PMC13302825 AND trial', 'microbiota')) {
    assert.equal(await archive.resolvePmc(historyQuery({ query }), signal, group), null);
  }
  assert(!fetched.includes(edition.pmcGuide.hash));
  const query = ids[0];
  const linked = await archive.resolvePmc(historyQuery({ query, fromYear: '2026', journal: 'Medicina' }), signal, group);
  assert.equal(linked.mappedPmc, ids[0]);
  assert.deepEqual(linked.paper, original.paper);
  for (const conditions of [{ toYear: '2025' }, { journal: 'Not this journal' }]) {
    assert.equal(await archive.resolvePmc(historyQuery({ query, ...conditions }), signal, group), null);
  }
  assert(fetched.includes(edition.pmcGuide.hash));
  assert.equal(new Set(fetched).size, fetched.length);
});

test('a different edition, a broken block or a crossed PMC reference must fail before display', async () => {
  const read = entry => JSON.parse(gunzipSync(checkedBlock(entry)));
  const guide = read(edition.pmcGuide), packed = new Map();
  function pack(data) {
    const bytes = gzipSync(JSON.stringify(data)), digest = hash('sha256', bytes);
    packed.set(digest, bytes);
    return { hash: digest, bytes: bytes.length };
  }
  const request = async url => {
    const path = /\/hist\/(\w{2}\/(\w{64})\.bin)$/.exec(url.pathname);
    return new Response(packed.get(path[2]) || readFileSync(new URL('../dist/hist/' + path[1], import.meta.url)));
  };
  const part = read(guide.parts[0]), middle = Math.floor(part.length / 2);
  const plan = historyQuery({ query: 'PMC' + part[middle][0] });
  const check = async pmcGuide => {
    const archive = await openHistory(edition.manifest, { request, storage: null, pmcGuide });
    await assert.rejects(archive.resolvePmc(plan));
  };
  await check(pack({ ...guide, base: '0'.repeat(64) }));
  const bad = pack(guide);
  packed.set(bad.hash, Buffer.from('invalid'));
  await check(bad);
  part[middle][1] = part[middle + 1][1];
  await check(pack({ ...guide, parts: [{ ...pack(part), count: part.length }, ...guide.parts.slice(1)] }));
});

test('PMC references cover distinct archived papers without rewriting the base records', () => {
  const read = entry => JSON.parse(gunzipSync(checkedBlock(entry), { maxOutputLength: 16_000_000 }));
  const guide = read(edition.pmcGuide);
  assert.equal(guide.format, 1);
  assert.equal(guide.base, edition.manifest.hash);
  assert.equal(guide.source, 'https://ftp.ncbi.nlm.nih.gov/pub/pmc/PMC-ids.csv.gz');
  assert.match(guide.sha256, /^[0-9a-f]{64}$/);
  assert.match(guide.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(guide.parts.length, 64);
  const { pages, venues } = read(edition.manifest);
  const journals = read(venues);
  const unique = Array.from({ length: 4 }, () => new Set());
  let bytes = edition.pmcGuide.bytes;
  for (const [i, part] of guide.parts.entries()) {
    const rows = read(part);
    assert.equal(rows.length, part.count);
    assert(part.bytes <= 50_000);
    bytes += part.bytes;
    let last = 0;
    for (const row of rows) {
      const [pmc, position, pmid, doi] = row;
      assert.equal(row.length, 4);
      assert(Number.isSafeInteger(pmc) && pmc > last);
      assert(Number.isSafeInteger(position) && position >= 0 && position < edition.size);
      assert(Number.isSafeInteger(pmid) && pmid > 0);
      assert.match(doi, /^10\.[0-9]{4,9}\/\S+$/);
      assert.equal(identifierKey('pmcid', 'PMC' + pmc) % 64, i);
      last = pmc;
      row.forEach((value, j) => unique[j].add(value));
    }
    // Check a real citation from every part, including the boundaries.
    for (const [pmc, pos, pmid, doi] of [rows[0], rows.at(-1)]) {
      const paper = citationAt(read(pages[Math.floor(pos / PAGE)]), pos, journals);
      assert.equal(paper.pmcid, null, 'PMC' + pmc);
      assert.equal(paper.pmid, String(pmid));
      assert.equal(paper.doi, doi);
    }
  }
  assert(guide.count > 0 && guide.count < edition.size);
  assert.equal(guide.parts.reduce((sum, p) => sum + p.count, 0), guide.count);
  assert(unique.every(set => set.size === guide.count));
  assert(bytes < 2_000_000);
});

test('the published history snapshot contains every block required by the reader', () => {
  const raw = checkedBlock(edition.manifest);
  const info = JSON.parse(gunzipSync(raw, { maxOutputLength: 16_000_000 }));
  assert.equal(info.format, 1);
  assert.equal(info.size, edition.size);
  assert(Number.isSafeInteger(info.size) && info.size > 0 && info.size <= 2 ** 24);
  assert.equal(info.pages.length, Math.ceil(info.size / PAGE));
  assert.equal(info.words.length, 2 ** WORD_BITS);
  assert.equal(info.identifiers.length, 2 ** ID_BITS);
  checkedBlock(info.venues);
  for (const list of [info.pages, info.words, info.identifiers]) {
    for (const block of list) checkedBlock(block);
  }
});

test('shared opening candidates reproduce their published positions, metadata and supported keys', () => {
  const raw = checkedBlock(edition.opening);
  assert(raw.length <= 250_000);
  const verified = JSON.parse(gunzipSync(raw, { maxOutputLength: 16_000_000 }));
  const built = historyOpening(edition.manifest, fileURLToPath(new URL('../dist/hist/', import.meta.url)));
  assert.deepEqual(verified, JSON.parse(JSON.stringify(built)));
  const keys = new Set();
  for (const group of bilingualGroups()) for (const query of group) {
    const key = openingKey(historyQuery({ query }), { query });
    assert.equal(key, '@alias:' + group[0]);
    keys.add(key);
  }
  for (const query of ['D-泛醇', '泛醇', '大肠杆菌', 'D-泛醇 AND 大肠杆菌', 'panthenol AND E. coli']) {
    keys.add(openingKey(historyQuery({ query }), { query }));
  }
  assert.deepEqual(new Set(Object.keys(verified.groups)), keys);
});

test('compact files reproduce every posting of the selected groups and reuse the original records', () => {
  const built = historyCompacts(edition.manifest, fileURLToPath(new URL('../dist/hist/', import.meta.url)));
  assert.equal(built.length, edition.compact.length);
  const keys = new Set();
  for (const [i, entry] of edition.compact.entries()) {
    const bytes = checkedBlock(entry);
    assert(bytes.length <= 250_000);
    const data = JSON.parse(gunzipSync(bytes, { maxOutputLength: 16_000_000 }));
    assert.deepEqual(data, JSON.parse(JSON.stringify(built[i])));
    assert.deepEqual(Object.keys(data.groups), Object.keys(entry.groups));
    assert(Object.keys(entry.groups).length >= 4);
    for (const [key, count] of Object.entries(entry.groups)) {
      assert(!keys.has(key));
      keys.add(key);
      assert(count > 0 && count <= 900);
      assert.equal(count, data.groups[key].length);
    }
  }
  assert.equal(keys.size, 24);
});

test('a full small group is only used to narrow an eligible lookup, never for identifiers', () => {
  const route = fields => compactEntry(edition, historyQuery(fields), fields)?.key;
  assert.equal(route({ query: 'dexpanthenol', fromYear: '2016' }), '@d-panthenol');
  assert.equal(route({ query: 'panthenol', journal: 'J Dermatol' }), '@panthenol');
  assert.equal(route({ query: 'review', within: '食品科学' }), '@alias:食品科学');
  assert.equal(route({ query: '苹果酸', within: '香兰素' }), '@alias:苹果酸');
  assert.equal(route({ query: '香兰素', within: '苹果酸' }), '@alias:苹果酸');
  for (const fields of [
    { query: 'D-泛醇' }, { query: 'D-泛醇 AND E. coli', titleOnly: true }, { query: '维生素 B2', toYear: '2020' },
    { query: '"D-panthenol"', journal: 'J' }, { query: '21605578', within: '泛醇' },
    { query: 'D-泛醇', within: 'PMC3179774' }, { query: '10.1016/j.physbeh.2011.04.056', within: '泛醇' },
  ]) assert.equal(route(fields), undefined);
});

test('a single compact request preserves dates, filters, evidence, empty results and continuation order', async () => {
  const options = { request: async url => new Response(readFileSync(url)), storage: null };
  const full = await openHistory(edition.manifest, options);
  const abort = new AbortController();
  const all = async cursor => {
    const rows = [];
    for (let i = 0; i < 400; i++) {
      const batch = await cursor.next(!rows.length ? 3 : rows.length === 3 ? 7 : 6, 9);
      assert.ifError(batch.error);
      rows.push(...batch.results);
      if (!batch.more) return JSON.parse(JSON.stringify(rows));
    }
    assert.fail('pagination did not finish');
  };
  for (const fields of [
    { query: 'D-泛醇', within: 'allergic contact' }, { query: 'allergic contact', within: 'D-泛醇', titleOnly: true },
    { query: 'D-泛醇', within: '大肠杆菌', toYear: '2026' }, { query: '微生物制造', journal: 'Nat Commun' },
    { query: '图神经网络', within: 'review' }, { query: '泛醇', fromYear: '2026', toYear: '2026' },
  ]) {
    const plan = historyQuery(fields), selected = compactEntry(edition, plan, fields);
    const reference = await full.search(fields, abort.signal);
    const urls = [];
    const actual = await compactCursor(edition, selected, plan, {
      ...options, signal: abort.signal, request: url => { urls.push(url); return options.request(url); },
    });
    const rows = await all(actual);
    assert.deepEqual(actual.highlights, reference.highlights);
    assert.deepEqual(rows, await all(reference));
    assert.equal(urls.length, 1);
    assert.equal(urls[0].search, '');
    assert(urls[0].pathname.endsWith(selected.entry.hash + '.bin'));
    if (fields.fromYear) assert(rows.some(r => r.paper.publishedAt === '2026'));
    if (fields.journal) assert.equal(rows.length, 1);
    if (fields.within === 'review') assert.equal(rows.length, 0);
  }
  const fields = { query: 'D-泛醇', fromYear: '2015' }, plan = historyQuery(fields);
  const pick = compactEntry(edition, plan, fields);
  await assert.rejects(compactCursor({ ...edition, size: edition.size - 1 }, pick, plan, options), /校验/);
  await assert.rejects(compactCursor(edition, { ...pick, count: pick.count - 1 }, plan, options), /校验/);
  const cursor = await compactCursor(edition, pick, plan, { ...options, signal: abort.signal });
  abort.abort();
  await assert.rejects(cursor.next(3), { name: 'AbortError' });
});

test('the opening file never removes a condition or treats an ordinary word as a curated key', () => {
  const key = fields => openingKey(historyQuery(fields), fields);
  for (const query of ['D-泛醇', 'D-panthenol', 'dexpanthenol', '81-13-0']) {
    assert.equal(key({ query }), '@d-panthenol');
    assert.equal(key({ query, within: '大肠杆菌', titleOnly: true }), '@coli+@d-panthenol');
  }
  assert.equal(key({ query: 'E. coli', within: 'panthenol' }), '@coli+@panthenol');
  for (const query of ['"D-panthenol"', 'PMC3179774', '21605578', 'gut microbiota AND diet', 'soil microbiome']) {
    assert.equal(key({ query }), '');
  }
  for (const extra of [{ journal: 'J' }, { fromYear: '1950' }, { toYear: '2000' }, { within: 'microbiome' }]) {
    assert.equal(key({ query: 'D-泛醇', ...extra }), '');
  }
});

test('the opening cursor and its handoff preserve complete evidence, page limits and publication order', async () => {
  const request = async url => new Response(readFileSync(url));
  const options = { request, storage: null };
  const data = await readOpening(edition, options);
  const index = await openHistory(edition.manifest, options);
  const signal = new AbortController().signal;
  for (const [fields, limits, budget] of [
    [{ query: 'D-泛醇' }, [3, 7, 6, 6], 9],
    [{ query: 'panthenol', titleOnly: true }, [3, 6, 6, 6], 9],
    [{ query: '微生物组' }, [1, 16, 12], 9],
    [{ query: '酵母' }, [19, 2], 9],
    [{ query: 'D-泛醇', within: 'E. coli' }, [3, 7], 9],
    [{ query: '大肠杆菌', within: '泛醇', titleOnly: true }, [3, 6, 6, 6], 2],
  ]) {
    const plan = historyQuery(fields);
    const expected = await index.search(fields, signal);
    const actual = openingCursor(data, openingKey(plan, fields), plan,
      prefix => index.search(fields, signal, undefined, prefix));
    assert.deepEqual(actual.highlights, expected.highlights);
    for (const limit of limits) {
      const page = await actual.next(limit, budget);
      assert.ifError(page.error);
      const standard = await expected.next(limit, budget);
      assert.deepEqual(JSON.parse(JSON.stringify(page)), JSON.parse(JSON.stringify(standard)));
      if (!standard.more) break;
    }
  }
  await assert.rejects(readOpening({ ...edition, size: edition.size - 1 }, options), /版本不兼容/);
  const fields = { query: 'D-泛醇' }, key = '@d-panthenol';
  const [count, ids] = data.groups[key];
  await assert.rejects(index.search(fields, signal, undefined, { key, count, ids: ids.slice(1, 4) }), /续查/);
});
