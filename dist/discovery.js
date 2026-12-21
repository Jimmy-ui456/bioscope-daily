import { cleanDoi, plainText, validPublicationDate } from './core.js?v=0.2.128';

export const DISCOVERY_SOURCES = Object.freeze({ openalex: 'OpenAlex', biorxiv: 'bioRxiv', arxiv: 'arXiv' });
export const DISCOVERY_TOPICS = ['synthetic', 'metabolic', 'microbial', 'bioai'];

function identifier(value) {
  if (typeof value !== 'string' || value.length > 400 || /[\p{Cc}\p{Cf}<>"\\?#]/u.test(value)) return null;
  const doi = cleanDoi(value);
  return doi && !doi.split('/').some(part => !part || part === '.' || part === '..') ? doi : null;
}
const doiLink = doi => 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/');

// Neither an imported bookmark nor a cached response may supply a link target.
export function discoveryCitation(row) {
  if (!row || typeof row.provider !== 'string' || !Object.hasOwn(DISCOVERY_SOURCES, row.provider) || !validPublicationDate(row.publishedAt)) return null;
  const { provider, sourceId, version, publishedAt } = row;
  if (typeof sourceId !== 'string' || typeof row.title !== 'string' || row.title.length > 1600) return null;
  const title = plainText(row.title);
  if (!title || /[\p{Cc}\p{Cf}]/u.test(title) || /^(?:withdrawn|retracted|retraction)\b/i.test(title)) return null;
  const doi = identifier(row.doi), publishedDoi = identifier(row.publishedDoi);
  if ((row.doi && !doi) || (row.publishedDoi && !publishedDoi)) return null;
  const pmid = typeof row.pmid === 'string' && /^\d{1,12}$/.test(row.pmid) ? row.pmid : null;
  const base = { provider, sourceId, publishedAt, title, doi };
  if (provider === 'openalex') {
    if (!/^W[1-9]\d{0,18}$/.test(sourceId) || !doi || publishedDoi || version != null) return null;
    return { ...base, id: 'openalex:doi:' + doi, pmid, url: doiLink(doi), recordUrl: 'https://openalex.org/' + sourceId };
  }
  if (!Number.isSafeInteger(version) || version < 1 || version > 999) return null;
  const preprint = { ...base, publicationType: 'preprint', version, publishedDoi };
  if (provider === 'biorxiv') {
    if (!doi || sourceId !== doi || !/^10\.(?:1101|64898)\/[\w.-]+$/.test(doi)) return null;
    return { ...preprint, id: 'biorxiv:doi:' + doi,
      url: 'https://www.biorxiv.org/content/' + doi + 'v' + version,
      recordUrl: 'https://api.biorxiv.org/details/biorxiv/' + doi + '/na/json' };
  }
  if (doi || !/^\d{2}(?:0[1-9]|1[0-2])\.\d{4,5}$/.test(sourceId)) return null;
  return { ...preprint, id: 'arxiv:' + sourceId, url: 'https://arxiv.org/abs/' + sourceId + 'v' + version };
}

export function discoveryKeys(row) {
  const keys = [];
  for (const doi of [row.doi, row.publishedDoi].map(identifier).filter(Boolean)) {
    keys.push('doi:' + doi);
    const arxiv = /^10\.48550\/arxiv\.(\d{4}\.\d{4,5})(?:v\d+)?$/.exec(doi);
    if (arxiv) keys.push('arxiv:' + arxiv[1]);
  }
  if (row.pmid) keys.push('pmid:' + row.pmid);
  if (row.provider && row.sourceId) keys.push(row.provider + ':' + row.sourceId);
  const title = plainText(row.title).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (title.length >= 24) keys.push('title:' + title);
  return keys;
}

// Optional abstracts belong to the exact version that supplied the metadata.
export function discoveryAbstract(item, record) {
  if (!record || !['arxiv', 'biorxiv'].includes(item.provider) || record.provider !== item.provider
    || record.sourceId !== item.sourceId || record.version !== item.version || record.title !== item.title
    || record.publishedAt !== item.publishedAt || (item.provider === 'biorxiv' && item.sourceId !== item.doi)
    || record.rights !== (item.provider === 'arxiv' ? 'arxiv_metadata' : 'cc_by')
    || typeof record.attribution !== 'string' || !record.attribution.trim() || record.attribution.length > 4000
    || typeof record.abstract !== 'string' || !record.abstract.trim() || record.abstract.length > 20000
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(record.abstract + record.attribution)) return null;
  return { abstract: record.abstract, attribution: record.attribution, rights: record.rights };
}

export function discoveryView(value, known = []) {
  if (value?.version !== 1 || !validPublicationDate(value.from) || !validPublicationDate(value.through)
      || value.from > value.through || !Array.isArray(value.sources) || !Array.isArray(value.items)
      || value.sources.length !== Object.keys(DISCOVERY_SOURCES).length || value.items.length > 450) return null;
  const providers = new Set();
  for (const source of value.sources) {
    if (!source || typeof source.provider !== 'string' || !Object.hasOwn(DISCOVERY_SOURCES, source.provider) || providers.has(source.provider)
        || ![source.success, source.planned, source.received, source.eligible, source.duplicate].every(n => Number.isSafeInteger(n) && n >= 0)
        || source.planned < 1 || source.planned > 8 || source.success > source.planned
        || (source.retained !== undefined && (!Number.isSafeInteger(source.retained) || source.retained < 1
          || source.retained > 450 || source.success === source.planned))
        || source.duplicate > source.eligible || source.received > source.success * 50 || (!source.previous && source.eligible > source.received) || typeof source.limited !== 'boolean'
        || (source.previous && (!validPublicationDate(source.previous) || source.previous > value.through || source.success))) return null;
    providers.add(source.provider);
  }
  const seen = new Set(known.flatMap(discoveryKeys)), items = [], held = new Map();
  for (const row of value.items) {
    const item = discoveryCitation(row);
    if (!item || item.publishedAt < value.from || item.publishedAt > value.through
        || !Array.isArray(row.topics) || !row.topics.length || new Set(row.topics).size !== row.topics.length
        || !row.topics.every(topic => DISCOVERY_TOPICS.includes(topic))) return null;
    const source = value.sources.find(s => s.provider === item.provider);
    if (!source.success && !source.previous) return null;
    // Older snapshots only recorded a single fallback date per source.
    const previous = row.previous ?? source.previous;
    if (previous !== undefined) {
      if (!validPublicationDate(previous) || previous < item.publishedAt || previous > value.through
          || source.success === source.planned || (source.success && !source.retained)) return null;
      held.set(source.provider, (held.get(source.provider) || 0) + 1);
    }
    const keys = discoveryKeys(item);
    if (keys.some(key => seen.has(key))) continue;
    keys.forEach(key => seen.add(key));
    const evidence = discoveryAbstract(item, value.abstracts?.[item.id]);
    items.push({ ...item, topics: row.topics, ...evidence, ...(previous ? { previous } : {}) });
  }
  if (value.sources.some(s => s.retained && s.retained !== held.get(s.provider))) return null;
  return { from: value.from, through: value.through, sources: value.sources, items };
}

export function discoveryIdResults(items, query) {
  if (!Array.isArray(items) || typeof query !== 'string') return null;
  const q = query.trim();
  let provider, sourceId, version = null;
  let m;
  const arxivUrl = /^https?:\/\/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v(\d+))?(?:\.pdf)?\/?$/i;
  const openalexUrl = /^https:\/\/(?:openalex\.org|api\.openalex\.org\/works)\/(W[1-9]\d{0,18})\/?$/i;
  if ((m = /^(?:arxiv:)?(\d{4}\.\d{4,5})(?:v(\d+))?$/i.exec(q))) {
    provider = 'arxiv'; sourceId = m[1]; version = m[2] ? Number(m[2]) : null;
  } else if ((m = arxivUrl.exec(q))) {
    provider = 'arxiv'; sourceId = m[1]; version = m[2] ? Number(m[2]) : null;
  } else if ((m = /^(?:openalex:)?(W[1-9]\d{0,18})$/i.exec(q))) {
    provider = 'openalex'; sourceId = m[1].toUpperCase();
  } else if ((m = openalexUrl.exec(q))) {
    provider = 'openalex'; sourceId = m[1].toUpperCase();
  } else return null;
  if (version !== null && (!Number.isSafeInteger(version) || version < 1)) return null;
  return items.filter(item => item?.provider === provider && item.sourceId === sourceId
    && (provider !== 'arxiv' || version === null || item.version === version));
}
