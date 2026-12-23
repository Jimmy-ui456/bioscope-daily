// Build immutable, data-only volumes from archived public metadata pages.
// Usage: node scripts/build-catalog-volumes.mjs INPUT FRESH_OUTPUT YYYY-MM-DD
// INPUT contains raw/report.json with paged Europe PMC lite responses,
// optional journals/log.json with Crossref works and serials/report.json for ISSN queries.
// No user data, abstracts, links or HTML fragments enter the volumes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { productName } from '../dist/search-terms.js';
import { convertCatalogRow } from './catalog-row.mjs';
import { cleanDoi, plainText, publicationNotice, validPublicationDate } from '../dist/core.js';
import { catalogCitation, decodeCatalog, decodeCatalogExtension, titleKey, unpackRow, workKeys } from '../dist/library-catalog.js';
import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import pack from '../dist/catalog-pack.js';
import extra from '../dist/catalog-extension.js';

const [input, output, through] = process.argv.slice(2);
assert(input && output && validPublicationDate(through) && !existsSync(output), 'Check input, output and date');
const load = file => JSON.parse(readFileSync(file, 'utf8'));
const page = file => JSON.parse(gunzipSync(readFileSync(join(input, file)), { maxOutputLength: 16000000 }));
const raw = load(join(input, 'raw/report.json')).log;
const serials = existsSync(join(input, 'serials/report.json')) ? load(join(input, 'serials/report.json')).log : [];
const journals = existsSync(join(input, 'journals/log.json')) ? load(join(input, 'journals/log.json')) : [];
const library = load('dist/library.json'), discovery = load('dist/discovery.json');
const seen = new Set(), titles = new Set(), accepted = [], channelStats = [], byTopic = [];
const skipped = {}, reserved = new Set(), withheld = new Set();
const status = load(join(input, 'status.json'));
assert(status.source.day === through);
const publicationFlags = ['reinstated', 'withdrawn', 'concern', 'notice'].map(k => [
  k === 'reinstated' ? 'requiresReview' : k, { pmid: new Set(status[k].pmid), doi: new Set(status[k].doi) },
]);
const key = title => titleKey(title).replaceAll(' ', '');
function remember(p) {
  for (const id of workKeys(p)) seen.add(id);
  const related = cleanDoi(p.publishedDoi);
  if (related) seen.add('d:' + related);
  titles.add(key(p.title));
}
for (const p of [...library.papers, ...load('dist/earlier-papers.json').papers, ...discovery.items,
  ...catalogCrossref(library.crossrefSupplement), ...catalogHistoryView(discovery)]) remember(p);
for (const row of [...await decodeCatalog(pack), ...await decodeCatalogExtension(extra)]) remember(unpackRow(row));

