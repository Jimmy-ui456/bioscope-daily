// Reproduce a bounded prefix of the existing postings. One public file serves
// all supported spellings. No queries, traffic or reading data are inputs.
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { PAGE, ID_BITS, WORD_BITS, DenseIds, citationAt, fingerprint, lookup } from '../dist/history-codec.js';
import { bilingualGroups } from '../dist/search-terms.js';
import edition from '../dist/history-info.js';

export function indexSource(manifest, directory) {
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
  let loaded, page;
  function positions(term) {
    const key = fingerprint(term);
    const entry = info.words[key & ((1 << WORD_BITS) - 1)];
    return lookup(read(entry, true), key >>> WORD_BITS, info.size);
  }
  function paper(id) {
    const n = Math.floor(id / PAGE);
    if (loaded !== n) {
      page = read(info.pages[n]);
      loaded = n;
    }
    return citationAt(page, id, venues);
  }
  let lastPart, ids;
  function identifierPositions(key) {
    const part = key & ((1 << ID_BITS) - 1);
    if (lastPart !== part) {
      ids = read(info.identifiers[part], true);
      lastPart = part;
    }
    return lookup(ids, key >>> ID_BITS, info.size, true);
  }
  return { positions, identifierPositions, paper, read, size: info.size };
}

export function historyOpening(manifest, directory) {
  const { positions, paper, size } = indexSource(manifest, directory);
  const groups = {}, papers = {};
  function add(key, hits) {
    assert(!Object.hasOwn(groups, key));
    const ids = [];
    for (const id of hits instanceof DenseIds ? hits.positions() : hits) {
      papers[id] ??= paper(id);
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
    const both = new DenseIds(size);
    for (const id of ids instanceof DenseIds ? ids.positions() : ids) {
      if (contains.has(id)) both.add(id);
    }
    add('@coli+' + product, both);
  }
  return { format: 1, base: manifest.hash, size, groups, papers };
}

// Include complete postings only. Balance files by number of groups, then
// by posting count, so a request never singles out an individual name.
export function historyCompacts(manifest, directory) {
  const { positions, paper, size } = indexSource(manifest, directory);
  const keys = bilingualGroups().map(([term]) => '@alias:' + term).concat('@coli', '@panthenol', '@d-panthenol');
  const small = [];
  for (const key of keys) {
    const hits = positions(key);
    if (hits.length && hits.length <= 900) {
      const ids = Array.from(hits instanceof DenseIds ? hits.positions() : hits);
      small.push({ key, ids });
    }
  }
  small.sort((a, b) => b.ids.length - a.ids.length);
  const count = Math.floor(small.length / 4);
  if (!count) return [];
  const bins = Array.from({ length: count }, () => ({ groups: {}, total: 0 }));
  for (const { key, ids } of small) {
    const bin = bins.slice().sort((a, b) =>
      Object.keys(a.groups).length - Object.keys(b.groups).length || a.total - b.total)[0];
    bin.groups[key] = ids;
    bin.total += ids.length;
  }
  // Read each source page once in posting order, including shared records.
  const ids = [...new Set(small.flatMap(item => item.ids))].sort((a, b) => a - b);
  const records = new Map(ids.map(id => [id, paper(id)]));
  return bins.map(({ groups }) => {
    const papers = {};
    for (const group of Object.values(groups)) for (const id of group) papers[id] = records.get(id);
    return { format: 2, base: manifest.hash, size, groups, papers };
  });
}

export function publish(data, directory) {
  const bytes = gzipSync(JSON.stringify(data), { level: 9 });
  const digest = hash('sha256', bytes, 'hex');
  assert(bytes.length <= 250_000);
  const folder = join(directory, digest.slice(0, 2));
  mkdirSync(folder, { recursive: true });
  const path = join(folder, digest + '.bin');
  try { writeFileSync(path, bytes, { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    assert(readFileSync(path).equals(bytes));
  }
  return { hash: digest, bytes: bytes.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../dist/hist/', import.meta.url));
  if (process.argv[2] === '--compact') {
    const entries = historyCompacts(edition.manifest, root).map(data => ({
      ...publish(data, process.argv[3] || root),
      groups: Object.fromEntries(Object.entries(data.groups).map(([key, ids]) => [key, ids.length])),
    }));
    console.log(JSON.stringify(entries));
  } else {
    console.log(JSON.stringify(publish(historyOpening(edition.manifest, root), process.argv[2] || root)));
  }
}
