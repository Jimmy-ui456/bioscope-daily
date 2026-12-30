import { noticeNotes } from './publication-notices.js?v=0.2.206';
import { isRetracted, publicationNotice, paperPmcid, validPublicationDate, europePmcDateNote } from './core.js?v=0.2.206';
import { catalogCitation } from './library-catalog.js?v=0.2.206';
import { versionFor } from './catalog-versions.js?v=0.2.206';
import { ONLINE_SOURCES } from './online-search.js?v=0.2.206';
import { DISCOVERY_SOURCES } from './discovery.js?v=0.2.206';
import { authorsOf, fieldText, originalDoi, originalUrl, risRecord } from './report-ris.js?v=0.2.206';

const sources = { ...ONLINE_SOURCES, ...DISCOVERY_SOURCES, doaj: 'DOAJ' };
const sections = { current: '近期', earlier: '往期', extra: '补充来源', archive: '历史题录', preview: '在线摘要' };
const types = { JOUR: '期刊记录', MANSCPT: '预印本', GEN: '类型未核实' };
const columns = ['序号', '题名', '作者', '期刊', '发表日期或年份', '类型', '版本', 'DOI', 'PMID', 'PMCID',
  '来源', '检索范围', '来源链接', '关联期刊 DOI', '其他来源编号', '出版提示及来源'];
const contentType = { ris: 'application/x-research-info-systems', csv: 'text/csv' };

function published(paper) {
  if (validPublicationDate(paper.publishedAt)) return paper.publishedAt;
  const year = Number.isInteger(paper.year) ? String(paper.year) : paper.year || paper.publishedAt;
  return typeof year === 'string' && /^[1-9]\d{3}$/u.test(year) ? year : '';
}

function recordId(p) {
  const id = p.sourceId;
  if (typeof id !== 'string') return '';
  if (p.provider === 'openalex' && /^W[1-9]\d+$/u.test(id)) return 'OpenAlex: ' + id;
  if (p.provider === 'doaj' && /^[a-f0-9]{32}$/u.test(id)) return 'DOAJ: ' + id;
  if (p.provider === 'arxiv' && /^\d{4}\.\d{4,5}$/u.test(id)) return 'arXiv: ' + id;
  if (['PPR', 'AGR', 'ETH'].includes(p.source) && /^[a-zA-Z0-9_.-]{1,100}$/u.test(id)) return p.source + ': ' + id;
  return '';
}

function publicationKind(p) {
  if (p.isPreprint || p.source === 'PPR' || p.publicationType === 'preprint' || p.type === '预印本') return 'MANSCPT';
  if (['期刊论文', '综述'].includes(p.type) || p.publicationType === 'journal' ||
      ['MED', 'PMC'].includes(p.source) || ['plos', 'crossref', 'doaj'].includes(p.provider)) return 'JOUR';
  return 'GEN';
}

// The export uses only public citation fields. Search strings, votes, notes,
// translations and online abstracts never enter a row.
export function exportCitation({ paper, section, archivePosition }, bylines, skipArchiveAuthors = false) {
  if (!Object.hasOwn(sections, section) || isRetracted(paper)) throw Error('题录状态发生变化，请重新检索。');
  const archived = section === 'archive';
  const raw = archived ? (skipArchiveAuthors ? '' : bylines?.[archivePosition] ?? paper.authors) : paper.authors;
  const source = Object.hasOwn(sources, paper.provider) ? sources[paper.provider] : fieldText(paper.collection || paper.source, 200);
  const title = fieldText(paper.title, 4000);
  const url = originalUrl(archived ? catalogCitation(paper)?.url : paper.url);
  if (!title || !url) throw Error('题名或原文链接无法核对，已停止导出。');
  const authors = raw === '作者信息未提供' ? '' : fieldText(raw, 32000);
  const journal = ['期刊信息未提供', '预印本平台'].includes(paper.journal) ? '' : fieldText(paper.journal, 1000);
  const pmid = typeof paper.pmid === 'string' && /^[1-9]\d{0,11}$/u.test(paper.pmid) ? paper.pmid : '';
  const link = versionFor(paper);
  const version = Number.isSafeInteger(paper.version) && paper.version > 0 ? 'v' + paper.version : '';
  return { title, journal, authors, source, scope: sections[section], date: published(paper), kind: publicationKind(paper),
    notices: [...noticeNotes(publicationNotice(paper)), europePmcDateNote(paper)].filter(Boolean),
    url, doi: originalDoi(paper.doi), recordId: recordId(paper), pmid, pmcid: paperPmcid(paper) || '', version, publishedDoi: originalDoi(paper.publishedDoi || (link?.isPreprint ? link.other : '')) };
}

