// Build a compact, immutable metadata edition from public provider responses.
// Raw pages stay outside dist. The updater signs the compressed catalog with
// the rest of the reader. No credentials, queries or abstracts are embedded.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { cleanDoi, canonicalPmcid, plainText, validPublicationDate } from '../dist/core.js';
import { isPlosIssueImage } from '../dist/plos-search.js';
import { CATALOG_SIZE, catalogCitation, titleKey, workKeys, unpackRow } from '../dist/library-catalog.js';

const [primary, secondary, dest] = process.argv.slice(2);
if (!primary || !secondary || !dest) throw Error('Expected two metadata directories and a destination file');
const load = file => JSON.parse(readFileSync(file, 'utf8'));
const clean = s => plainText(String(s ?? '')).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim();
const digits = s => /^[1-9]\d{0,11}$/.test(s || '') ? s : '';
const dateText = values => (values || []).map(v => String(v).padStart(2, '0')).join('-');
// Some journals assign real DOIs to mastheads, covers and similar notices.
const frontMatter = /^(?:(?:issue )?(?:editorial masthead|publication information|editorial board)|(?:outside |inside )?(?:front |back )?cover(?: image)?(?:$|[,:.])|(?:outside|inside) (?:front|back) cover|(?:front|back) matter|table of contents|thank you|acknowledg(?:e)?ments? (?:of|to) reviewers|call for papers|letter to the editor|reply to (?:a |the )?(?:letter|comment)|book review|author correction|publisher correction|withdrawal notice|reviewer acknowledg(?:e)?ment|author index|subject index|journal information|in memoriam|obituary|abstracts of (?:the )?\d+|in this issue|preface|news and views|highlights of (?:the |this )?issue|meet the editor|bioinformatics\.?$|computational biology\.?$|synthetic biology\.?$|food microbiology\.?$)/iu;
const providers = ['europepmc', 'crossref', 'openalex', 'doaj', 'plos'];
const buckets = new Map(), ids = new Set(), titles = new Set();
const stats = { received: 0, invalid: 0, duplicateId: 0, duplicateTitle: 0, accepted: 0, chosen: {} };
function convert(o, provider) {
  let title, doi, pmid, pmcid, date, journal, source = '', key = '';
  if (provider === 'europepmc') {
    if (/retraction|retracted|withdrawn|correction|erratum|corrigendum|editorial|letter|comment|news|biography|interview|expression of concern|obituary/i.test(o.pubType || '')) return;
    ({ title, doi, pmid, pmcid, source, firstPublicationDate: date, journalTitle: journal } = o);
    if (source === 'MED') pmid ||= o.id;
    if (source === 'PMC') pmcid ||= o.id;
    key = o.id === (pmid || pmcid) ? '' : o.id;
  } else if (provider === 'crossref') {
    if (o.type !== 'journal-article') return;
    title = o.title?.[0]; doi = o.DOI;
    date = dateText(o.published?.['date-parts']?.[0]);
    journal = o['container-title']?.[0];
  } else if (provider === 'openalex') {
    if (o.is_retracted) return;
    ({ title, doi, publication_date: date } = o);
    key = o.id?.split('/').pop(); journal = o.primary_location?.source?.display_name;
    pmid = o.ids?.pmid?.split('/').pop();
    pmcid = o.ids?.pmcid?.split('/').pop();
  } else if (provider === 'doaj') {
    const bib = o.bibjson;
    key = o.id; title = bib?.title; date = String(bib?.year || '');
    journal = bib?.journal?.title;
    doi = bib?.identifier?.find(i => i.type === 'doi')?.id;
  } else if (provider === 'plos') {
    doi = o.id; title = o.title; journal = o.journal; date = o.publication_date?.slice(0, 10);
  }
  title = clean(title);
  if (isPlosIssueImage(doi, title) || frontMatter.test(title) || !titleKey(title)) return;
  if (title.length < 18 || title.length > 1250 || /^(?:retracted|retraction|withdrawn|correction|corrigendum|erratum|editorial|contents|addendum|expression of concern)\b/i.test(title)) return;
  if (!date || !/^(?:20[012]\d)(?:-\d\d(?:-\d\d)?)?$/.test(date) || date > '2026-12-21') return;
  if (!validPublicationDate(date)) date = date.slice(0, 4);
  doi = cleanDoi(doi) || '';
  if (doi.length > 350 || /[\p{C}<>"\\]/u.test(doi) || (doi && doi.split('/').some(p => !p || p === '.' || p === '..'))) return;
  pmid = digits(pmid); pmcid = canonicalPmcid(pmcid) || '';
  if (!doi && !pmid && !pmcid) return;
  return [title, doi, pmid, pmcid, date, clean(journal).slice(0, 125), providers.indexOf(provider), source || '', key || ''];
}

function reserve(p) {
  for (const key of workKeys(p)) ids.add(key);
  const title = titleKey(p.title);
  if (title) titles.add(title);
}
for (const file of ['library','earlier-papers','discovery']) {
  const doc = load('dist/' + file + '.json');
  for (const p of doc.papers || doc.items) reserve(p);
}
const raw = new Map();
for (const dir of [primary, secondary]) {
  for (const name of readdirSync(dir).sort((a,b) => a.localeCompare(b,'en',{numeric:true}))) {
    const key = /^([a-z]+)-\d+\.json$/.exec(name)?.[1];
    if (!key) continue;
    const provider = dir === primary ? 'europepmc' : key;
    const page = load(join(dir,name));
    const items = page.resultList?.result || page.message?.items || page.results || page.response?.docs;
    if (!raw.has(key)) raw.set(key, []);
    for (const obj of items) {
      stats.received++;
      const row = convert(obj, provider);
      if (!row || !catalogCitation(unpackRow(row))) { stats.invalid++; continue; }
      raw.get(key).push(row);
    }
  }
}
// Prefer stable PMID records to publisher-only duplicates. Within each
// channel give recent complete citations priority over older results.
for (const key of ['metabolic','synthetic','microbial','bioai','food','openalex','doaj','plos','crossref']) {
  const accepted = [];
  for (const row of (raw.get(key) || []).sort((a,b) => Number(!!b[2]) - Number(!!a[2]) || b[4].localeCompare(a[4]))) {
    const record = unpackRow(row);
    const keys = workKeys(record);
    const title = titleKey(record.title);
    if (keys.some(k => ids.has(k))) { stats.duplicateId++; continue; }
    if (title && titles.has(title)) { stats.duplicateTitle++; continue; }
    reserve(record); accepted.push(row); stats.accepted++;
  }
  if (accepted.length) buckets.set(key, accepted);
}
const rows = [];
for (let i = 0; rows.length < CATALOG_SIZE; i++) {
  let any = false;
  for (const [key, candidates] of buckets) {
    if (!candidates[i]) continue;
    any = true; rows.push(candidates[i]);
    stats.chosen[key] = (stats.chosen[key] || 0) + 1;
    if (rows.length === CATALOG_SIZE) break;
  }
  if (!any) break;
}
rows.sort((a,b) => b[4].localeCompare(a[4]) || (a[0] < b[0] ? -1 : 1));
const bytes = gzipSync(Buffer.from(JSON.stringify(rows)), { level: 9 });
const encoded = bytes.toString('base64');
console.log(JSON.stringify({ ...stats, records: rows.length, compressed: bytes.length, encoded: encoded.length }));
if (rows.length !== CATALOG_SIZE || providers.some((_, i) => !rows.some(row => row[6] === i)) || encoded.length > 7500000) {
  if (!process.argv.includes('--measure')) throw new Error('Catalog incomplete or too large. Previous edition kept.');
} else if (!process.argv.includes('--measure')) {
  const lines = encoded.match(/.{1,8192}/g);
  writeFileSync(dest, '// Public bibliographic metadata. Generated by scripts/build-catalog.mjs.\nexport default [\n' +
    lines.map(s => "  '" + s + "',").join('\n') + "\n].join('');\n");
}
