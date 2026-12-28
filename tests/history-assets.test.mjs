import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { historyOpening } from '../scripts/build-history-opening.mjs';
import { bilingualGroups } from '../dist/search-terms.js';
import { historyQuery, openingCursor, openingKey, openHistory, readOpening } from '../dist/history-search.js';
import edition from '../dist/history-info.js';
import { ID_BITS, PAGE, WORD_BITS } from '../dist/history-codec.js';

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
