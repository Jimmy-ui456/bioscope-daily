// Run offline with Node 24. The counts below are recomputed from the
// physical data files and current snapshot, not taken from the UI.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanDoi, paperPmcid } from '../dist/core.js';
import pack from '../dist/catalog-pack.js';
import extension from '../dist/catalog-extension.js';
import authors from '../dist/catalog-authors.js';
import { catalogIndex, catalogSearch, decodeCatalog, decodeCatalogExtension, decodeBylines, titleKey } from '../dist/library-catalog.js';
import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import { discoveryView } from '../dist/discovery.js';
import { crossrefSupplementView } from '../dist/crossref-supplement.js';
import { translationCatalogItems } from '../dist/enrichment.js';
import { indexEarlierPapers, parseEarlierPapers } from '../dist/earlier-papers.js';
import { volumeLibrary, readVolume } from '../dist/catalog-volumes.js';
import { directoryData, nlmJournals } from '../dist/journal-directory.js';
import { evidenceField } from '../dist/catalog-names.js';
import { productName } from '../dist/search-terms.js';
import { exportCitation } from '../dist/catalog-export.js';

const root = process.argv[2] || 'dist';
const read = name => JSON.parse(readFileSync('dist/' + name + '.json','utf8'));
function descriptor(name) {
  const line = readFileSync(join(root, 'catalog-' + name + '-info.js'), 'utf8').trim();
  assert(line.startsWith('export default ') && line.endsWith(';'));
  return JSON.parse(line.slice(15,-1));
}
const files = new Set();
async function request(url, options) {
  const name = url.pathname.split('/').at(-1);
  assert.match(name, /^[a-f0-9]{64}\.bin$/);
  assert.equal(url.search, '');
  assert.equal(options.credentials, 'omit');
  files.add(name);
  return new Response(readFileSync(join(root, 'volumes', name)));
}

const manifest = descriptor('volume'), directory = descriptor('directory'), nlm = descriptor('nlm');
const library = volumeLibrary(manifest);
await library.load({ request });
await library.load({ request, authors: true });
assert(library.complete && !library.needsAuthors);
// Keep the previous reader's immutable URLs available for rollback. No
// superseded volume is counted in this edition or used by current searches.
if (manifest.fallback) {
  const prior = volumeLibrary(manifest.fallback);
  await prior.load({ request });
  await prior.load({ request, authors: true });
  assert(prior.complete && !prior.needsAuthors);
  const current = new Map(library.ready.slice(-2).flat().map(row => [row.pmid || row.doi, row]));
  for (const rows of prior.ready) for (const old of rows) {
    const fresh = current.get(old.pmid || old.doi);
    assert(fresh);
    for (const field of ['title', 'doi', 'pmid', 'pmcid', 'journal', 'authors', 'date']) assert.equal(fresh[field], old[field]);
  }
}
const menu = directoryData(await readVolume(directory, { request }), directory);
const list = nlmJournals(await readVolume(nlm, { request }), nlm.count);
const entries = readdirSync(join(root,'volumes'), { withFileTypes: true });
assert(entries.every(file => file.isFile() && files.has(file.name)), 'Unexpected volume');
assert.equal(files.size, entries.length);
assert.equal(menu.journals.filter(j => j.serial).length, directory.serials);
assert.equal(menu.journals.filter(j => j.crossref).length, directory.crossref);
assert.equal(menu.journals.filter(j => j.contributed).length, directory.contributions);
const keys = new Set(), names = new Map(), collisions = [], sources = {};
const summary = { rows: 0, pmid: 0, pmcid: 0, doi: 0, authors: 0 };
let last = manifest.through;
for (const block of library.ready) {
  for (const row of block) {
    assert(row.date <= last, 'Volumes out of order');
    last = row.date;
    for (const field of ['pmid','pmcid','doi']) {
      const id = row[field];
      if (id) {
        assert(!keys.has(id), 'Duplicate identifier ' + id);
        keys.add(id);
        summary[field]++;
      }
    }
    const key = titleKey(row.title).replaceAll(' ', '');
    assert(key.length >= 10);
    const other = names.get(key);
    if (other) collisions.push([other,row]);
    else names.set(key,row);
    const item = exportCitation(row);
    assert(item.title && item.url.startsWith('https://') && item.source && item.date);
    if (row.authors) summary.authors++;
    sources[row.provider] = (sources[row.provider] || 0) + 1;
    summary.rows++;
  }
}
for (const [left, right] of collisions) {
  assert(left.distinctFrom && left.distinctFrom === right.distinctFrom && left.pmid !== right.pmid);
  assert(left.year !== right.year && left.journal !== right.journal && left.authors !== right.authors);
}
assert.equal(summary.authors, library.named);
assert.equal(summary.rows, library.count);
keys.clear();
names.clear();

