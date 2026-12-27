// Match publisher disclosures to the public NLM directory offline. Name-only
// resolution requires a unique normalized full name or MedAbbr across NLM.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { nlmJournals } from '../dist/journal-directory.js';
import nlm from '../dist/catalog-nlm-info.js';
import { publicationKey, journalIssn } from '../dist/journal-key.js';
import { validPublicationDate } from '../dist/core.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const data = JSON.parse(read('config/journal-disclosures.json'));
const raw = read('dist/volumes/' + nlm.hash + '.bin');
assert.equal(createHash('sha256').update(raw).digest('hex'), nlm.hash);
const list = nlmJournals(JSON.parse(gunzipSync(raw)), nlm.count);
const byId = new Map(list.map(row => [row.code, row]));
const names = new Map();
function register(value, id) {
  const k = publicationKey(value);
  if (k) names.set(k, names.has(k) && names.get(k) !== id ? null : id);
}
for (const j of list) {
  register(j.name, j.code);
  register(j.short, j.code);
}
for (const [id, [aliases]] of Object.entries(data.journals)) for (const a of aliases) register(a, id);

const refs = new Map(), rows = [], sources = [];
function reference(code) {
  if (refs.has(code)) return refs.get(code);
  assert(Object.hasOwn(data.sources, code));
  const ref = data.sources[code];
  const [origin, year, href, , checkedAt = data.asOf] = ref;
  assert(validPublicationDate(checkedAt), 'Invalid disclosure date ' + code);
  assert(origin && Number.isInteger(year) && (year === 0 || (year >= 2000 && year <= +checkedAt.slice(0, 4))));
  const link = new URL(href);
  assert(link.protocol === 'https:' && !link.username && !link.password);
  refs.set(code, sources.length);
  sources.push(ref);
  return refs.get(code);
}
for (const [id, [aliases, jif, cas]] of Object.entries(data.journals)) {
  const j = byId.get(id);
  assert(j && (jif || cas), 'Unknown serial or empty evidence ' + id);
  const labels = [j.short, j.name, ...aliases];
  const safeNames = [...new Set(labels.map(publicationKey).filter(k => names.get(k) === id))];
  const numbers = j.issns.map(journalIssn);
  assert(safeNames.length && numbers.every(Boolean), 'Unresolved ' + id);
  if (jif) {
    const [score, quartile] = jif;
    assert(/^\d{1,3}\.\d{1,3}$/.test(score) && (!quartile || /^Q[1-4]$/.test(quartile)));
  }
  if (cas) assert(Number.isInteger(cas[0]) && cas[0] >= 1 && cas[0] <= 4);
  rows.push([id, j.short, j.name, numbers, safeNames,
    jif && [jif[0], jif[1], reference(jif[2]), jif[3]],
    cas && [cas[0], cas[1], reference(cas[2])]]);
}
const output = '// Matched publisher statements. See scripts/build-journal-disclosures.mjs.\n' +
  'export default ' + JSON.stringify({ asOf: data.asOf, sources, rows }) + ';\n';
const path = 'dist/journal-facts.js';
if (process.argv.includes('--check')) assert.equal(read(path).toString().replaceAll('\r\n', '\n'), output);
else writeFileSync(new URL('../' + path, import.meta.url), output);
console.log({ size: Buffer.byteLength(output), journals: rows.length, sources: sources.length });
