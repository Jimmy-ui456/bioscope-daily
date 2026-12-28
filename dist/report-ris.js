import { noticeNotes } from './publication-notices.js?v=0.2.194';
import { cleanDoi, paperPmcid, publicationNotice, validPublicationDate } from './core.js?v=0.2.194';
import { recordLinks } from './paper-navigation.js?v=0.2.194';

const LINE_BREAK = '\r\n';

export function fieldText(value, limit) {
  if (typeof value !== 'string') return '';
  const flat = value.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/gu, ' ').trim();
  return flat.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
}

export function authorsOf(paper, verifiedMed = false) {
  const text = fieldText(paper.authors, 32000);
  if (!text || text === '作者信息未提供') return [];
  if (paper.collection === 'PubMed') {
    // Both PubMed readers join ESummary names with ", ". Preserve the
    // whole byline if a comma may belong to a person or an organization.
    const names = text.split(', ');
    if (names.length > 500 ||
        /\b(?:group|consortium|collaborators?|committee|team|network|university|institute|department|study|trial|society|foundation)\b/iu.test(text)) return [text];
    const parts = names.map(name => /^(\p{L}[\p{L}\p{M}'’ -]*) (\p{Lu}{1,4}(?: (?:Jr|Sr|II|III|IV))?)$/u.exec(name));
    return parts.every(Boolean) ? parts.map(([, family, initials]) => `${family},${initials}`) : [text];
  }
  const fromEuropePmc = paper.collection === 'Europe PMC';
  // Europe PMC's authorString lists authors separated by commas.
  return (fromEuropePmc ? text.split(',') : [text]).slice(0, 500).map(value => {
    const author = fieldText(value, 500);
    if (!fromEuropePmc) return author;
    const initials = /^([\p{L}\p{M}'’ -]+) ((?:\p{Lu}\.?){1,5})$/u.exec(author);
    if (initials && verifiedMed !== true && /^(?:\p{Lu}\.?){5}$/u.test(initials[2])) return author;
    return initials ? `${initials[1]},${initials[2]}` : author;
  }).filter(Boolean);
}

export function originalDoi(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\p{Cc}\p{Cf}]/u.test(value)) return '';
  const doi = value.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
  return cleanDoi(doi) ? doi : '';
}

export function originalUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || value.length > 4096 || /[\s\p{Cc}\p{Cf}]/u.test(value)) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? value : '';
  } catch { return ''; }
}

function paperRis(paper) {
  const preprint = paper.isPreprint === true || paper.source === 'PPR' || paper.type === '预印本';
  const type = preprint ? 'MANSCPT' : ['期刊论文', '综述'].includes(paper.type) ? 'JOUR' : 'GEN';
  const venue = fieldText(paper.journal, 1000);
  const pmcid = !preprint && recordLinks(paper).pmc ? paperPmcid(paper) : null;
  const fields = [
    ['TY', type],
    ['TI', fieldText(paper.title, 4000)],
    ...authorsOf(paper).map(author => ['AU', author]),
    ['T2', ['期刊信息未提供', '预印本平台'].includes(venue) ? '' : venue],
    ['PY', validPublicationDate(paper.publishedAt) ? paper.publishedAt.replaceAll('-', '/') + '/' : ''],
    ['DO', originalDoi(paper.doi)],
    ['UR', originalUrl(paper.url)],
    ['DP', fieldText(paper.collection || paper.source, 200)],
    ['N1', preprint ? 'Preprint' : ''],
    ...noticeNotes(publicationNotice(paper)).map(text => ['N1', text]),
    ['N1', typeof paper.pmid === 'string' && /^\d{1,20}$/.test(paper.pmid) ? `PMID: ${paper.pmid}` : ''],
    ['N1', pmcid && 'PMCID: ' + pmcid],
  ];
  return risRecord(fields);
}

export function risRecord(fields) {
  return [...fields.filter(([, value]) => value).map(([tag, value]) => `${tag}  - ${value}`), 'ER  - ', ''].join(LINE_BREAK);
}

export function reportRis(report) {
  // Report entries are frozen snapshots. Keep original order and versioned links.
  return (report?.papers ?? []).map(paperRis).join(LINE_BREAK);
}
