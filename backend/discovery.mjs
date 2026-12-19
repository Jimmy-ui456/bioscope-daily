import { beijingDay, dayBefore, plainText } from '../dist/core.js';
import { matchesBioAI } from '../dist/bio-ai.js';
import { DISCOVERY_SOURCES, discoveryCitation, discoveryKeys, discoveryView, discoveryAbstract } from '../dist/discovery.js';
import { parseArxiv, parseBioRxiv, parseOpenAlex } from './discovery-parsers.mjs';

const searches = [
  '"synthetic biology"', '"metabolic engineering"',
  '"biomanufacturing" OR "microbial production" OR "microbial cell factories" OR "microbial cell factory"',
  '("machine learning" OR "deep learning" OR "language model") AND (protein OR biology OR microbial OR enzyme OR genome OR genomics OR "single cell")',
];
const inWindow = (row, from, through) => row.publishedAt >= from && row.publishedAt <= through;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export function discoveryTopics(title, abstract = '') {
  const content = (title + '\n' + abstract).normalize('NFKC').replace(/[‐‑‒–—-]/gu, ' ').replace(/[ \t]+/g, ' ');
  return [
    /\bsynthetic biology\b/i.test(content) && 'synthetic',
    /\bmetabolic engineering\b/i.test(content) && 'metabolic',
    /\b(?:biomanufacturing|microbial production|microbial cell factor(?:y|ies))\b/i.test(content) && 'microbial',
    matchesBioAI(title, abstract) && 'bioai',
  ].filter(Boolean);
}

// Only public, fixed queries. Private topics and reading history never enter a request.
export function discoveryRequests(at) {
  const from = dayBefore(29, at), through = beijingDay(at);
  const openalex = searches.map(query => 'https://api.openalex.org/works?' + new URLSearchParams({
    filter: 'from_publication_date:' + from + ',to_publication_date:' + through + ',type:article,title.search:' + query,
    per_page: '50', select: 'id,title,doi,publication_date,type,is_retracted,ids',
  }));
  const biorxiv = ['synthetic_biology', 'systems_biology', 'bioinformatics'].map(category =>
    'https://api.biorxiv.org/details/biorxiv/' + dayBefore(category === 'bioinformatics' ? 1 : 6, at) +
    '/' + through + '/0?category=' + category);
  const arxiv = ['https://export.arxiv.org/api/query?' + new URLSearchParams({
    search_query: '(cat:q-bio.BM OR cat:q-bio.GN OR cat:q-bio.QM OR cat:q-bio.CB) AND ' +
      '(all:"machine learning" OR all:"deep learning" OR all:"language model" OR all:"synthetic biology" OR all:"metabolic engineering" OR all:"biomanufacturing")',
    sortBy: 'submittedDate', sortOrder: 'descending', max_results: '50',
  })];
  return { openalex, biorxiv, arxiv };
}

async function readPages(provider, urls, fetchImpl, wait) {
  let retryAvailable = true;
  const rows = [];
  const meta = { provider, planned: urls.length, success: 0, received: 0, limited: false };
  for (const [index, url] of urls.entries()) {
    if (index) await wait(1200);
    try {
      const request = () => fetchImpl(url, { signal: AbortSignal.timeout(12500), redirect: 'error',
        headers: { 'User-Agent': 'BioScopeDaily/1.0 (+https://github.com/Jimmy-ui456/bioscope-daily)' } });
      let response = await request().catch(() => null);
      if (retryAvailable && (!response || response.status >= 500)) {
        retryAvailable = false;
        await wait(4100);
        response = await request();
      }
      if (!response) continue;
      if (response.status === 429) { meta.limited = true; break; }
      if (!response.ok) continue;
      const body = await response.text();
      if (body.length > 3000000) continue;
      let parsed, received;
      if (provider === 'arxiv') {
        parsed = parseArxiv(body);
        received = (body.match(/<entry\b/g) || []).length;
      } else {
        const data = JSON.parse(body);
        parsed = provider === 'openalex' ? parseOpenAlex(data) : parseBioRxiv(data);
        received = (provider === 'openalex' ? data.results : data.collection).length;
      }
      if (received > 50) continue;
      meta.received += received;
      meta.success++;
      rows.push(...parsed);
    } catch { /* Each request has a separate deadline and contributes to the visible success count. */ }
  }
  return { meta, rows };
}

export async function collectDiscoveries({ at = new Date(), known, previous, fetchImpl = fetch, wait = delay }) {
  const from = dayBefore(29, at), through = beijingDay(at);
  const plan = discoveryRequests(at);
  const batches = await Promise.all(Object.keys(DISCOVERY_SOURCES).map(id => readPages(id, plan[id], fetchImpl, wait)));
  const old = discoveryView(previous);
  const seen = new Set(known.flatMap(discoveryKeys));
  const items = [], sources = [], abstracts = {};
  // Rank formal records first, then the highest observed preprint version.
  // Stale fallbacks must not hide any newly verified record from a different source.
  batches.sort((a,b) => Number(!a.meta.success) - Number(!b.meta.success));
  for (const { meta, rows } of batches) {
    const previousRows = old?.items.filter(r => r.provider === meta.provider && inWindow(r, from, through)) || [];
    if (!meta.success && previousRows.length) {
      meta.previous = old.sources.find(s => s.provider === meta.provider).previous || old.through;
      rows.push(...previousRows);
    }
    let eligible = 0, duplicate = 0;
    rows.sort((a,b) => (b.version || 0) - (a.version || 0));
    for (const candidate of rows) {
      const item = discoveryCitation(candidate);
      if (!item || !inWindow(item, from, through)) continue;
      const topics = meta.previous ? candidate.topics : discoveryTopics(item.title, plainText(candidate.abstract));
      if (!topics.length) continue;
      eligible++;
      const keys = discoveryKeys(item);
      if (keys.some(key => seen.has(key))) { duplicate++; continue; }
      keys.forEach(key => seen.add(key));
      const { provider, sourceId, title, publishedAt, doi, pmid, version, publishedDoi } = item;
      items.push({ provider, sourceId, title, publishedAt, doi, pmid, version, publishedDoi, topics });
      const evidence = discoveryAbstract(item, candidate);
      if (evidence) abstracts[item.id] = { provider, sourceId, title, publishedAt, version, ...evidence };
    }
    sources.push({ ...meta, eligible, duplicate });
  }
  items.sort((a,b) => b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title, 'en'));
  const snapshot = { version: 1, from, through, sources, items, abstracts };
  if (discoveryView(snapshot)?.items.length !== items.length) throw new Error('Invalid source snapshot');
  return snapshot;
}
