// Reuse public Europe PMC pages without rewriting the base edition. All
// inputs except the final encoded module stay outside the published tree.
// Arguments: lite page directory, checked preprint links, PubMed summaries
// (MED-shaped, with complete dates and negative review flags),
// output module. Links are {ppr,doi,med:[PMID],warning,others} from Europe
// PMC core commentCorrectionList ("Preprint of"). Omit uncertain records.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { convertCatalogRow } from './catalog-row.mjs';
import { cleanDoi, plainText } from '../dist/core.js';
import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import { EXTENSION_PUBMED, catalogCitation, decodeBylines, decodeCatalog, decodeCatalogExtension, titleKey, unpackRow, workKeys } from '../dist/library-catalog.js';
import pack from '../dist/catalog-pack.js';
import bylines from '../dist/catalog-authors.js';

const [pages, relations, articles, dest] = process.argv.slice(2);
if (!dest) throw Error('Expected public pages, checked links, MED records and destination');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const links = new Map(read(relations).map(r => [r.ppr, r]));
const linked = new Set();
const rows = [], ids = new Set(), titles = new Set(), versions = new Set(), byAuthor = new Map();
const stats = { replaced: 0, known: 0, uncertain: 0, similar: 0 };
const byline = name => String(name || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const words = p => new Set(titleKey(p.title).split(' ').filter(t => t.length > 2));
const compact = p => titleKey(p.title).replaceAll(' ', '');
const versionKey = p => p.source === 'PPR' && p.doi ? p.doi.replace(/[./-]v\d+$/iu, '') : '';
function reserve(p) {
  for (const key of workKeys(p)) ids.add(key);
  if (cleanDoi(p.publishedDoi)) ids.add('d:' + cleanDoi(p.publishedDoi));
  titles.add(compact(p));
  if (versionKey(p)) versions.add(versionKey(p));
  const key = byline(p.authors);
  if (key.length < 6) return;
  if (!byAuthor.has(key)) byAuthor.set(key, []);
  byAuthor.get(key).push({ preprint: p.source === 'PPR' || p.publicationType === 'preprint', terms: words(p) });
}
function confirmedLink(p) {
  const entry = links.get(p.sourceId);
  if (entry && entry.doi === p.doi && entry.warning === false && !entry.others && Array.isArray(entry.med)
    && entry.med.length <= 1 && entry.med.every(id => /^[1-9]\d{0,11}$/.test(id))) return entry.med;
  return null;
}
const library = read('dist/library.json'), discovery = read('dist/discovery.json');
const base = await decodeCatalog(pack), authors = await decodeBylines(bylines, base);
for (const p of [...library.papers, ...read('dist/earlier-papers.json').papers, ...discovery.items,
  ...catalogCrossref(library.crossrefSupplement), ...catalogHistoryView(discovery)]) reserve(p);
for (const [i, row] of base.entries()) {
  const p = unpackRow(row, authors[i]);
  reserve(p);
  if (p.source === 'PPR') {
    for (const pmid of confirmedLink(p) || []) ids.add('p:' + pmid);
    const ref = links.get(p.sourceId);
    if (ref?.doi === p.doi && !ref.warning && ref.published?.length === 1 && cleanDoi(ref.published[0])) {
      ids.add('d:' + cleanDoi(ref.published[0]));
    }
  }
}

// A near match alone is not identity evidence. Hold a new ambiguous candidate
// out for review rather than combining its identifiers or changing old records.
function possibleRevision(p) {
  const others = byAuthor.get(byline(p.authors));
  if (!others) return false;
  const terms = words(p);
  return others.some(other => {
    if (!other.preprint && p.source !== 'PPR') return false;
    let n = 0;
    for (const t of terms) if (other.terms.has(t)) n++;
    return n >= 4 && 2 * n >= 0.7 * (terms.size + other.terms.size);
  });
}

function prepare(raw) {
  if (!['MED', 'PMC', 'PPR', 'AGR', 'ETH'].includes(raw.source) || raw.isRetracted === true || raw.retracted === 'Y') return;
  const row = convertCatalogRow(raw, 'europepmc');
  if (!row || /\b(?:withdrawn|retracted|expression of concern|conference|symposium)\b/iu.test(row[0])) return;
  const name = typeof raw.authorString === 'string'
    ? plainText(raw.authorString).normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim() : '';
  row.push(name.length <= 6000 && !/[<>@]|https?:|www\.|orcid\.org/iu.test(name) ? name : '');
  const p = unpackRow(row);
  if (raw.id !== p.sourceId || !catalogCitation(p)?.url.startsWith('https://')) return;
  return row;
}
function accept(row) {
  const p = unpackRow(row);
  if (workKeys(p).some(k => ids.has(k)) || titles.has(compact(p)) || versions.has(versionKey(p))) {
    stats.known++;
    return false;
  }
  if (possibleRevision(p)) { stats.similar++; return false; }
  reserve(p);
  rows.push(row);
  return true;
}

const preprints = [], others = [];
for (const file of readdirSync(pages).sort()) {
  if (!/^(?:metabolic|synthetic|microbial|bioai|food)-\d+\.json$/.test(file)) continue;
  for (const raw of read(join(pages, file)).resultList.result) {
    const row = prepare(raw);
    if (!row) continue;
    if (raw.source === 'PPR') preprints.push(row);
    else if (raw.source === 'MED') accept(row);
    else others.push(row);
  }
}
const pending = [];
for (const row of preprints) {
  const p = unpackRow(row);
  if (workKeys(p).some(k => ids.has(k)) || titles.has(compact(p))) continue;
  const med = confirmedLink(p);
  if (!med) { stats.uncertain++; continue; }
  if (med.length) linked.add(med[0]);
  else pending.push(row);
}
for (const raw of read(articles)) {
  if (raw.source !== 'MED' || raw.pmid !== raw.id || !linked.has(raw.id) || raw.unsafe !== false
    || !/^\d{4}-\d{2}-\d{2}$/.test(raw.firstPublicationDate) || !/journal article/i.test(raw.pubType)) continue;
  const row = prepare(raw);
  if (!row) continue;
  row[6] = EXTENSION_PUBMED;
  if (accept(row)) stats.replaced++;
}
others.forEach(accept);
pending.sort((a, b) => b[4].localeCompare(a[4])).forEach(accept);
rows.sort((a, b) => a[7].localeCompare(b[7], 'en') || a[1].localeCompare(b[1], 'en') || a[0].localeCompare(b[0], 'en'));
if (!rows.length) throw Error('No additional citations');
const columns = rows[0].map((_, j) => rows.map(r => r[j]));
const payload = gzipSync(JSON.stringify({ version: 1, count: rows.length, columns }), { level: 9 }).toString('base64');
if (JSON.stringify(await decodeCatalogExtension(payload)) !== JSON.stringify(rows)) throw Error('Column mismatch');
console.log({ ...stats, links: linked.size, added: rows.length, withAuthors: rows.filter(r => r[9]).length, bytes: payload.length });
if (!process.argv.includes('--measure')) {
  const lines = payload.match(/.{1,8192}/g).map(part => "  '" + part + "',");
  writeFileSync(dest, '// Public Europe PMC and PubMed citations. Generated by scripts/build-catalog-extension.mjs.\nexport default [\n' +
    lines.join('\n') + "\n].join('');\n");
}
