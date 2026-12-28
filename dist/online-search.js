import { productName } from './search-terms.js?v=0.2.182';
import { joinedIssns } from './journal-key.js?v=0.2.182';
import { API_URL, cleanDoi, plainText, validPublicationDate } from './core.js?v=0.2.182';

import { DISCOVERY_SOURCES, discoveryCitation } from './discovery.js?v=0.2.182';
import { plosCitation, plosRequest, plosResults } from './plos-search.js?v=0.2.182';
import { openaireCitation, openaireRequest, openaireResults } from './openaire-search.js?v=0.2.182';

export const ONLINE_LIMIT = 20;
export const ONLINE_SAVE_LIMIT = 200;
export const ONLINE_TEXT_LIMIT = 160;
let pubmedRequestTail = Promise.resolve();
export const ONLINE_SOURCES = { europepmc: 'Europe PMC', crossref: 'Crossref', datacite: 'DataCite', pubmed: 'PubMed', plos: 'PLOS', openaire: 'OpenAIRE' };
const fields = { terms: '', title: 'TITLE:', author: 'AUTH:', journal: 'JOURNAL:' };
function phrase(value) { return '"' + value.replace(/["\\]/g, '\\$&') + '"'; }
function doiValue(value) { return typeof value === 'string' && value.length <= 400 && !/[\p{Cc}\p{Cf}]/u.test(value) ? cleanDoi(value) : null; }
function phraseGroup(value = '') {
  if (typeof value !== 'string' || value.length > 160 || /[\p{Cc}\p{Cf}]/u.test(value)) throw new Error('每组词组最多 160 字，请检查输入。');
  const parts = value.split(/[,，]/u).map(part => part.trim()).filter(Boolean);
  if (parts.length > 5) throw new Error('每组最多 5 个词组，请用逗号分隔。');
  return parts.length ? '(' + parts.map(phrase).join(' OR ') + ')' : '';
}

export function onlineQuery(input) {
  const clauses = [];
  for (const [key, field] of Object.entries(fields)) {
    const value = (input[key] ?? '').trim();
    if (value.length > ONLINE_TEXT_LIMIT || /\p{Cc}/u.test(value)) throw new Error('每个检索字段最多 160 字，请检查输入。');
    if (value) {
      const name = (key === 'terms' || key === 'title') && productName(value);
      clauses.push(name ? '(' + name.online.map(term => field + phrase(term)).join(' OR ') + ')' : field + phrase(value));
    }
  }
  const exact = (input.doi ?? '').trim();
  const doi = doiValue(exact);
  if (exact && !doi) throw new Error('请输入完整 DOI。');
  if (doi) clauses.push('DOI:' + phrase(doi));
  const { from = '', to = '' } = input;
  if ((from && !validPublicationDate(from)) || (to && !validPublicationDate(to)) || (from && to && from > to)) {
    throw new Error('请检查发表日期范围。');
  }
  if (from || to) clauses.push(`FIRST_PDATE:[${from || '*'} TO ${to || '*'}]`);
  const include = phraseGroup(input.anyPhrases);
  const exclude = phraseGroup(input.excludePhrases);
  if (include) clauses.push(include);
  if (exclude && !clauses.length) throw new Error('排除词组要搭配至少一个正向检索条件。');
  if (!clauses.length) throw new Error('请输入至少一个检索条件。');
  if (exclude) clauses.push('NOT ' + exclude);
  return { query: clauses.join(' AND '), doi };
}

export function onlineDraftFromReader(search) {
  const terms = search.trim();
  const doi = doiValue(terms);
  if (doi) return { provider: 'crossref', fields: { doi }, field: 'doi', message: '' };
  const message = terms.length > ONLINE_TEXT_LIMIT ? '已带入完整关键词，请缩短至 160 字以内再检索。' : '';
  return { provider: 'europepmc', fields: { terms }, field: 'terms', message };
}

function text(value, limit) { return typeof value === 'string' ? plainText(value.slice(0, limit)) : ''; }

// Only reuse complete, unambiguous MED bylines in the existing 2,000-character
// shelf field. Keep punctuation on the saved string, never infer missing names.
export function medBylineNames(value, structured = false) {
  if (typeof value !== 'string' || value.length >= 2000 || !value.endsWith('.') ||
      /\b(?:group|consortium|collaborators?|committee|team|network|university|institute|department|study|trial|society|foundation)\b/iu.test(value)) return [];
  const names = value.slice(0, -1).split(', ');
  return names.every(name => name.length < 500 && /^\p{L}[\p{L}\p{M}'’ -]* \p{Lu}{1,5}$/u.test(name) &&
    (structured || !/ \p{Lu}{5}$/u.test(name))) ? names : [];
}

export function onlineCitation(value) {
  const provider = value?.provider ?? 'europepmc';
  if (Object.hasOwn(DISCOVERY_SOURCES, provider)) return discoveryCitation(value);
  if (provider === 'plos') return plosCitation(value);
  if (provider === 'openaire') return openaireCitation(value);
  if (provider === 'doaj') {
    const sourceId = value.sourceId, doi = doiValue(value.doi);
    const title = text(value.title, 1600), year = String(value.year || '');
    if (typeof sourceId !== 'string' || !/^[a-f0-9]{32}$/.test(sourceId) || !doi ||
        !title || !/^\d{4}$/.test(year) || doi.split('/').some(p => !p || p === '.' || p === '..')) return null;
    return { provider, sourceId, doi, title, year, id: 'doaj:' + sourceId, journal: text(value.journal, 500),
      url: 'https://doaj.org/article/' + sourceId };
  }
  if (provider === 'pubmed') {
    const pmid = String(value?.pmid ?? value?.id ?? '');
    if (!/^\d{1,12}$/.test(pmid)) return null;
    const title = text(value.title, 2000);
    if (!title) return null;
    const doi = doiValue(value.doi);
    const authors = text(value.authors, 2000), journal = text(value.journal, 500);
    const publishedAt = validPublicationDate(value.publishedAt) ? value.publishedAt : null;
    const year = typeof value.year === 'string' && /^\d{4}$/.test(value.year) ? value.year : null;
    return { provider, id: doi ? `doi:${doi}` : `pubmed:${pmid}`, pmid, title, doi, authors, journal, publishedAt, year,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` };
  }
  if (provider === 'crossref' || provider === 'datacite') {
    const doi = doiValue(value.doi), title = text(value.title, 2000);
    if (!doi || !title) return null;
    const publishedAt = validPublicationDate(value.publishedAt) ? value.publishedAt : null;
    const year = typeof value.year === 'string' && /^\d{4}$/.test(value.year) ? value.year : null;
    const publicationType = ['journal', 'preprint'].includes(value.publicationType) ? value.publicationType : null;
    const recordEndpoint = provider === 'crossref' ? 'https://api.crossref.org/works/' : 'https://api.datacite.org/dois/';
    return { provider, id: `${provider}:doi:${doi}`, title, doi, publishedAt, year,
      authors: text(value.authors, 2000), journal: text(value.journal, 500),
      ...(publicationType ? { publicationType } : {}), recordUrl: recordEndpoint + encodeURIComponent(doi),
      url: 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/') };
  }
  if (provider !== 'europepmc') return null;
  const { source, sourceId = value?.id } = value || {};
  if (typeof source !== 'string' || !/^[A-Z][A-Z0-9]{1,11}$/.test(source)
    || typeof sourceId !== 'string' || !/^[\w.:-]{1,160}$/.test(sourceId) || /^\.{1,2}$/.test(sourceId)) return null;
  const title = text(value.title, 2000);
  if (!title) return null;
  const doi = doiValue(value.doi);
  const authors = text(value.authors ?? value.authorString, 2000);
  const journal = text(value.journal ?? value.journalTitle, 500);
  const rawDate = value.publishedAt ?? value.firstPublicationDate;
  const publishedAt = validPublicationDate(rawDate) ? rawDate : null;
  const rawYear = value.year ?? value.pubYear;
  const year = ['string', 'number'].includes(typeof rawYear) ? String(rawYear) : '';
  return { id: doi ? `doi:${doi}` : `epmc:${source}:${sourceId}`, source, sourceId, title, authors, journal, publishedAt,
    // Keep the whole catalog field. Dropping a conflicting serial here
    // would let the shelf show a name-only metric after a reload.
    ...(source === 'MED' && joinedIssns(value.issn) ? { issn: value.issn } : {}),
    ...(source === 'PPR' ? { publicationType: 'preprint' } : {}),
    year: /^\d{4}$/.test(year) ? year : null, doi, url: `https://europepmc.org/article/${source}/${encodeURIComponent(sourceId)}` };
}

export function restoreOnlineCitations(value) {
  if (value === undefined) return { items: [], skipped: 0 };
  if (!Array.isArray(value)) return { items: [], skipped: 1 };
  const items = [], seen = new Set();
  for (const row of value) {
    if (items.length >= ONLINE_SAVE_LIMIT) break;
    const citation = onlineCitation(row);
    if (!citation || seen.has(citation.id)) continue;
    seen.add(citation.id); items.push(citation);
  }
  return { items, skipped: value.length - items.length };
}

export async function fetchOnlineCitations(input, { signal, fetchImpl = fetch } = {}) {
  const { url, doi, provider, singleton } = onlineRequest(input);
  if (provider === 'pubmed') return fetchPubmed(url, doi, signal, fetchImpl);
  const response = await fetchImpl(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  if (response.status === 429) throw Object.assign(new Error('来源暂时限制检索频率，请稍后重试。'), { rateLimited: true });
  if (singleton && response.status === 404) return { hitCount: 0, items: [] };
  if (!response.ok) throw new Error('暂时无法返回检索结果。');
  const data = await response.json();
  if (provider === 'plos') return plosResults(data, doi);
  if (provider === 'openaire') return openaireResults(data, doi);
  if (provider === 'crossref') {
    if (data?.status !== 'ok' || !data.message || typeof data.message !== 'object') throw new Error('结果格式无效。');
    return providerResult(singleton ? [data.message] : data.message.items,
      singleton ? null : data.message['total-results'], crossrefRow, doi, singleton);
  }
  if (provider === 'datacite') return providerResult(singleton ? (data?.data && !Array.isArray(data.data) ? [data.data] : null) : data?.data,
    singleton ? null : data?.meta?.total, dataciteRow, doi, singleton);
  if (data?.errCode || !Array.isArray(data?.resultList?.result)) throw new Error('Europe PMC 返回了无法读取的结果。');
  const hitCount = Number.isSafeInteger(data.hitCount) && data.hitCount >= 0 ? data.hitCount : null;
  const rows = data.resultList.result.slice(0, ONLINE_LIMIT).map(onlineCitation).filter(row => row && (!doi || row.doi === doi));
  return { hitCount, items: [...new Map(rows.map(row => [row.id, row])).values()] };
}

export function onlineRequest(input) {
  const provider = input.provider || 'europepmc';
  if (provider !== 'europepmc' && (input.anyPhrases || input.excludePhrases)) throw new Error('任一词组及排除词组仅适用于 Europe PMC。');
  const active = Object.fromEntries(Object.entries(input).filter(([key]) => key !== 'provider'));
  if (['pubmed', 'plos', 'openaire'].includes(provider)) {
    const { doi } = onlineQuery(active);
    if (active.from || active.to) throw new Error('这个来源不支持按日期检索。');
    if (doi) active.doi = doi;
    if (provider !== 'pubmed') {
      if (active.author || active.journal) throw new Error('这个来源支持关键词、题名或完整 DOI。');
      if (doi && (active.title || active.terms)) throw new Error('完整 DOI 查询仅使用 DOI，请清空其他条件。');
      const url = provider === 'plos' ? plosRequest(active) : openaireRequest(active);
      return { provider, url, doi, singleton: false };
    }
  }
  if (provider === 'pubmed') {
    const clauses = [];
    for (const [key, field] of Object.entries({ terms: '[All Fields]', title: '[Title]', author: '[Author]', journal: '[Journal]', doi: '[DOI]' })) {
      const raw = active[key] ?? '';
      if (typeof raw !== 'string') throw new Error('检索字段格式无效。');
      const value = raw.trim();
      if (key !== 'doi' && value.length > ONLINE_TEXT_LIMIT || /[\p{Cc}\p{Cf}]/u.test(value)) throw new Error('每个检索字段最多 160 字，请检查输入。');
      if (value) {
        const name = (key === 'terms' || key === 'title') && productName(value);
        clauses.push(name ? '(' + name.online.map(term => phrase(term) + field).join(' OR ') + ')' : phrase(value) + field);
      }
    }
    if (!clauses.length) throw new Error('请输入至少一个检索条件。');
    const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
    url.search = new URLSearchParams({ db: 'pubmed', term: clauses.join(' AND '), retmax: String(ONLINE_LIMIT), retmode: 'json', sort: 'relevance' }).toString();
    return { provider, url, doi: doiValue(active.doi?.trim()), singleton: false };
  }
  if (provider === 'datacite' && ['terms', 'author', 'journal', 'from', 'to'].some(key => active[key])) throw new Error('DataCite 在线检索支持题名或完整 DOI。');
  const { query, doi } = onlineQuery(active);
  if (provider === 'europepmc') {
    const url = new URL(API_URL);
    url.search = new URLSearchParams({ query, format: 'json', resultType: 'lite', pageSize: String(ONLINE_LIMIT) }).toString();
    return { provider, url, doi, singleton: false };
  }
  if (provider !== 'crossref' && provider !== 'datacite') throw new Error('请选择有效的检索来源。');
  const url = new URL(provider === 'crossref' ? 'https://api.crossref.org/works' : 'https://api.datacite.org/dois');
  if (doi) {
    if (['terms', 'title', 'author', 'journal', 'from', 'to'].some(key => active[key]?.trim())) throw new Error('完整 DOI 查询仅使用 DOI，请清空其他条件。');
    url.pathname += '/' + encodeURIComponent(doi);
  } else if (provider === 'crossref') {
    const bibliography = [active.title, active.terms].map(value => value?.trim()).filter(Boolean).join(' ');
    const filters = ['type:journal-article'];
    if (active.from) filters.push('from-pub-date:' + active.from);
    if (active.to) filters.push('until-pub-date:' + active.to);
    url.searchParams.set('filter', filters.join(','));
    url.searchParams.set('rows', String(ONLINE_LIMIT));
    if (bibliography) url.searchParams.set('query.bibliographic', bibliography);
    if (active.author?.trim()) url.searchParams.set('query.author', active.author.trim());
    if (active.journal?.trim()) url.searchParams.set('query.container-title', active.journal.trim());
  } else {
    url.searchParams.set('query', 'types.resourceTypeGeneral:(JournalArticle OR Preprint) AND titles.title:' + phrase(active.title.trim()));
    url.searchParams.set('page[size]', String(ONLINE_LIMIT));
  }
  return { provider, url, doi, singleton: Boolean(doi) };
}

async function fetchPubmed(url, doi, signal, fetchImpl) {
  const request = async address => {
    const waitForSlot = pubmedRequestTail;
    let release;
    pubmedRequestTail = new Promise(resolve => { release = resolve; });
    await waitForSlot;
    const now = Date.now();
    const wait = Math.max(0, (fetchPubmed.lastRequestAt ?? 0) + 350 - now);
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    fetchPubmed.lastRequestAt = Date.now();
    release();
    const response = await fetchImpl(address, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
    if (response.status === 429) throw Object.assign(new Error('PubMed 暂时限制检索频率，请稍后重试。'), { rateLimited: true });
    if (!response.ok) throw new Error('PubMed 分页请求失败，请稍后重试。');
    const body = await response.json();
    if (body?.error || body?.errors?.length) throw new Error('PubMed 返回了无法读取的结果。');
    return body;
  };
  const search = await request(url);
  const ids = search?.esearchresult?.idlist;
  const countText = search?.esearchresult?.count;
  if (!Array.isArray(ids) || ids.length > ONLINE_LIMIT || ids.some(id => !/^\d{1,12}$/.test(id)) || !/^\d+$/.test(String(countText ?? ''))) throw new Error('PubMed 返回了无法读取的结果。');
  if (!ids.length) return { hitCount: Number(countText), items: [] };
  const summaryUrl = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
  summaryUrl.search = new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json' }).toString();
  const summary = await request(summaryUrl);
  const result = summary?.result;
  if (!result || !Array.isArray(result.uids) || ids.some(id => !result.uids.includes(id))) throw new Error('PubMed 题录分页不完整，请重试。');
  const items = ids.map(id => {
    const row = result[id];
    if (!row || String(row.uid) !== id) throw new Error('PubMed 题录分页不完整，请重试。');
    const authors = Array.isArray(row.authors) ? row.authors.slice(0, 30).map(person => person?.name).filter(name => typeof name === 'string').join(', ') : '';
    const year = String(row.pubdate ?? '').match(/\b(?:19|20|21)\d{2}\b/)?.[0] ?? null;
    const doi = Array.isArray(row.articleids) ? row.articleids.find(item => item?.idtype === 'doi')?.value : null;
    return onlineCitation({ provider: 'pubmed', pmid: id, title: row.title, authors, journal: row.fulljournalname || row.source, doi, year });
  }).filter(row => row && (!doi || row.doi === doi));
  return { hitCount: Number(countText), items: [...new Map(items.map(row => [row.id, row])).values()] };
}

function providerResult(rows, count, normalize, doi, singleton) {
  if (!Array.isArray(rows)) throw new Error('结果格式无效。');
  const items = rows.slice(0, ONLINE_LIMIT).map(normalize).filter(row => row && (!doi || row.doi === doi));
  const hitCount = singleton ? items.length : Number.isSafeInteger(count) && count >= 0 ? count : null;
  return { hitCount, items: [...new Map(items.map(row => [row.id, row])).values()] };
}
function dateParts(parts) {
  if (!Array.isArray(parts) || !parts.every(Number.isSafeInteger)) return { publishedAt: null, year: null };
  const [year, month, day] = parts;
  const publishedAt = parts.length === 3 ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;
  return { publishedAt, year: String(year ?? '') };
}
function crossrefRow(row) {
  if (row?.type !== 'journal-article' && !(row?.type === 'posted-content' && row.subtype === 'preprint')) return null;
  const authors = Array.isArray(row.author) ? row.author.slice(0, 30).map(person =>
    [person?.given, person?.family].filter(value => typeof value === 'string').join(' ')).filter(Boolean).join(', ') : '';
  return onlineCitation({ provider: 'crossref', doi: row.DOI, title: Array.isArray(row.title) ? row.title[0] : null,
    publicationType: row.type === 'journal-article' ? 'journal' : 'preprint',
    journal: Array.isArray(row['container-title']) ? row['container-title'][0] : null, authors,
    ...dateParts((row.published ?? row.issued)?.['date-parts']?.[0]) });
}
function dataciteRow(row) {
  const item = row?.attributes;
  if (row?.type !== 'dois' || !['JournalArticle', 'Preprint'].includes(item?.types?.resourceTypeGeneral)) return null;
  const title = Array.isArray(item.titles) ? item.titles[0]?.title : null;
  const authors = Array.isArray(item.creators) ? item.creators.slice(0, 30).map(person => person?.name).filter(value => typeof value === 'string').join(', ') : '';
  return onlineCitation({ provider: 'datacite', doi: item.doi ?? row.id, title, authors, year: String(Number.isSafeInteger(item.publicationYear) ? item.publicationYear : ''),
    publicationType: item.types.resourceTypeGeneral === 'JournalArticle' ? 'journal' : 'preprint',
    journal: item.container?.title });
}