const cleanName = text => {
  const s = plainText(String(text || '')).normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim();
  return s.length <= 6000 && !/[<>@]|https?:|www\.|orcid\.org/iu.test(s) ? s : '';
};
let candidates = 0;
const reject = reason => { skipped[reason] = (skipped[reason] || 0) + 1; return false; };
function consider(item, journal, { provider = journal ? 'crossref' : 'europepmc', verified = false, term = '', peer = '' } = {}) {
  candidates++;
  const fromPublisher = provider !== 'europepmc';
  if (provider === 'crossref') {
    if (item.type !== 'journal-article' || (journal && !item.ISSN?.some(id => journal.aliases.includes(id)))
      || item['update-to']?.length) return reject('unconfirmed');
  } else if (provider === 'doaj') {
    if (!/^[0-9a-f]{32}$/.test(item.id) || seen.has('doaj:' + item.id)) return reject('unconfirmed');
  } else {
    if (item.source !== 'MED' || !/^[1-9]\d{0,11}$/.test(item.id)
      || (item.pmid && item.id !== item.pmid)) return reject('notMedline');
    if (item.isRetracted === 'Y' || item.isRetracted === true) return reject('withdrawn');
    if (!verified && reserved.has(item.id)) return reject('reviewed');
    if (seen.has('p:' + item.id)) return reject('pmid');
  }
  const row = convertCatalogRow(item, provider, { from: '1900-01-01', through });
  if (!row || !row[5] || (!validPublicationDate(row[4]) && !(fromPublisher && /^\d{4}$/.test(row[4]))) || (fromPublisher && !row[1])) return reject('metadata');
  for (const [reason, ids] of publicationFlags) {
    if (ids.pmid.has(row[2]) || ids.doi.has(row[1])) return reject(reason);
  }
  if (row[1] && (seen.has('d:' + row[1]) || (!verified && withheld.has(row[1])))) return reject('doi');
  if (row[3] && seen.has('c:' + row[3])) return reject('pmcid');
  if (journal) row[5] = journal.short;
  const p = unpackRow(row);
  if (/<\/?[A-Za-z][^>]*>|https?:\/\/|[\p{Cc}\p{Cf}]|[^\s@]+@[^\s@]+\./iu.test(p.title + ' ' + p.journal)
    || /^(\[?(?:retraction|retracted|withdrawn|correction|errat(?:um|a)|corrigendum|editorial|evidence of concern|expression of concern)\b|author correction|publisher correction|correction to|notice of retraction)/iu.test(p.title)
    || publicationNotice(p)?.withdrawn) return reject('quality');
  const title = key(p.title);
  if (title.length < 10 || (titles.has(title) && !peer)) return reject('title');
  const reference = catalogCitation(p);
  if (!reference || reference.title !== p.title || (p.doi && reference.doi !== p.doi)
    || (provider === 'crossref' ? reference.provider !== 'crossref' : reference.sourceId !== item.id)) return reject('identity');
  if (p.doi) seen.add('d:' + p.doi);
  if (p.pmid) seen.add('p:' + p.pmid);
  if (p.pmcid) seen.add('c:' + p.pmcid);
  titles.add(title);
  const doaj = provider === 'doaj' ? item.id : '';
  if (doaj) seen.add('doaj:' + doaj);
  const byline = doaj ? item.bibjson.author?.join('; ') : fromPublisher ? item.author?.map(x => x.name || [x.family, x.given].filter(Boolean).join(', ')).filter(Boolean).join('; ') : item.authorString;
  const supplement = doaj || term || peer ? [doaj, term, peer] : null;
  accepted.push([p.title, row[1], row[2], row[3], row[4], p.journal, cleanName(byline), supplement]);
  return true;
}
function pages(info, handle, folder = 'raw') {
  assert(/^[a-z][a-z0-9-]*$/.test(info.tag) && Number.isInteger(info.pages) && info.pages <= 2000);
  for (let n = 0; n < info.pages; n++) {
    const source = page(folder + '/' + info.tag + '-' + String(n).padStart(3, '0') + '.json.gz');
    assert(source.items.length <= 1000);
    for (const item of source.items) handle(item);
  }
}
// Exact-term records were adjudicated separately. A broad search must
// never bring rejected copies back into the index via another identifier.
for (const info of raw.filter(x => x.tag === 'panthenol')) pages(info, item => {
  if (item.source === 'MED') reserved.add(item.id);
  if (cleanDoi(item.doi)) withheld.add(cleanDoi(item.doi));
});
// Independently checked PubMed records. Three case papers share a
// translated title, but have different authors, journals and years.
// PMID 40265493 is classified as a review in PubMed.
const focused = file => existsSync(join(input, 'lookup', file)) ? page('lookup/' + file).rows : [];
const independent = new Map([['2969879', '1988'], ['2931242', '1985']]);
const proof = new Map(focused('missing-3.json.gz').map(r => [r.id, r]));
for (const article of focused('med-3.json.gz')) {
  const { id } = article, evidence = proof.get(id);
  if (!evidence || evidence.retracted) continue;
  if (independent.has(id) && evidence.title && article.pubYear === independent.get(id)
      && key(article.title) === 'contactallergytodexpanthenol' && seen.has('p:2964357')) {
    consider(article, null, { verified: true, peer: '2964357' });
  } else if (['31017569','40265493'].includes(id) && /^(?:dexpanthenol|d-panthenol)$/i.test(evidence.abstract)) {
    const review = id === '40265493' && cleanDoi(article.doi) === '10.1111/ijd.17793' && /review/.test(article.pubType);
    consider(review ? { ...article, pubType: 'review' } : article, null, { verified: true, term: evidence.abstract.toLowerCase() });
  }
}
// The ISSN scans are performed separately from keyword searches. Keep
// their contribution measurable even if later topic pages overlap.
for (const group of serials) {
  const count = accepted.length;
  pages(group, item => {
    if (titleKey(item.journalTitle) === titleKey(group.short)) consider(item);
    else { candidates++; reject('venue'); }
  }, 'serials');
  byTopic.push([group.tag, group.received, accepted.length - count]);
}
for (const group of raw) {
  const count = accepted.length;
  pages(group, item => consider(item));
  byTopic.push([group.tag, group.received, accepted.length - count]);
}
// Targeted title searches use the same identity and publication checks.
const family = productName('泛醇').match;
for (const [provider, pages] of [['doaj', 3], ['crossref', 6]]) {
  let received = 0;
  const count = accepted.length;
  for (let n = 1; n <= pages; n++) {
    for (const item of focused(provider + '-' + n + '.json.gz')) {
      received++;
      const label = provider === 'doaj' ? item.bibjson?.title : item.title?.[0];
      if (!family.test(label || '')) { candidates++; reject('unrelated'); continue; }
      consider(item, null, { provider });
    }
  }
  byTopic.push([provider + '-names', received, accepted.length - count]);
}
for (const journal of journals) {
  if (!journal.received) continue;
  const count = accepted.length, processed = new Set();
  let received = 0;
  for (const part of [journal, ...(journal.alternates || [])]) {
    assert(/^\d{4}-\d{3}[\dX]$/.test(part.issn) && journal.aliases.includes(part.issn));
    assert(!processed.has(part.issn));
    processed.add(part.issn);
    const data = page('journals/' + part.issn + '.json.gz');
    assert(data.url === part.url && data.items.length === part.received);
    received += data.items.length;
    for (const item of data.items) consider(item, journal);
  }
  channelStats.push([journal.issn, received, accepted.length - count]);
}
console.log('Candidates', candidates, 'accepted', accepted.length, 'channels with additions', channelStats.filter(v => v[2]).length);
console.log('Exclusions', skipped);
assert.equal(accepted.length + Object.values(skipped).reduce((a,b) => a + b, 0), candidates);
assert(accepted.length > 0);
accepted.sort((a, b) => a[4] > b[4] ? -1 : a[4] < b[4] ? 1 : 0);
const manifest = { format: 1, through, count: accepted.length, blocks: [] };
mkdirSync(join(output, 'volumes'), { recursive: true });
function store(value) {
  const bytes = Buffer.from(JSON.stringify(value));
  assert(bytes.length <= 16000000);
  const payload = gzipSync(bytes, { level: 9 });
  assert(payload.length <= 8000000);
  const hash = createHash('sha256').update(payload).digest('hex');
  writeFileSync(join(output, 'volumes', hash + '.bin'), payload, { flag: 'wx' });
  return { hash, bytes: payload.length };
}
const size = 20000;
for (let i = 0; i < accepted.length; i += size) {
  const batch = accepted.slice(i, i + size);
  const venues = Array.from(new Set(batch.map(r => r[5]))), ids = new Map(venues.map((s,j) => [s,j]));
  const meta = batch.flatMap((r, i) => r[7] ? [[i, ...r[7]]] : []);
  const entries = store([1, ...[0,1,2,3,4].map(k => batch.map(r => r[k])), venues, batch.map(r => ids.get(r[5])), meta]);
  const names = batch.map(r => r[6]);
  const authors = store([1, entries.hash, names]);
  manifest.blocks.push({ count: batch.length, entries, authors, named: names.filter(Boolean).length });
}
const stats = { candidates, skipped, byTopic, channelStats,
  count: accepted.length, journals: new Set(accepted.map(r => r[5])).size,
  pmid: accepted.filter(r => r[2]).length, pmcid: accepted.filter(r => r[3]).length,
  doi: accepted.filter(r => r[1]).length, first: accepted.at(-1)[4], last: accepted[0][4],
  bytes: manifest.blocks.reduce((s,b) => s + b.entries.bytes,0), bylines: manifest.blocks.reduce((s,b) => s + b.authors.bytes,0) };
writeFileSync(join(output, 'catalog-volume-info.js'), 'export default ' + JSON.stringify(manifest) + ';\n');
writeFileSync(join(output, 'coverage.json'), JSON.stringify(stats,null,2));
console.log('Bytes', stats.bytes, 'bylines', stats.bylines, 'distinct venue labels', stats.journals);