const snapshot = read('library'), current = snapshot.papers;
const earlier = indexEarlierPapers(current, parseEarlierPapers(read('earlier-papers'))).papers;
const supplement = crossrefSupplementView(snapshot.crossrefSupplement)?.directions || [];
const discovery = read('discovery');
const extras = discoveryView(discovery, [...current, ...supplement.flatMap(g => g.records || []), ...earlier]).items;
const primary = await decodeCatalog(pack);
const options = { current, earlier, extras, rows: primary.concat(await decodeCatalogExtension(extension)),
  bylines: await decodeBylines(authors, primary), translations: translationCatalogItems(read('translations')),
  supplements: [...catalogCrossref(snapshot.crossrefSupplement), ...catalogHistoryView(discovery)] };
const base = catalogIndex(options).records.length;
const { records } = catalogIndex({ ...options, volumes: library.ready });
assert(records.length <= base + library.count);
assert(records.every((row, i) => !i || row.date <= records[i - 1].date));
// Check the final, live result too. A release may have no overlaps in
// its own volumes yet duplicate a DOI served by today's snapshot.
const byVenue = new Map(), counts = [], totals = {};
for (const row of records) {
  const { journal } = row.paper;
  if (!journal) continue;
  if (!byVenue.has(journal)) byVenue.set(journal, { row, n: 0 });
  byVenue.get(journal).n++;
}
for (const [field, value] of [['doi', p => cleanDoi(p.doi)], ['pmid', p => p.pmid], ['pmcid', paperPmcid]]) {
  const known = new Set();
  for (const { paper } of records) {
    const id = value(paper);
    if (!id) continue;
    assert(!known.has(id), 'Duplicate ' + field + ' ' + id);
    known.add(id);
  }
  totals[field] = known.size;
}
const representatives = Array.from(byVenue.values(), v => v.row);
const fixed = new Set(), feeds = new Set(), nlmIds = new Set();
for (const entry of menu.journals) {
  for (const [set, key] of [[fixed, entry.crossref], [nlmIds, entry.code],
    [feeds, entry.org && entry.org + '/' + entry.slug]]) {
    if (!key) continue;
    assert(!set.has(key), 'Duplicate journal route ' + key);
    set.add(key);
  }
  if (entry.contributed) {
    const result = catalogSearch(representatives, { journal: '=' + (entry.short || entry.name) });
    assert(!result.error && result.papers.length, 'No local match for ' + entry.name);
    const number = result.papers.reduce((sum, r) => sum + byVenue.get(r.paper.journal).n, 0);
    counts.push([entry.short || entry.name, number]);
  }
}
assert.equal(fixed.size, directory.crossref);
assert.equal(feeds.size, directory.publishers);
const matches = query => catalogSearch(records, { query }).papers;
const panthenol = matches('D-泛醇');
for (const query of ['右泛醇','D-panthenol','dexpanthenol','81-13-0']) {
  const found = matches(query);
  assert.equal(found.length, panthenol.length);
  assert(found.every((row, i) => row === panthenol[i]));
}
const named = r => r.paper.pmid || r.paper.doi;
assert.equal(new Set(panthenol.map(named)).size, panthenol.length);
assert(!panthenol.some(r => r.paper.pmid === '35510377' || r.paper.doi === '10.1080/21655979.2022.2070585'));
const samples = new Set(['2964357','2969879','2931242','40738312','15794335']);
for (const row of panthenol) samples.delete(row.paper.pmid);
assert.equal(samples.size, 0);
const title = catalogSearch(records, { query: 'D-泛醇', titleOnly: true }).papers.length;
const issue = { fetchedAt: snapshot.fetchedAt, total: records.length, counts };
if (directory.issue?.fetchedAt === snapshot.fetchedAt) assert.deepEqual(directory.issue, issue);
if (process.argv.includes('--journal-counts')) {
  // Save a separate candidate. Publishing it requires the normal reader signature.
  assert(!directory.issue || directory.issue.fetchedAt !== snapshot.fetchedAt);
  writeFileSync(join(root, 'indexed-directory.js'), 'export default ' + JSON.stringify({ ...directory, issue }) + ';\n', { flag: 'wx' });
}
console.log(JSON.stringify({ verifiedVolumes: files.size, through: manifest.through, snapshot: snapshot.fetchedAt,
  base, ...summary, sources, active: records.length, overlaps: base + library.count - records.length,
  venues: byVenue.size, totals, crossrefJournals: fixed.size, europePmcJournals: directory.serials,
  selected: menu.journals.length, contributions: directory.contributions, feeds: directory.publishers,
  titles: menu.articles.length, pubmed: list.length, dPanthenol: panthenol.length, title,
  outsideTitle: panthenol.length - title,
  evidence: panthenol.reduce((counts, row) => {
    const hit = row.texts.findIndex(t => productName('D-泛醇').match.test(t || ''));
    const key = hit < 5 ? hit % 2 ? 'abstract' : 'title' : evidenceField(row.paper.pmid, row.texts[hit]);
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {}), narrower: matches('D-泛醇 + 大肠杆菌').length,
  broad: matches('泛醇').length, coli: matches('大肠杆菌').length }, null, 2));