function citationRis(p, verifiedMed) {
  const names = p.source === 'Europe PMC' || (p.source === 'PubMed' && !p.authors.includes(';'))
    ? authorsOf({ authors: p.authors, collection: p.source }, verifiedMed)
    : p.authors.split(/;\s*/u).map(name => name.trim()).filter(Boolean);
  return risRecord([
    ['TY', p.kind], ['TI', p.title], ...names.map(name => ['AU', name]), ['T2', p.journal],
    ['PY', p.date.length === 10 ? p.date.replaceAll('-', '/') + '/' : p.date],
    ['DO', p.doi], ['UR', p.url], ['DP', p.source],
    ['N1', p.kind === 'MANSCPT' ? 'Preprint' + (p.version ? ' ' + p.version : '') : ''],
    ['N1', p.pmid && 'PMID: ' + p.pmid], ['N1', p.pmcid && 'PMCID: ' + p.pmcid],
    ['N1', p.recordId],
    ['N1', p.publishedDoi && 'Published DOI: ' + p.publishedDoi],
    ...p.notices.map(text => ['N1', text]),
  ]);
}

function cell(value) {
  // Quote the entire cell and make formula-like prefixes literal even if a
  // spreadsheet strips whitespace, punctuation variants or invisible marks.
  const text = String(value);
  const literal = /^[\s\p{Cf}\p{Cc}]*[=+@-]/u.test(text.normalize('NFKC')) ? "'" + text : text;
  return '"' + literal.replaceAll('"', '""') + '"';
}
const csvLine = values => values.map(cell).join(',') + '\r\n';
const citationCsv = (p, n) => csvLine([n, p.title, p.authors, p.journal, p.date, types[p.kind], p.version,
  p.doi, p.pmid, p.pmcid, p.source, p.scope, p.url, p.publishedDoi, p.recordId, p.notices.join(' | ')]);

// Offer contiguous ranges for readers who cannot load a full-library
// spreadsheet in one pass. Offsets refer to the current filtered order.
export function catalogBatches(total) {
  const size = 25000;
  if (!Number.isSafeInteger(total) || total <= size) return [];
  return Array.from({ length: Math.ceil(total / size) }, (_, i) => ({
    key: 'part-' + (i + 1), start: i * size, end: Math.min((i + 1) * size, total),
  }));
}

// Keep large result sets out of the DOM. Encode small batches and give the
// reader a chance to cancel between them before offering any download.
export async function catalogFile(rows, { format, bylines, skipArchiveAuthors = false, progress, signal, offset = 0 } = {}) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw Error('请重新选择导出范围。');
  if (!['csv', 'ris'].includes(format) || !rows.length) throw Error('请选择有结果的导出范围。');
  const parts = format === 'csv' ? ['\uFEFF' + csvLine(columns)] : [];
  let missingAuthors = 0;
  for (let start = 0; start < rows.length; start += 500) {
    signal?.throwIfAborted();
    const end = Math.min(start + 500, rows.length);
    let part = '';
    for (let n = start; n < end; n++) {
      const p = exportCitation(rows[n], bylines, skipArchiveAuthors);
      if (!p.authors) missingAuthors++;
      const verifiedMed = rows[n].fromPreviewByline === true && p.authors === rows[n].paper.authors;
      part += format === 'csv' ? citationCsv(p, offset + n + 1) : (n ? '\r\n' : '') + citationRis(p, verifiedMed);
    }
    parts.push(new Blob([part]));
    progress?.(end, rows.length);
    if (end < rows.length) await new Promise(resolve => setTimeout(resolve, 0));
  }
  signal?.throwIfAborted();
  return { file: new Blob(parts, { type: contentType[format] + ';charset=utf-8' }), count: rows.length, missingAuthors };
}
