// Offline only. Recheck the reviewed subset against NCBI's original file
// and the exact archived edition before publishing any lookup blocks.
// Each TSV row starts with zero-based position, PMID, numeric PMC ID, DOI.
// Screening excludes existing identifiers, ambiguous or non-live links,
// publication warnings, and conflicting years or journal identities.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGunzip } from 'node:zlib';
import { isRetracted, publicationNotice, validPublicationDate } from '../dist/core.js';
import { identifierKey } from '../dist/history-codec.js';
import { journalIssn } from '../dist/journal-key.js';
import edition from '../dist/history-info.js';
import { indexSource, publish } from './build-history-opening.mjs';

const source = 'https://ftp.ncbi.nlm.nih.gov/pub/pmc/PMC-ids.csv.gz';
const header = 'Journal Title,ISSN,eISSN,Year,Volume,Issue,Page,DOI,PMCID,PMID,Manuscript Id,Release Date';

function columns(line) {
  if (!line.includes('"')) return line.split(',');
  // Quoted commas and doubled quotes are legal. Reject malformed records.
  const fields = [], cell = /(?:"((?:[^"]|"")*)"|([^",]*))(?:,|$)/y;
  let start = 0;
  while (start < line.length) {
    const match = cell.exec(line);
    assert(match && cell.lastIndex > start, 'Invalid PMC identifier row');
    fields.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'));
    start = cell.lastIndex;
  }
  if (line.endsWith(',')) fields.push('');
  return fields;
}

export function pmcSelection(lines, archive) {
  const records = new Map(), pmids = new Map(), dois = new Map(), missingIssn = new Map();
  let last = -1;
  for (const line of lines) {
    const [index, pmid, pc, doi] = line.split('\t');
    assert(/^(?:0|[1-9]\d*)$/.test(index) && +index > last && +index < archive.size);
    assert(/^[1-9]\d{0,11}$/.test(pc) && /^[1-9]\d{0,11}$/.test(pmid));
    assert(/^10\.[0-9]{4,9}\/[!-~]{1,224}$/.test(doi));
    const pmcid = 'PMC' + pc;
    assert(!records.has(pmcid) && !pmids.has(pmid) && !dois.has(doi), 'Ambiguous identifier');
    last = +index;
    const paper = archive.paper(last);
    assert(!paper.pmcid && paper.pmid === pmid && paper.doi === doi);
    assert(paper.provider === 'europepmc' && paper.source === 'MED' && paper.sourceId === pmid);
    assert(!publicationNotice(paper) && !isRetracted(paper) && validPublicationDate(paper.publishedAt));
    assert(!publicationNotice({ ...paper, pmcid }));
    assert(!/^\s*[[\(]?\s*(?:correction|retraction|erratum|retracted|withdrawn|errata|corrigendum|expression of concern|publisher correction|author correction)\b/i.test(paper.title));
    if (!paper.issn) missingIssn.set(paper.journal, new Set());
    records.set(pmcid, { row: [+pc, last, +pmid, doi], year: paper.year, journal: paper.journal,
      issn: paper.issn || '', verified: false });
    pmids.set(pmid, last);
    dois.set(doi, last);
  }
  assert(records.size > 0);
  // Check the entire base, including records outside the supplied subset.
  for (let i = 0; i < archive.size; i++) {
    const paper = archive.paper(i);
    assert(!records.has(paper.pmcid), 'PMC ID already present');
    if (pmids.has(paper.pmid)) assert.equal(pmids.get(paper.pmid), i);
    if (dois.has(paper.doi)) assert.equal(dois.get(paper.doi), i);
    if (paper.issn) missingIssn.get(paper.journal)?.add(paper.issn);
  }
  const matchedSerials = new Map();
  return {
    check(line) {
      const fields = columns(line);
      assert.equal(fields.length, 12);
      const [journal, print, online, year, , , , raw, pmcid, pmid, , release] = fields;
      const entry = records.get(pmcid), doi = raw.trim().toLowerCase();
      if (!entry && !pmids.has(pmid) && !dois.has(doi)) return;
      assert(entry && !entry.verified && release === 'live', 'Missing, duplicate or restricted mapping');
      assert(String(entry.row[2]) === pmid && entry.row[3] === doi && entry.year === year);
      const serials = [print, online].map(journalIssn).filter(Boolean);
      const overlaps = ids => ids.split(',').some(id => serials.includes(id));
      if (entry.issn) assert(overlaps(entry.issn), 'Journal mismatch');
      else {
        const known = missingIssn.get(journal);
        assert(entry.journal === journal && known?.size && [...known].every(overlaps), 'Journal mismatch');
        const identity = serials.sort().join(',');
        if (matchedSerials.has(journal)) assert.equal(matchedSerials.get(journal), identity);
        matchedSerials.set(journal, identity);
      }
      entry.verified = true;
    },
    finish() {
      const parts = Array.from({ length: 64 }, () => []);
      for (const [key, entry] of records) {
        assert(entry.verified, 'Missing source for ' + key);
        parts[identifierKey('pmcid', key) % parts.length].push(entry.row);
      }
      return parts.map(part => part.sort((a, b) => a[0] - b[0]));
    },
  };
}

// node scripts/build-history-pmc.mjs reviewed.tsv PMC-ids.csv.gz YYYY-MM-DD [output]
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../dist/hist/', import.meta.url));
  const [, , vetted, ncbi, date, output = root] = process.argv;
  assert(validPublicationDate(date));
  const archive = indexSource(edition.manifest, root);
  const selection = pmcSelection(readFileSync(vetted, 'utf8').trimEnd().split(/\r?\n/), archive);
  const digest = createHash('sha256');
  await pipeline(createReadStream(ncbi), async function* (chunks) {
    for await (const chunk of chunks) { digest.update(chunk); yield chunk; }
  }, createGunzip(), async stream => {
    let first = true;
    for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
      if (first) { assert.equal(line, header); first = false; }
      else selection.check(line);
    }
  });
  const parts = selection.finish().map(rows => ({ ...publish(rows, output), count: rows.length }));
  const count = parts.reduce((n, p) => n + p.count, 0);
  const guide = { format: 1, base: edition.manifest.hash, source, date, sha256: digest.digest('hex'), count, parts };
  console.log(JSON.stringify({ pmcGuide: publish(guide, output), count, bytes: parts.reduce((n, p) => n + p.bytes, 0) }));
}
