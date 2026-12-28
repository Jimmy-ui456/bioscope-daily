// Reproduce a bounded prefix of the existing postings. One public file serves
// all supported spellings. No queries, traffic or reading data are inputs.
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { PAGE, WORD_BITS, DenseIds, citationAt, fingerprint, lookup } from '../dist/history-codec.js';
import { bilingualGroups } from '../dist/search-terms.js';
import edition from '../dist/history-info.js';

export function historyOpening(manifest, directory) {
  function read(entry, binary = false) {
    assert.match(entry.hash, /^[0-9a-f]{64}$/);
    const bytes = readFileSync(join(directory, entry.hash.slice(0, 2), entry.hash + '.bin'));
    assert.equal(bytes.length, entry.bytes);
    assert.equal(hash('sha256', bytes, 'hex'), entry.hash);
    const raw = gunzipSync(bytes, { maxOutputLength: 16_000_000 });
    return binary ? raw : JSON.parse(raw);
  }
  const info = read(manifest), venues = read(info.venues);
  assert.equal(info.format, 1);
  const groups = {}, papers = {};
  let loaded, page;
  function positions(term) {
    const key = fingerprint(term);
    const entry = info.words[key & ((1 << WORD_BITS) - 1)];
    return lookup(read(entry, true), key >>> WORD_BITS, info.size);
  }
  function add(key, hits) {
    assert(!Object.hasOwn(groups, key));
    const ids = [];
    for (const id of hits instanceof DenseIds ? hits.positions() : hits) {
      const n = Math.floor(id / PAGE);
      if (loaded !== n) {
        page = read(info.pages[n]);
        loaded = n;
      }
      papers[id] ??= citationAt(page, id, venues);
      ids.push(id);
      if (ids.length === 16) break;
    }
    groups[key] = [hits.length, ids];
  }
  for (const [term] of bilingualGroups()) add('@alias:' + term, positions('@alias:' + term));
  const coli = positions('@coli');
  add('@coli', coli);
  const contains = coli instanceof DenseIds ? coli : new Set(coli);
  for (const product of ['@panthenol', '@d-panthenol']) {
    const ids = positions(product);
    add(product, ids);
    const both = new DenseIds(info.size);
    for (const id of ids instanceof DenseIds ? ids.positions() : ids) {
      if (contains.has(id)) both.add(id);
    }
    add('@coli+' + product, both);
  }
  return { format: 1, base: manifest.hash, size: info.size, groups, papers };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../dist/hist/', import.meta.url));
  const opening = historyOpening(edition.manifest, root);
  const bytes = gzipSync(JSON.stringify(opening), { level: 9 });
  const digest = hash('sha256', bytes, 'hex');
  assert(bytes.length <= 250_000);
  const folder = join(process.argv[2] || root, digest.slice(0, 2));
  mkdirSync(folder, { recursive: true });
  const path = join(folder, digest + '.bin');
  try { writeFileSync(path, bytes, { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    assert(readFileSync(path).equals(bytes));
  }
  console.log(JSON.stringify({ hash: digest, bytes: bytes.length }));
}
