// Audit the actual downloadable files, independently of the builder's
// counters and temporary spools. The fingerprint of a title is only used
// to lower the reported bound, never to merge citations.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE, WORD_BITS, ID_BITS, fingerprint, identifierKey, words, citationAt } from '../dist/history-codec.js';
import { catalogCitation, titleKey } from '../dist/library-catalog.js';
import { validPublicationDate, publicationNotice } from '../dist/core.js';

function duplicates(values) {
  values.sort();
  let count = 0;
  for (let i = 1; i < values.length; i++) if (values[i] && values[i] === values[i - 1]) count++;
  return count;
}
function digest(text) {
  return hash('sha256', text, 'buffer').readBigUInt64BE() || 1n;
}

// Read the on-disk byte stream directly. Every identifier route and one
// complete, independently selected title word must reach each row number.
function auditBucket(data, bin, bits, size, visit, identifiers) {
  let offset = 0, key = 0, first = true;
  function integer() {
    let value = 0, scale = 1;
    while (scale <= 2 ** 28 && offset < data.length) {
      const b = data[offset++];
      value += (b % 128) * scale;
      if (b < 128) return value;
      scale *= 128;
    }
    throw Error('Incomplete posting');
  }
  while (offset < data.length) {
    const delta = integer();
    assert(identifiers || delta || first);
    first = false;
    key += delta;
    const route = key * 2 ** bits + bin;
    assert(route < 2 ** (identifiers ? 27 : 32));
    if (identifiers) {
      const position = data.readUIntLE(offset, 3);
      offset += 3;
      assert(position < size);
      visit(position, route);
    } else {
      const length = integer();
      assert(length && length <= size);
      let position = 0;
      for (let i = 0; i < length; i++) {
        const step = integer();
        assert(step || !i);
        position += step;
        assert(position < size);
        visit(position, route);
      }
    }
  }
}

export function verifyHistory(manifest, directory, { published = false } = {}) {
  const files = new Set();
  let bytes = 0;
  function read(entry, binary = false) {
    assert(/^[0-9a-f]{64}$/.test(entry.hash) && entry.bytes > 0 && entry.bytes <= 8000000);
    const buffer = readFileSync(join(directory, published ? entry.hash.slice(0, 2) : '', entry.hash + '.bin'));
    assert.equal(buffer.length, entry.bytes);
    assert.equal(hash('sha256', buffer, 'hex'), entry.hash);
    if (!files.has(entry.hash)) bytes += buffer.length;
    files.add(entry.hash);
    const data = gunzipSync(buffer, { maxOutputLength: 16000000 });
    return binary ? data : JSON.parse(data);
  }
  const info = read(manifest);
  const { size, pages, identifiers } = info;
  assert.equal(info.format, 1);
  assert(Number.isSafeInteger(size) && size > 0 && size <= 2 ** 24);
  assert.equal(pages.length, Math.ceil(size / PAGE));
  assert.equal(identifiers.length, 2 ** ID_BITS);
  assert.equal(info.words.length, 2 ** WORD_BITS);
  const venues = read(info.venues);
  const titles = new BigUint64Array(size), dois = new BigUint64Array(size);
  const med = new Float64Array(size), pmc = new Float64Array(size);
  const expected = Array.from({ length: 3 }, () => new Uint32Array(size));
  const wordKey = new Uint32Array(size), wanted = new Uint8Array(size);
  let position = 0, prior = Infinity, byYear = 0, routes = 0;
  for (const entry of pages) {
    const data = read(entry);
    assert([6, 7].includes(data.length));
    const n = Math.min(PAGE, size - position);
    assert(data.slice(0, 6).every(col => Array.isArray(col) && col.length === n));
    assert.equal(entry.newest, data[4][0]);
    assert.equal(entry.oldest, data[4][n - 1]);
    for (let i = 0; i < n; i++, position++) {
      const p = citationAt(data, position, venues), date = data[4][i];
      assert(date <= prior && date >= 19000000);
      prior = date;
      if (p.publishedAt === p.year) byYear++;
      else assert(validPublicationDate(p.publishedAt));
      const c = catalogCitation(p);
      assert(c && c.title === p.title && (c.pmid || null) === p.pmid && (!p.doi || c.doi === p.doi) &&
        !publicationNotice(p)?.withdrawn, 'Unusable citation at ' + position);
      const tokens = words(p.title);
      assert(tokens.length);
      wordKey[position] = fingerprint(tokens.reduce((a, b) => b.length > a.length ? b : a));
      wanted[position] = 8;
      titles[position] = digest(titleKey(p.title).replaceAll(' ', ''));
      if (p.doi) dois[position] = digest(p.doi);
      if (p.pmid) med[position] = Number(p.pmid);
      if (p.pmcid) pmc[position] = Number(p.pmcid.slice(3));
      for (const [j, field] of ['pmid', 'pmcid', 'doi'].entries()) {
        if (!p[field]) continue;
        expected[j][position] = identifierKey(field, p[field]);
        wanted[position] |= 1 << j;
        routes++;
      }
      assert(wanted[position] !== 8);
    }
  }
  assert.equal(size, position);
  assert.equal(pages[0].newest, info.firstDate);
  assert.equal(prior, info.lastDate);
  const repeatTitles = duplicates(titles);
  assert.equal(duplicates(med), 0, 'Duplicate PMID');
  assert.equal(duplicates(pmc), 0, 'Duplicate PMCID');
  assert.equal(duplicates(dois), 0, 'Duplicate DOI or conflicting digest');
  function visitId(row, route) {
    for (let j = 0; j < 3; j++) {
      if ((wanted[row] & (1 << j)) && expected[j][row] === route) {
        wanted[row] ^= 1 << j;
        return;
      }
    }
    throw Error('Unexpected identifier posting at ' + row);
  }
  function visitWord(row, route) {
    if (wordKey[row] === route) wanted[row] &= 7;
  }
  identifiers.forEach((entry, i) => auditBucket(read(entry, true), i, ID_BITS, size, visitId, true));
  info.words.forEach((entry, i) => auditBucket(read(entry, true), i, WORD_BITS, size, visitWord, false));
  const missing = wanted.findIndex(flags => flags !== 0);
  assert.equal(missing, -1, 'Unreachable citation at ' + missing);
  return { size, repeatTitles, lowerBound: size - repeatTitles, byYear, routes, files: files.size, bytes,
    newest: info.firstDate, oldest: info.lastDate };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { default: edition } = await import('../dist/history-info.js');
  assert(edition, 'No history edition in this build');
  const audit = verifyHistory(edition.manifest, fileURLToPath(new URL('../dist/history/', import.meta.url)), { published: true });
  assert.equal(audit.size, edition.size);
  console.log(audit);
}
