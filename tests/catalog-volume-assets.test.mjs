import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import manifest from '../dist/catalog-volume-info.js';
import journals from '../dist/catalog-directory-info.js';
import nlm from '../dist/catalog-nlm-info.js';
import { catalogEdition, journalCoverage } from '../dist/journal-directory.js';
import { volumeLibrary } from '../dist/catalog-volumes.js';

test('public library ships exactly the verified data blocks referenced by the reader', () => {
  const base = new URL('../dist/volumes/', import.meta.url);
  const archive = volumeLibrary(manifest);
  assert(archive.count >= 540000);
  assert(journals.contributions >= 100 && journals.contributions <= journals.count);
  assert(journals.publishers >= 100 && journals.publishers <= journals.count);
  assert(nlm.count >= 30000);
  assert(journals.issue.total >= 598520 && journals.issue.total >= archive.count);
  assert.equal(catalogEdition, journals.issue.total.toLocaleString('en-US') + ' 篇 · ' + journals.through);
  assert.equal(journals.issue.counts.length, journals.contributions);
  const distinct = new Set();
  for (const [name, count] of journals.issue.counts) {
    assert(Number.isSafeInteger(count) && count > 0);
    assert.equal(journalCoverage(name), '总库 ' + count.toLocaleString('en-US') + ' 篇（' + journals.through + '）');
    distinct.add(name.normalize('NFKC').toLowerCase().trim());
  }
  assert.equal(distinct.size, journals.contributions);
  assert.equal(journalCoverage('unknown-venue'), '');
  const expected = new Set();
  assert.equal(manifest.fallback.version, '0.2.147');
  assert.equal(volumeLibrary(manifest.fallback).count, 33182);
  for (const block of [journals, nlm, ...[...manifest.blocks, ...manifest.fallback.blocks].flatMap(b => [b.entries, b.authors])]) {
    assert.match(block.hash, /^[a-f0-9]{64}$/);
    const file = block.hash + '.bin';
    assert(!expected.has(file), 'reused block ' + file);
    expected.add(file);
    const raw = readFileSync(new URL(file, base));
    assert.equal(raw.length, block.bytes, file);
    assert.equal(raw.readUInt16BE(0), 0x1f8b, file);
    assert.equal(createHash('sha256').update(raw).digest('hex'), block.hash, file);
  }
  assert.deepEqual(readdirSync(base).sort(), [...expected].sort());
});
