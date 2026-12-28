import { isRetracted, cleanDoi, paperPmcid } from './core.js?v=0.2.172';
import { discoveryKeys } from './discovery.js?v=0.2.172';
import { savedCatalogScope, workKeys } from './library-catalog.js?v=0.2.172';
const allowed = ['doi.org','europepmc.org','pubmed.ncbi.nlm.nih.gov','arxiv.org','www.biorxiv.org'];
export function canCompare(paper) {
  if (!paper || typeof paper !== 'object' || ['id','title','abstract'].some(k => typeof paper[k] !== 'string' || !paper[k].trim()) || isRetracted(paper)) return false;
  if (typeof paper.url !== 'string') return false;
  try {
    const u = new URL(paper.url);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && allowed.includes(u.hostname)
      && u.pathname.length > 1 && !/[\\\u0000-\u001f]/.test(paper.url);
  } catch { return false; }
}
function comparisonKeys(paper) {
  const keys = discoveryKeys(paper);
  const pmcid = paperPmcid(paper);
  if (pmcid) keys.push('pmc:' + pmcid);
  if (paper.source && paper.sourceId) keys.push('source:' + paper.source + ':' + paper.sourceId);
  return keys;
}
export function toggleComparison(picks, paper) {
  const list = Array.isArray(picks) ? picks : [];
  if (!canCompare(paper)) return { picks: list, status: 'invalid' };
  if (list.some(p => p.id === paper.id)) return { picks: list.filter(p => p.id !== paper.id), status: 'removed' };
  const keys = new Set(comparisonKeys(paper));
  if (list.some(p => comparisonKeys(p).some(k => keys.has(k)))) return { picks: list, status: 'duplicate' };
  if (list.length >= 3) return { picks: list, status: 'full' };
  return { picks: [...list, paper], status: 'added' };
}
function same(a, b) {
  return a.id === b.id && a.title === b.title && a.abstract === b.abstract && a.url === b.url
    && cleanDoi(a.doi) === cleanDoi(b.doi) && a.pmid === b.pmid && a.version === b.version
    && a.catalogPreview === b.catalogPreview && paperPmcid(a) === paperPmcid(b)
    && (!a.catalogPreview || (a.source === b.source && a.sourceId === b.sourceId &&
      a.publishedAt === b.publishedAt && a.isPreprint === b.isPreprint));
}
export function comparisonById(papers, id) {
  const matches = papers.filter(p => p?.id === id);
  if (matches.length && matches.every(p => canCompare(p) && same(p, matches[0]))) return matches[0];
}
// Resolve the original source independently of which search is still visible.
export function comparisonBookmark(paper, { citation, bookmarks, online, local = [], bound }) {
  const remote = Boolean(paper?.catalogPreview || paper?.provider);
  if (!canCompare(paper) || (remote && !citation)) return { status: 'unavailable' };
  const record = remote ? { ...paper, id: citation.id } : paper;
  const known = local.concat(online);
  if ((!remote && bound?.has(paper.id)) ||
      savedCatalogScope([{ paper: record }], { bookmarks, online: known }).rows.length) return { status: 'saved' };
  // A shared identifier with inconsistent metadata is not permission to replace it.
  const keys = new Set(workKeys(record));
  if (known.some(item => workKeys(item).some(key => keys.has(key)))) return { status: 'conflict' };
  return { status: 'available', citation: remote ? citation : null };
}
export function refreshComparison(picks, current) {
  const rows = Array.isArray(current) ? current : [];
  return (Array.isArray(picks) ? picks : []).map(old => {
    const row = comparisonById(rows, old.id);
    return row && same(old, row) ? row : null;
  }).filter(Boolean);
}
