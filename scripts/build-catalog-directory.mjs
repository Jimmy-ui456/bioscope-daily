// Add a source directory to an already built set of volumes. The input
// consists of public bibliographic metadata, not executable links or XML.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { validPublicationDate, cleanDoi } from '../dist/core.js';
import { publisherArticle, publisherFeed } from '../dist/journal-links.js';
import journalNames from '../dist/catalog-journals.js';
import { findPublicationNotice } from '../dist/publication-notices.js';

const [input, output, through] = process.argv.slice(2);
assert(input && output && validPublicationDate(through));
const parse = path => JSON.parse(readFileSync(path, 'utf8'));
const page = path => JSON.parse(gunzipSync(readFileSync(join(input, path)), { maxOutputLength: 16000000 }));
const stats = parse(join(output, 'coverage.json'));
const serials = parse(join(input, 'serials/report.json')).log;
const journals = parse(join(input, 'journals/log.json'));
const publisherData = parse(join(input, 'rss/parsed.json'));
const entries = new Map(), articles = new Set(), titles = new Set();
const status = parse(join(input, 'status.json'));
const held = new Set(['withdrawn', 'concern', 'notice', 'reinstated'].flatMap(k => status[k].doi));
const fold = s => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');
const valid = (s, n = 160) => typeof s === 'string' && s.length <= n && s && !/[\p{Cc}\p{Cf}<>@]|https?:\/\//iu.test(s);
const issn = s => /^\d{4}-\d{3}[\dX]$/.test(s) && [...s.replace('-', '')].reduce(
  (n, c, i) => n + (8 - i) * (c === 'X' ? 10 : Number(c)), 0) % 11 === 0;
function entry(item) {
  const id = item.code || item.org + '/' + item.key;
  if (!entries.has(id)) {
    const row = { name: item.name || item.full, short: item.short || '', full: item.full || '',
      issns: (item.aliases || []).filter(issn), code: item.code || '', group: item.category || '',
      serial: false, crossref: '', org: '', slug: '', articles: [] };
    assert(valid(row.name) && (!row.short || valid(row.short)) && (!row.full || valid(row.full, 500)));
    if (row.code) assert(/^\d+[a-z]?$/i.test(row.code) && row.issns.length);
    entries.set(id, row);
  }
  return entries.get(id);
}

for (const source of publisherData) {
  assert(publisherFeed(source.org, source.key) === source.url);
  const rows = [];
  for (const [title, raw, slug, date] of source.items) {
    const doi = cleanDoi(raw), link = publisherArticle(source.org, slug), words = fold(title);
    if (!link || held.has(doi) || !valid(title, 1250) || words.length < 10 || /^(?:erratum|correction|withdrawn|retracted|retraction|editorial|addendum|expressionofconcern)/u.test(words)
      || (date && (!validPublicationDate(date) || date > through)) || findPublicationNotice(doi)?.withdrawn) continue;
    if (articles.has(doi || link) || titles.has(words)) continue;
    articles.add(doi || link);
    titles.add(words);
    rows.push([title, slug, date]);
  }
  if (!rows.length) continue;
  const row = entry(source);
  assert(!row.org);
  Object.assign(row, { org: source.org, slug: source.key, articles: rows });
}

for (const source of serials) {
  if (!source.received || !/^feed[a-z0-9]+$/.test(source.tag)) continue;
  const data = page('serials/' + source.tag + '-000.json.gz');
  const observed = new Set(data.items.filter(p => p.source === 'MED' && p.journalTitle && fold(p.journalTitle) === fold(source.short)).map(p => p.id));
  if (observed.size < 2 || !source.aliases.every(id => issn(id) && source.query.includes('ISSN:' + id))) continue;
  entry(source).serial = true;
}
for (const source of journals) {
  if (!source.received || !issn(source.issn) || !source.aliases.includes(source.issn)) continue;
  const data = page('journals/' + source.issn + '.json.gz');
  const evidence = data.items.filter(p => p.ISSN?.includes(source.issn) && p.type === 'journal-article' && cleanDoi(p.DOI));
  if (!evidence.length) continue;
  const row = entry(source);
  row.crossref = source.issn;
  row.group = source.category;
}
const rows = Array.from(entries.values());
const additions = new Set(stats.byTopic.filter(r => r[2] > 0).map(r => r[0]));
const direct = new Set(stats.channelStats.filter(r => r[2] > 0).map(r => r[0]));
const codes = new Set(journalNames.map(v => v[2]));
const used = new Map();
for (const [short, full, code] of journalNames) {
  for (const label of [short, full]) used.set(fold(label), code);
}
const aliases = [];
for (const row of rows) {
  row.contributed = additions.has('feed' + row.code.toLowerCase()) || direct.has(row.crossref);
  if (!row.serial || !row.code || !row.short || !row.full || row.full.length > 160 || codes.has(row.code)) continue;
  const labels = [row.short, row.full].map(fold);
  if (labels.some(k => used.has(k) && used.get(k) !== row.code)) continue;
  for (const label of labels) used.set(label, row.code);
  aliases.push([row.short, row.full, row.code]);
  codes.add(row.code);
}
rows.sort((a,b) => a.name.localeCompare(b.name, 'en'));
const bytes = Buffer.from(JSON.stringify([1, rows]));
const payload = gzipSync(bytes, { level: 9 });
const hash = createHash('sha256').update(payload).digest('hex');
assert(payload.length < 8000000 && bytes.length < 16000000);
const digest = { hash, bytes: payload.length, through, titles: titles.size, count: rows.length,
  publishers: rows.filter(row => row.org).length, serials: rows.filter(row => row.serial).length,
  crossref: rows.filter(row => row.crossref).length, contributions: rows.filter(row => row.contributed).length };
console.log(digest, 'new aliases', aliases.length);
const file = join(output, 'volumes', hash + '.bin');
if (!existsSync(file)) writeFileSync(file, payload, { flag: 'wx' });
writeFileSync(join(output, 'catalog-directory-info.js'), 'export default ' + JSON.stringify({ ...digest, aliases }) + ';\n', { flag: 'wx' });
