import { cleanDoi, plainText } from './core.js?v=0.2.118';

const LIMIT = 20;
const array = value => Array.isArray(value) ? value : value == null ? [] : [value];
function text(value, length = 2000) {
  const raw = value?.$ ?? value;
  return typeof raw === 'string' ? plainText(raw.slice(0, length)) : '';
}
function safeDoi(raw) {
  if (typeof raw !== 'string' || raw.length > 400 || /[\p{Cc}\p{Cf}\\?#<>"]/u.test(raw)) return null;
  const doi = cleanDoi(raw);
  return doi && !doi.split('/').some(s => !s || s === '.' || s === '..') ? doi : null;
}
export function openaireRequest(input) {
  const url = new URL('https://api.openaire.eu/search/publications');
  url.searchParams.set('format', 'json');
  url.searchParams.set('size', String(LIMIT));
  if (input.doi) {
    const doi = safeDoi(input.doi);
    if (!doi) throw new Error('请输入完整 DOI。');
    url.searchParams.set('doi', doi);
  } else {
    if (!input.title?.trim() && !input.terms?.trim()) throw new Error('请填写检索条件。');
    if (input.title?.trim()) url.searchParams.set('title', input.title.trim());
    if (input.terms?.trim()) url.searchParams.set('keywords', input.terms.trim());
    url.searchParams.set('sortBy', 'resultdateofacceptance,descending');
  }
  return url;
}

export function openaireCitation(value) {
  const row = value?.metadata?.['oaf:entity']?.['oaf:result'] ?? value;
  if (!row || typeof row !== 'object') return null;
  const saved = row.provider === 'openaire';
  const ids = saved ? [safeDoi(row.doi)] : array(row.pid)
    .filter(pid => (pid?.['@classid'] ?? pid?.['@class']) === 'doi').map(pid => safeDoi(pid.$));
  const distinct = [...new Set(ids.filter(Boolean))];
  if (distinct.length !== 1) return null;
  const [doi] = distinct;
  const titles = array(row.title);
  const title = text(titles.find(t => t?.['@classid'] === 'main title') ?? titles[0]);
  if (!title) return null;
  const authors = saved ? text(row.authors) : array(row.creator ?? row.author).slice(0, 20)
    .map(author => text(author?.fullname ?? author, 100)).filter(Boolean).join(', ').slice(0, 2000);
  const journal = text(row.journal?.journal ?? row.journal, 500);
  const year = /^\d{4}\b/.exec(text(saved ? row.year : row.dateofacceptance))?.[0] ?? null;
  return { id: 'openaire:doi:' + doi, provider: 'openaire', doi, title, year, authors, journal,
    url: 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/') };
}

export function openaireResults(json, doi) {
  const response = json?.response ?? json;
  const rawTotal = response?.header?.total;
  const total = rawTotal?.$ ?? rawTotal;
  const count = /^\d+$/.test(String(total)) && Number.isSafeInteger(Number(total)) ? Number(total) : null;
  const records = response?.results?.result;
  if (!records && count !== 0) throw new Error('OpenAIRE 返回了无法读取的结果。');
  const items = array(records).slice(0, LIMIT).map(openaireCitation).filter(item => item && (!doi || item.doi === safeDoi(doi)));
  return { hitCount: count, items: [...new Map(items.map(item => [item.id, item])).values()] };
}
