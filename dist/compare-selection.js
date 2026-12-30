import { isRetracted, cleanDoi, canonicalPmcid, paperPmcid, publicationNotice } from './core.js?v=0.2.205';
import { ONLINE_SAVE_LIMIT, onlineCitation } from './online-search.js?v=0.2.205';
import { discoveryKeys } from './discovery.js?v=0.2.205';
import { publicShareBase } from './report-navigation.js?v=0.2.205';
import { identifierPath, savedCatalogScope, workKeys } from './library-catalog.js?v=0.2.205';
import { togglePaperReference } from './paper-references.js?v=0.2.205';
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
const citationFields = ['id', 'title', 'abstract', 'url', 'pmid', 'version', 'catalogPreview', 'collection',
  'source', 'sourceId', 'provider', 'authors', 'journal', 'year', 'publishedAt', 'isPreprint', 'type',
  'publicationType', 'publishedDoi'];
function same(a, b) {
  return citationFields.every(field => a[field] === b[field]) &&
    cleanDoi(a.doi) === cleanDoi(b.doi) && paperPmcid(a) === paperPmcid(b);
}
export function comparisonById(papers, id) {
  const matches = papers.filter(p => p?.id === id);
  if (matches.length && matches.every(p => canCompare(p) && same(p, matches[0]))) return matches[0];
}

// The list includes every expanded panel, even a pending or failed one.
// A group must match the entire visible set and keep the reader's page order.
export function openedComparison(ids, papers) {
  if (ids.length < 2 || ids.length > 3) return [];
  let picks = [];
  for (const id of ids) {
    if (!id) return [];
    const paper = comparisonById(papers, id);
    if (!paper?.catalogPreview || publicationNotice(paper) || !citationMatches(paper)) return [];
    const next = toggleComparison(picks, paper);
    if (next.status !== 'added') return [];
    picks = next.picks;
  }
  return picks;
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

function citationMatches(paper) {
  const { source, sourceId, pmid, url } = paper;
  const doi = cleanDoi(paper.doi), pmc = canonicalPmcid(paper.pmcid);
  if (/[?#]/.test(url) || (paper.doi && !doi) || (paper.pmcid && !pmc) ||
      (pmid && (typeof pmid !== 'string' || !/^[1-9]\d{0,11}$/.test(pmid))) ||
      (source === 'MED' && (!/^[1-9]\d{0,11}$/.test(sourceId) || (pmid && sourceId !== pmid))) ||
      (source === 'PMC' && (!canonicalPmcid(sourceId) || (pmc && canonicalPmcid(sourceId) !== pmc)))) return false;
  if (url.startsWith('https://doi.org/')) return Boolean(doi && cleanDoi(url) === doi);
  if (url.startsWith('https://pubmed.ncbi.nlm.nih.gov/')) return Boolean(pmid && url === 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/');
  if (url.startsWith('https://europepmc.org/')) return Boolean(source && sourceId && url === 'https://europepmc.org/article/' + source + '/' + sourceId);
  return Boolean(paper.provider && onlineCitation(paper)?.url === url);
}

// Resolve the displayed objects against the live sources, without consulting
// the shelf or silently dropping any member of the comparison.
export function comparisonRows(picks, { current = [], earlier = [], extras = [], preview }) {
  if (!Array.isArray(picks) || picks.length < 2 || picks.length > 3) return null;
  const rows = [], seen = [];
  for (const paper of picks) {
    if (toggleComparison(seen, paper).status !== 'added' || publicationNotice(paper) || !citationMatches(paper)) return null;
    seen.push(paper);
    if (paper.catalogPreview) {
      const row = preview?.(paper);
      if (!row) return null;
      rows.push(row);
    } else {
      const section = current.includes(paper) ? 'current' : earlier.includes(paper) ? 'earlier' : extras.includes(paper) ? 'extra' : '';
      if (!section) return null;
      rows.push({ paper, section });
    }
  }
  return rows;
}

// Only a complete, source-checked comparison can be appended in one write.
// Local references and online citations always stay on separate shelves.
export function comparisonBookmarks(rows, { bookmarks, resolve, lookup }) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 3) return null;
  let next = bookmarks;
  for (const { paper, section } of rows) {
    if (!['current', 'earlier'].includes(section) || paper.catalogPreview || paper.provider ||
        lookup(paper).status !== 'available') return null;
    const added = togglePaperReference(next, paper.id, resolve);
    if (added.length !== next.length + 1 || added.at(-1) !== paper.id) return null;
    next = added;
  }
  return next;
}

// Export rows can contain bylines and identifiers verified just for this tab.
// Append only the same source citations that individual save buttons use.
export function comparisonCitations(rows, picks, { online, lookup }) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 3 ||
      !Array.isArray(picks) || picks.length !== rows.length || online.length + rows.length > ONLINE_SAVE_LIMIT) return null;
  const next = [...online];
  for (const [i, paper] of picks.entries()) {
    const row = rows[i];
    if (row?.section !== 'preview' || !paper?.catalogPreview || paper.version || paper.isPreprint ||
        !['MED', 'PMC'].includes(paper.source)) return null;
    const { status, citation } = lookup(paper);
    if (status !== 'available' || !citation || row.paper?.id !== citation.id ||
        next.some(item => item.id === citation.id)) return null;
    if (!['source', 'sourceId', 'title', 'url', 'doi'].every(key =>
      citation[key] === paper[key] && citation[key] === row.paper[key])) return null;
    next.push(citation);
  }
  return next;
}

// Only use rows already checked for public comparison export. A discovery
// entry may not exist in any of the three searchable collections.
export function comparisonLink(rows, href) {
  if (!Array.isArray(rows) || rows.some(r => !r?.paper || isRetracted(r.paper) || publicationNotice(r.paper) ||
      !['current', 'earlier', 'preview'].includes(r.section))) return null;
  const ids = rows.map(({ paper }) => {
    if (paper.source === 'MED') return paper.pmid === paper.sourceId ? paper.pmid : null;
    if (paper.source === 'PMC') return paper.pmcid === paper.sourceId ? paper.pmcid : null;
    return cleanDoi(paper.doi);
  });
  const path = identifierPath(ids);
  if (!path) return null;
  let url;
  try {
    const base = publicShareBase(href);
    url = new URL(base);
    // For readers on a private path, require a configured public share base.
    if (base === href && !/^\/(?:bioscope-daily\/|reader\/)?(?:index\.html)?$/.test(url.pathname)) return null;
  } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
  url.search = '';
  url.hash = path;
  return url.href;
}
