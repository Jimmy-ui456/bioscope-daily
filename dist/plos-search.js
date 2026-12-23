import { cleanDoi, plainText, validPublicationDate } from './core.js?v=0.2.147';

export const PLOS_LIMIT = 20;
const ENDPOINT = 'https://api.plos.org/search';
function phrase(value) {
  return '"' + value.replace(/([+\-&|!(){}\[\]^"~*?:\\/])/g, '\\$1') + '"';
}
function safeText(value, limit = 2000) {
  if (typeof value === 'string') return plainText(value.slice(0, limit));
  if (Array.isArray(value)) return value.slice(0, 30).map(item => typeof item === 'string' ? plainText(item.slice(0, 500)) : '').filter(Boolean).join(', ');
  return '';
}
function plosDoi(value) {
  if (typeof value !== 'string' || value.length > 400 || /[\p{Cc}\p{Cf}]/u.test(value)) return null;
  const doi = cleanDoi(value);
  return doi && !doi.split('/').some(part => !part || part === '.' || part === '..') && doi.startsWith('10.1371/') && /^10\.1371\/[a-z0-9._;()/-]+$/i.test(doi) ? doi : null;
}

export function plosRequest(input = {}) {
  const doi = input.doi ? plosDoi(input.doi) : null;
  if (input.doi && !doi) throw new Error('请输入有效的 PLOS DOI。');
  const clauses = [];
  if (doi) clauses.push(`id:${phrase(doi)}`);
  else {
    for (const [key, field] of [['terms', 'everything'], ['title', 'title']]) {
      const value = input[key] ?? '';
      if (typeof value !== 'string' || value.length > 160 || /[\p{Cc}\p{Cf}]/u.test(value)) throw new Error('PLOS 检索字段无效。');
      if (value.trim()) clauses.push(`${field}:${phrase(value.trim())}`);
    }
  }
  if (!clauses.length) throw new Error('请输入检索词或 PLOS DOI。');
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({ q: clauses.join(' AND '), fq: 'doc_type:full', fl: 'id,title,author,journal,publication_date,article_type,doc_type', rows: String(PLOS_LIMIT), start: '0', wt: 'json' }).toString();
  return url;
}

export function plosCitation(value) {
  if (value?.provider === 'plos') {
    value = { id: value.doi, title: value.title, author: value.authors, journal: value.journal,
      publication_date: value.publishedAt, article_type: value.articleType, doc_type: 'full' };
  }
  if (!value || typeof value !== 'object' || value.doc_type !== 'full') return null;
  const doi = plosDoi(value.id);
  const title = safeText(value.title);
  if (!doi || !title) return null;
  const rawDate = typeof value.publication_date === 'string' ? value.publication_date.slice(0, 10) : null;
  const publishedAt = validPublicationDate(rawDate) ? rawDate : null;
  const rawAuthors = Array.isArray(value.author) ? value.author : value.author ? [value.author] : [];
  return {
    provider: 'plos', id: `plos:doi:${doi}`, doi, title,
    authors: safeText(rawAuthors), journal: safeText(value.journal, 500),
    publishedAt, year: publishedAt ? publishedAt.slice(0, 4) : null,
    articleType: safeText(value.article_type, 120),
    url: `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`,
  };
}

// The PLOS API includes issue artwork among doc_type:full results.
// Apply this to new search results and imports. Existing saved links survive.
export function isPlosIssueImage(doi, title, type) {
  return /^10\.1371\/(?:image|issue)\./i.test(cleanDoi(doi) || '') ||
    /^plos\b.{0,100}\bissue image\b/i.test(title || '') || /^(?:issue image|cover image)$/i.test(type || '');
}

export function plosResults(json, doi) {
  const response = json?.response;
  if (!response || !Array.isArray(response.docs) || !Number.isSafeInteger(response.numFound) || response.numFound < 0) throw new Error('PLOS 返回了无法读取的结果。');
  const wanted = doi ? plosDoi(doi) : null;
  if (doi && !wanted) throw new Error('请输入有效的 PLOS DOI。');
  const items = response.docs.slice(0, PLOS_LIMIT).map(plosCitation).filter(item => item && !isPlosIssueImage(item.doi, item.title, item.articleType) && (!wanted || item.doi === wanted));
  return { hitCount: response.numFound, items: [...new Map(items.map(item => [item.id, item])).values()] };
}
