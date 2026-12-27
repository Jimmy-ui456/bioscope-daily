import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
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
