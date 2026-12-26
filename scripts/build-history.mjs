// Stream pre-screened MED metadata in descending date order. Temporary
// postings are split by key so the build never needs a full in-memory index.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { PAGE, WORD_BITS, ID_BITS, fingerprint, words, identifierKey, evidenceText } from '../dist/history-codec.js';
import { productName, bilingualGroups, compoundText } from '../dist/search-terms.js';
import { coliName } from '../dist/reader.js';

const specific = productName('D-panthenol').match;
const family = productName('panthenol').match;
const aliases = new Map();
for (const group of bilingualGroups()) for (const term of group) {
  const tokens = words(term);
  if (!aliases.has(tokens[0])) aliases.set(tokens[0], []);
  aliases.get(tokens[0]).push({ tokens, term, key: fingerprint('@alias:' + group[0]) });
}

function titlePostings(title) {
  const tokens = words(title);
  const keys = new Set(tokens.map(fingerprint));
  for (let i = 0; i < tokens.length; i++) {
    const variants = aliases.get(tokens[i]);
    if (!variants) continue;
    for (const v of variants) {
      if (v.tokens.every((token, j) => tokens[i + j] === token) &&
        (!['亮氨酸', '丙氨酸', '丝氨酸'].includes(v.term) || compoundText(title, v.term))) keys.add(v.key);
    }
  }
  return keys;
}

const stride = 2 ** 24;
const lanes = 128;
const laneBits = 7;
function spool(folder, bits) {
  // Each temporary pair fits exactly in a Number after removing the
  // partition bits. Fixed-size numeric buffers bound allocation and I/O.
  const buffers = Array.from({ length: lanes }, () => new Float64Array(8192));
  const used = new Uint32Array(lanes);
  function flush(i) {
    if (used[i]) appendFileSync(join(folder, String(i)), new Uint8Array(buffers[i].buffer, 0, used[i] * 8));
    used[i] = 0;
  }
  return {
    add(key, id) {
      const i = key & (lanes - 1);
      const slot = (key & ((1 << bits) - 1)) >>> laneBits;
      const prefix = slot * 2 ** (32 - bits) + (key >>> bits);
      buffers[i][used[i]++] = prefix * stride + id;
      if (used[i] === buffers[i].length) flush(i);
    },
    finish(write, identifier) {
      const entries = [];
      for (let i = 0; i < lanes; i++) {
        flush(i);
        const file = join(folder, String(i));
        const data = existsSync(file) ? readFileSync(file) : Buffer.alloc(0);
        const pairs = new Float64Array(data.buffer, data.byteOffset, data.byteLength / 8).sort();
        let start = 0;
        for (let bin = i; bin < (1 << bits); bin += lanes) {
          const offset = (bin >>> laneBits) * 2 ** (32 - bits);
          const upper = (offset + 2 ** (32 - bits)) * stride;
          let end = start;
          while (end < pairs.length && pairs[end] < upper) end++;
          entries[bin] = write(encode(pairs.subarray(start, end), offset, identifier));
          start = end;
        }
        assert.equal(start, pairs.length);
      }
      return entries;
    },
  };
}

function encode(pairs, previous, identifier) {
  const out = Buffer.allocUnsafe(pairs.length * 10);
  let used = 0;
  function integer(n) {
    while (n >= 128) { out[used++] = (n & 127) | 128; n >>>= 7; }
    out[used++] = n;
  }
  for (let i = 0; i < pairs.length;) {
    const key = Math.floor(pairs[i] / stride);
    integer(key - previous);
    previous = key;
    if (identifier) {
      out.writeUIntLE(pairs[i++] % stride, used, 3);
      used += 3;
      continue;
    }
    let end = i + 1, last = 0;
    while (end < pairs.length && pairs[end] < (key + 1) * stride) end++;
    integer(end - i);
    while (i < end) {
      const row = pairs[i++] % stride;
      integer(row - last);
      last = row;
    }
  }
  return out.subarray(0, used);
}

export async function buildHistory(rows, output, scratch, progress = () => {}) {
  mkdirSync(output, { recursive: true });
  mkdirSync(scratch);
  const spools = [WORD_BITS, ID_BITS].map((bits, i) => {
    const dir = join(scratch, String(i));
    mkdirSync(dir);
    return spool(dir, bits);
  });
  const [word, identifier] = spools;
  let empty;
  function write(data) {
    if (!data.length && empty) return empty;
    const bytes = gzipSync(data, { level: 7 });
    assert(bytes.length <= 8000000 && data.length <= 16000000);
    const digest = hash('sha256', bytes, 'hex');
    const path = join(output, digest + '.bin');
    if (!existsSync(path)) writeFileSync(path, bytes);
    else assert.equal(hash('sha256', readFileSync(path), 'hex'), digest);
    const entry = { hash: digest, bytes: bytes.length };
    if (!data.length) empty = entry;
    return entry;
  }
  const pack = data => write(JSON.stringify(data));
  const names = [], venues = new Map(), pages = [];
  let size = 0, lastDate = Infinity, firstDate;
  let columns = Array.from({ length: 6 }, () => []);
  let exceptions = {};
  function page() {
    if (!columns[0].length) return;
    const payload = Object.keys(exceptions).length ? [...columns, exceptions] : columns;
    pages.push({ ...pack(payload), newest: columns[4][0], oldest: columns[4].at(-1) });
    columns = columns.map(() => []);
    exceptions = {};
  }
  for await (const [pmid, pmc, doi, title, date, journal, issn, extra] of rows) {
    assert(size < stride && date <= lastDate && date >= 19000000 && (pmid > 0 || (extra && (doi || pmc))) && typeof journal === 'string' && title);
    if (extra) {
      assert(Array.isArray(extra) && extra.length === 4 && Array.isArray(extra[3]));
      exceptions[size % PAGE] = extra;
    }
    firstDate ??= date;
    lastDate = date;
    const key = journal + '\0' + issn;
    if (!venues.has(key)) { venues.set(key, names.length); names.push([journal, issn]); }
    const row = [pmid, pmc || 0, doi || '', title, date, venues.get(key)];
    for (let i = 0; i < row.length; i++) columns[i].push(row[i]);
    const keys = titlePostings(title);
    for (const field of [title, ...(extra?.[3] || [])]) {
      const normalized = evidenceText(field);
      if (specific.test(normalized)) keys.add(fingerprint('@d-panthenol'));
      if (family.test(normalized)) keys.add(fingerprint('@panthenol'));
      if (coliName.test(normalized)) keys.add(fingerprint('@coli'));
    }
    assert(keys.size);
    for (const k of keys) word.add(k, size);
    if (pmid) identifier.add(identifierKey('pmid', pmid), size);
    if (pmc) identifier.add(identifierKey('pmcid', 'PMC' + pmc), size);
    if (doi) identifier.add(identifierKey('doi', doi), size);
    if (++size % PAGE === 0) page();
    if (!(size % 250000)) progress(size);
  }
  page();
  assert(size);
  const info = { format: 1, size, firstDate, lastDate, venues: pack(names), pages,
    words: word.finish(write, false), identifiers: identifier.finish(write, true) };
  return { info, manifest: pack(info) };
}
