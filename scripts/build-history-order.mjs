// Optional read-order hints for a fixed archive edition. Source files are
// the public current and earlier snapshots, never a reader's local library.
// Run once when preparing an edition, not on every daily rotation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cleanDoi, isRetracted, paperPmcid, publicationNotice } from '../dist/core.js';
import { parseEarlierPapers } from '../dist/earlier-papers.js';
import { ID_BITS, identifierKey } from '../dist/history-codec.js';
import edition from '../dist/history-info.js';
import { searchIdentifier } from '../dist/reader.js';
import { indexSource } from './build-history-opening.mjs';

const category = value => /^[1-9]\d{4,11}$/.test(value) ? 'pmid' : searchIdentifier(value)?.kind;

export function publicIdentifiers(papers) {
  const seen = new Set(), ids = new Set();
  for (const p of papers) {
    const values = [p.pmid || (p.source === 'MED' && p.sourceId), paperPmcid(p), cleanDoi(p.doi)];
    const blocked = isRetracted(p) || publicationNotice(p);
    for (const value of values) {
      if (!value || !category(value)) continue;
      if (seen.has(value) || blocked) ids.delete(value);
      else ids.add(value);
      seen.add(value);
    }
  }
  return [...ids];
}

// A short posting key can select a different paper. Check every candidate
// against the complete canonical identifier and exclude secondary PMC links.
export function missingIdentifiers(values, archive, guide) {
  const keys = values.map(value => {
    const kind = category(value);
    assert(kind && (kind === 'pmid' || searchIdentifier(value).value === value));
    return { value, kind, key: identifierKey(kind, value) };
  });
  const present = new Set(), checks = [];
  if (guide) {
    const wanted = new Set(keys.filter(k => k.kind === 'pmcid').map(k => k.value));
    for (const part of archive.read(guide).parts) {
      for (const [n] of archive.read(part)) if (wanted.has('PMC' + n)) present.add('PMC' + n);
    }
  }
  const part = key => key & ((1 << ID_BITS) - 1);
  for (const item of keys.sort((a, b) => part(a.key) - part(b.key))) {
    for (const pos of archive.identifierPositions(item.key)) checks.push({ pos, item });
  }
  for (const { pos, item } of checks.sort((a, b) => a.pos - b.pos)) {
    if (archive.paper(pos)[item.kind] === item.value) present.add(item.value);
  }
  return values.filter(id => !present.has(id)).sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = name => JSON.parse(readFileSync(new URL('../dist/' + name, import.meta.url)));
  const publicPapers = read('library.json').papers.concat(parseEarlierPapers(read('earlier-papers.json')));
  const archive = indexSource(edition.manifest, fileURLToPath(new URL('../dist/hist/', import.meta.url)));
  const ids = missingIdentifiers(publicIdentifiers(publicPapers), archive, edition.pmcGuide);
  assert(ids.length > 0 && ids.length <= 3000);
  console.log(JSON.stringify({ base: edition.manifest.hash, ids }));
}
