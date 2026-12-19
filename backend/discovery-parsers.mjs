import { plainText, cleanDoi, validPublicationDate } from '../dist/core.js';

function requiredObject(data, label) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError(`Malformed ${label} response`);
}
function date(value) { return validPublicationDate(value) ? value : null; }
function text(value) { return plainText(typeof value === 'string' ? value : ''); }
function withdrawn(record) {
  const s = `${record?.title || ''} ${record?.abstract || ''}`;
  return /\b(retracted|withdrawn|withdrawal)\b/i.test(s) || record?.is_retracted === true || record?.withdrawn === true;
}
export function parseOpenAlex(data) {
  requiredObject(data, 'OpenAlex');
  if (!Array.isArray(data.results)) throw new TypeError('Malformed OpenAlex results');
  return data.results.flatMap(r => {
    const m = /^https:\/\/openalex\.org\/(W[1-9]\d*)$/.exec(r?.id || '');
    const doi = cleanDoi(r?.doi);
    const publishedAt = date(r?.publication_date);
    if (!m || r.type !== 'article' || r.is_retracted !== false || withdrawn(r) || !doi || !publishedAt || !text(r.title)) return [];
    const pmid = /^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)\/?$/.exec(r.ids?.pmid || '')?.[1] || null;
    return [{ provider:'openalex', sourceId:m[1], title:text(r.title), publishedAt, abstract:'', doi, pmid, version:null, publishedDoi:null }];
  });
}
export function parseBioRxiv(data) {
  requiredObject(data, 'bioRxiv');
  if (data.messages?.[0]?.status !== 'ok' || !Array.isArray(data.collection)) throw new TypeError('Malformed bioRxiv collection');
  return data.collection.flatMap(r => {
    if (r?.server !== 'bioRxiv' || r.type !== 'new results' || !/^[1-9]\d{0,2}$/.test(String(r.version))) return [];
    const doi = cleanDoi(r.doi), publishedAt = date(r.date);
    if (!doi || !/^10\.(?:1101|64898)\/[\d.]+$/.test(doi) || withdrawn(r) || !publishedAt || !text(r.title)) return [];
    return [{ provider:'biorxiv', sourceId:doi, title:text(r.title), publishedAt, abstract:text(r.abstract), doi, pmid:null, version:Number(r.version), publishedDoi:cleanDoi(r.published),
      ...(r.license === 'cc_by' && text(r.authors) && !/[<>]/.test(r.abstract || '')
        ? { attribution: text(r.authors), rights: 'cc_by' } : {}) }];
  });
}
export function parseArxiv(xml) {
  if (typeof xml !== 'string' || !/<feed\b/.test(xml) || !/<\/feed>/.test(xml) || /<html\b/i.test(xml)) throw new TypeError('Malformed arXiv Atom feed');
  if (/<title>\s*Error\s*<\/title>/i.test(xml) || /arxiv\.org\/api\/errors/.test(xml)
      || (xml.match(/<entry\b/g) || []).length !== (xml.match(/<\/entry>/g) || []).length) throw new TypeError('Malformed arXiv message');
  const unesc = s => plainText(s.replace(/&#x([\da-f]+);/gi, (_,n) => '&#' + parseInt(n,16) + ';'));
  return [...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)].flatMap(([,e]) => {
    const val = tag => e.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`))?.[1] || '';
    const id = unesc(val('id')).match(/^https?:\/\/arxiv\.org\/abs\/(\d{4}\.\d{4,5})v([1-9]\d{0,2})$/i);
    const publishedAt = date(unesc(val('published')).slice(0,10)), title=text(unesc(val('title')));
    if (!id || !publishedAt || !title || withdrawn({title,abstract:val('summary')})) return [];
    const version = Number(id[2]);
    const authors = [...e.matchAll(/<author\b[^>]*>([\s\S]*?)<\/author>/g)]
      .map(([,a]) => unesc(a.match(/<name>([\s\S]*?)<\/name>/)?.[1] || '')).filter(Boolean);
    // Atom summary is text, not HTML. Keep mathematical angle brackets.
    const abstract = val('summary').replace(/&#x([\da-f]+);/gi, (_,n) => '&#' + parseInt(n,16) + ';')
      .replace(/&#(\d+);/g, (_,n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
      .replace(/\s+/gu, ' ').trim();
    return [{ provider:'arxiv', sourceId:id[1], title, publishedAt, abstract, doi:null,
      ...(authors.length ? { attribution: authors.join(', '), rights: 'arxiv_metadata' } : {}), pmid:null, version, publishedDoi:cleanDoi(e.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/)?.[1] || null) }];
  });
}
