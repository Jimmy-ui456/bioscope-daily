import { TOPICS, cleanDoi, canonicalPmcid, paperPmcid, beijingDay, dayBefore, validPublicationDate, isRetracted } from './core.js?v=0.2.207';
import { translationLookupKeys, validEnrichment, readingAvailability } from './enrichment.js?v=0.2.207';
import { compileReaderQuery } from './reader-query.js?v=0.2.207';
import { productName, bilingualExpansion, shortFormExpansion, shortSearchTerm, markSearchTerms, chemicalBoundary, compoundText } from './search-terms.js?v=0.2.207';
import { phraseOffset } from './reading-hit.js?v=0.2.207';
export function paperKind(paper) {
  if (paper.isPreprint) return 'preprint';
  if (paper.type === '综述') return 'review';
  return paper.type === '期刊论文' ? 'article' : 'other';
}
export function journalName(paper) { return String(paper.journal || '期刊信息未提供').trim() || '期刊信息未提供'; }
export function readingBasePapers(papers, { view, topics, bookmarks, earlier = [] }) {
  if (view === 'bookmarks') {
    const saved = new Set(bookmarks);
    return papers.concat(earlier).filter(paper => saved.has(paper.id));
  }
  const pool = view === 'earlier' ? earlier : papers;
  return pool.filter(paper => paper.topics.some(topic => topics.includes(topic)));
}
export function bilingualTabCount(papers, topic, catalog) {
  return papers.filter(p => (topic === 'all' || p.topics.includes(topic)) && readingAvailability(p, catalog).bilingual).length;
}
// A working original-language list can appear before its supplemental catalog.
export function incompleteTranslations(status, count) {
  if (count || status === 'ready') return null;
  if (status === 'idle') return { count: '…', label: '等待补充译文', hint: '载入后会按当前条件自动更新。' };
  return status === 'failed'
    ? { count: '—', label: '补充译文未能载入', hint: '可在页面上方重试，或调整筛选条件查看原文。' }
    : { count: '…', label: '正在载入补充译文', hint: '载入后会按当前条件自动更新。' };
}
export function papersForDownloadRanking(papers) {
  return papers.filter(paper => !isRetracted(paper));
}

function canonicalSearchDoi(value) {
  // Preserve the suffix, including punctuation and Unicode width. Identifier
  // matching must not apply the compatibility folding used for ordinary text.
  return /^10\.\d{4,9}\/[^\s\u0000-\u001f\u007f]+$/.test(value) ? cleanDoi(value) : null;
}
export function searchIdentifier(query) {
  const pmid = /^pmid\s*:\s*(\d+)$/i.exec(query);
  if (pmid) return { kind: 'pmid', value: pmid[1] };
  const taggedPmcid = /^pmcid\s*:\s*(?:PMC)?([1-9]\d*)$/i.exec(query);
  const pmcid = taggedPmcid ? `PMC${taggedPmcid[1]}` : canonicalPmcid(query);
  if (pmcid) return { kind: 'pmcid', value: pmcid };
  const candidate = query.replace(/^doi\s*:\s*/i, '');
  const bareHost = /^(?:doi\.org|dx\.doi\.org|pubmed\.ncbi\.nlm\.nih\.gov|europepmc\.org|pmc\.ncbi\.nlm\.nih\.gov)\//i.test(candidate);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) || bareHost) {
    try {
      if (/[\u0000-\u0020\u007f]/.test(candidate)) return null;
      const url = new URL(bareHost ? 'https://' + candidate : candidate);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
      const pathname = decodeURIComponent(url.pathname);
      if (url.hostname === 'doi.org' || url.hostname === 'dx.doi.org') {
        const doi = canonicalSearchDoi(pathname.slice(1));
        return doi ? { kind: 'doi', value: doi } : null;
      }
      if (url.hostname === 'pubmed.ncbi.nlm.nih.gov') {
        const match = /^\/(\d+)\/?$/.exec(pathname);
        return match ? { kind: 'pmid', value: match[1] } : null;
      }
      if (url.hostname === 'europepmc.org') {
        const med = /^\/article\/MED\/([1-9]\d{0,11})\/?$/i.exec(pathname);
        if (med) return { kind: 'pmid', value: med[1] };
      }
      const pathPattern = url.hostname === 'europepmc.org' ? /^\/article\/PMC\/([^/]+)\/?$/
        : url.hostname === 'pmc.ncbi.nlm.nih.gov' ? /^\/articles\/([^/]+)\/?$/ : null;
      const pmcMatch = pathPattern?.exec(url.pathname);
      const pmcid = pmcMatch && canonicalPmcid(decodeURIComponent(pmcMatch[1]));
      if (pmcid) return { kind: 'pmcid', value: pmcid };
    } catch { /* Malformed URLs remain ordinary text queries, never navigation. */ }
    return null;
  }
  const doi = canonicalSearchDoi(candidate);
  return doi ? { kind: 'doi', value: doi } : null;
}
const searchRows = new WeakMap();
export const coliAlias = /^(?:大肠杆菌|大肠埃希(?:氏)?菌|escherichia coli|e\.?\s*coli)$/iu;
export const coliName = /(?:大肠杆菌|大肠埃希(?:氏)?菌|\b(?:escherichia\s+coli|e\.?\s*coli)\b)/iu;

// Only split two complete, known names. Keep title phrases, identifiers
// and internal signs such as D-(+)-panthenol intact in every search view.
export function pairedNames(raw) {
  if (raw.length > 512 || raw.includes('"') || !coliName.test(raw)) return [raw];
  const text = raw.replace(/\s+/gu, ' ');
  for (const split of text.matchAll(/ ?[+＋] ?| /gu)) {
    const a = text.slice(0, split.index), b = text.slice(split.index + split[0].length);
    const other = coliAlias.test(a) ? b : coliAlias.test(b) ? a : '';
    if (other && bilingualExpansion(other)) return [a, b];
  }
  return [raw];
}

function searchableText(value) {
  return (typeof value === 'string' || typeof value === 'number' ? String(value) : '')
    .normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}
function matchIdentifier(identifier) {
  if (identifier.kind === 'doi') return paper => {
    const stored = typeof paper.doi === 'string' ? searchIdentifier(paper.doi.trim()) : null;
    if (stored?.kind === 'doi' && stored.value === identifier.value) return true;
    // A preprint may explicitly link to a journal DOI. Do not replace its own identifier.
    return (paper.provider === 'arxiv' || paper.provider === 'biorxiv')
      && typeof paper.publishedDoi === 'string' && canonicalSearchDoi(paper.publishedDoi) === identifier.value;
  };
  if (identifier.kind === 'pmid') return paper => {
    const value = typeof paper.pmid === 'string' ? paper.pmid.trim()
      : Number.isSafeInteger(paper.pmid) && paper.pmid >= 0 ? String(paper.pmid) : null;
    return value === identifier.value;
  };
  return paper => paperPmcid(paper) === identifier.value;
}
// Search only needs the first valid title and abstract. Do not copy a full
// paper or its analysis on each keystroke. Always recheck the actual record
// because a catalog or embedded translation can change in place.
function searchTranslation(paper, catalog, keys) {
  if (validEnrichment(paper, paper.enrichment)) return paper.enrichment;
  for (const key of keys) {
    const item = catalog[key];
    if (validEnrichment(paper, item)) return item;
  }
}
function paperSearchRow(paper, catalog) {
  const saved = searchRows.get(paper);
  const { id, title, abstract, doi, pmid } = paper;
  const sameSource = saved && saved.id === id && saved.title === title && saved.abstract === abstract &&
    saved.doi === doi && saved.pmid === pmid;
  const keys = sameSource ? saved.keys : translationLookupKeys(paper);
  const translation = searchTranslation(paper, catalog, keys);
  const fields = [title, abstract, translation?.titleZh, translation?.abstractZh,
    paper.authors, paper.journal, doi, pmid];
  if (Array.isArray(paper.topics)) for (const key of paper.topics) {
    const topic = TOPICS.find(item => item.id === key);
    fields.push(key, topic?.name, topic?.en);
  }
  if (paper.provider === 'arxiv' || paper.provider === 'biorxiv' || paper.provider === 'openalex') {
    fields.push(paper.sourceId, paper.publishedDoi);
  }
  if (sameSource && saved.fields.length === fields.length && fields.every((v, i) => v === saved.fields[i])) return saved;
  const normalized = fields.map(searchableText);
  const next = { id, title, abstract, doi, pmid, keys, fields, text: normalized.join(' '), titleAbstract: normalized.slice(0, 4) };
  searchRows.set(paper, next);
  return next;
}
export function titleAbstractFields(paper, catalog = {}) {
  return paperSearchRow(paper, catalog).titleAbstract;
}
// A phrase must occur in one title or abstract, never across two fields.
const fieldMatch = (field, term) => shortSearchTerm(term) || chemicalBoundary(term)
  ? phraseOffset(field, term, true) >= 0 : compoundText(field, term);
const inTitleAbstract = (row, term) => row.titleAbstract.some(field => fieldMatch(field, term));
const offeredExpansion = term => shortFormExpansion(term) || bilingualExpansion(term);

export function readingSearchResults(papers, query, catalog = {}, { suggestBilingual = false, locate = false, titleFirst = false } = {}) {
  const raw = typeof query === 'string' || typeof query === 'number' ? String(query).trim() : '';
  if (!raw) return { papers: papers.slice() };
  const id = searchIdentifier(raw);
  if (id) return { papers: papers.filter(matchIdentifier(id)) };
  const parts = pairedNames(raw);
  let needsText = false, invalidField = false;
  const matchTerm = (value, quoted) => {
    const field = !quoted && /^(?:TIAB|题名摘要)\s*[:：]\s*(.*)$/isu.exec(value);
    if (field) {
      const term = searchableText(field[1].trim().replace(/^"([^"]+)"$/u, '$1'));
      if (!term || term.includes('"')) invalidField = true;
      needsText = true;
      return (_, row, hits) => {
        const ok = inTitleAbstract(row, term);
        if (ok && hits) hits.push(term);
        return ok;
      };
    }
    const identifier = searchIdentifier(value);
    if (identifier) return matchIdentifier(identifier);
    needsText = true;
    const term = searchableText(value);
    const name = !quoted && productName(term);
    if (name || (!quoted && coliAlias.test(term))) return (_, row, hits) => {
      for (const field of row.titleAbstract) {
        const match = field.match(name ? name.match : coliName);
        if (match) { if (hits) hits.push(match[0]); return true; }
      }
      return false;
    };
    if (parts.length === 2) {
      const names = [term, ...bilingualExpansion(term).terms.map(searchableText)];
      return (_, row, hits) => {
        const found = names.find(t => row.titleAbstract.some(field =>
          phraseOffset(field, t, true) >= 0 && compoundText(field, t)));
        if (found && hits) hits.push(found);
        return Boolean(found);
      };
    }
    return (_, row, hits) => {
      const ok = shortSearchTerm(term) ? inTitleAbstract(row, term) : fieldMatch(row.text, term);
      if (ok && hits) hits.push(term);
      return ok;
    };
  };
  const { test, error, compound } = compileReaderQuery(parts.join(' AND '), matchTerm, { traceAlternatives: titleFirst });
  if (error) return { papers: [], error };
  if (invalidField) return { papers: [], error: '请在 TIAB: 后输入完整的题名或摘要词组。' };
  const expansion = suggestBilingual && !compound && !productName(raw) && offeredExpansion(raw);
  const terms = expansion && expansion.terms.map(searchableText);
  let extra = 0;
  const matches = [], priority = [];
  const trace = titleFirst && needsText ? [] : null;
  for (const paper of papers) {
    const row = needsText ? paperSearchRow(paper, catalog) : null;
    if (trace) trace.length = 0;
    if (!test(paper, row, trace)) {
      if (terms && terms.some(term => inTitleAbstract(row, term))) extra++;
      continue;
    }
    const fields = row?.titleAbstract;
    const promote = trace && fields[1] && !isRetracted(paper) &&
      trace.some(term => term && (fieldMatch(fields[0], term) || fieldMatch(fields[2], term)));
    (promote ? priority : matches).push(paper);
  }
  const result = { papers: matches, compound };
  // The default date order only needs evidence for the displayed rows.
  const matchedTerms = paper => {
    const hits = [];
    return test(paper, paperSearchRow(paper, catalog), hits) ? markSearchTerms(hits) : [];
  };
  if (locate && needsText) result.matchedTerms = matchedTerms;
  if (trace) {
    result.papers = priority.concat(matches);
    result.titleFirstCount = priority.length;
  }
  if (extra) result.expansion = { ...expansion, extra };
  if (suggestBilingual && compound && raw.includes(' OR TIAB:')) {
    const firstTerm = raw.slice(0, raw.indexOf(' OR TIAB:'));
    if (offeredExpansion(firstTerm)?.query === raw) result.originalTerm = firstTerm;
  }
  return result;
}
export function searchReadingPapers(papers, query, catalog = {}) {
  return readingSearchResults(papers, query, catalog).papers;
}

// Suggest AND only for a plain, whitespace-separated list of ordinary words.
export function suggestAndSearch(papers, query, catalog = {}) {
  if (typeof query !== 'string' || query.length > 240) return null;
  const words = query.normalize('NFKC').trim().split(/\s+/u);
  if (words.length < 2 || words.length > 6 || words.some(word =>
    /^(?:AND|OR|NOT|DOI|PMID|PMCID|PMC\d+)$/iu.test(word) ||
    !/^\p{L}[\p{L}\p{M}\p{N}]*(?:-[\p{L}\p{M}\p{N}]+)*$/u.test(word))) return null;
  const suggestion = words.join(' AND ');
  const count = searchReadingPapers(papers, suggestion, catalog).length;
  return count > 0 ? { query: suggestion, count } : null;
}

// Keep the composing input node in place. Browsers differ on whether the final
// input arrives before or after compositionend, so apply that final value once.
export function createSearchInputController(apply) {
  let composing = false, originalValue = null, trailingCompositionInput = null;
  return event => {
    const value = event.target?.value;
    if (typeof value !== 'string') return false;
    if (event.type === 'compositionstart') {
      composing = true; originalValue = value; trailingCompositionInput = null;
      return false;
    }
    if (event.type === 'compositionend') {
      const changed = originalValue === null || value !== originalValue;
      composing = false; originalValue = null; trailingCompositionInput = { target: event.target, value };
      if (changed) apply(value);
      return changed;
    }
    if (event.type !== 'input') return false;
    if (composing || event.isComposing) {
      composing = true; trailingCompositionInput = null;
      return false;
    }
    if (trailingCompositionInput !== null) {
      const alreadyApplied = event.target === trailingCompositionInput.target && value === trailingCompositionInput.value;
      trailingCompositionInput = null;
      if (alreadyApplied) return false;
    }
    apply(value);
    return true;
  };
}
export function filterReadingPapers(papers, filters, now = new Date()) {
  const end = beijingDay(now);
  const start = filters.days ? dayBefore(filters.days - 1, now) : null;
  const byDiscovery = filters.dateBasis === 'discovered';
  const selected = papers.filter(p => {
    if (start) {
      const date = byDiscovery ? discoveryDay(p, now) : p.publishedAt;
      if (!validPublicationDate(date) || date < start || date > end) return false;
    }
    return (filters.journal === 'all' || journalName(p) === filters.journal) &&
      (filters.kind === 'all' || paperKind(p) === filters.kind) &&
      (filters.abstract === 'all' || (filters.abstract === 'available' ? Boolean(p.abstract?.trim()) : !p.abstract?.trim()));
  });
  if (byDiscovery) selected.sort((a, b) => discoveryTime(b, now) - discoveryTime(a, now));
  return selected;
}

function discoveryTime(paper, now) {
  const raw = paper.discoveredAt;
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw) || !validPublicationDate(raw.slice(0, 10))) return -Infinity;
  const time = Date.parse(raw);
  return Number.isFinite(time) && time <= now.getTime() ? time : -Infinity;
}

export function discoveryDay(paper, now = new Date()) {
  const time = discoveryTime(paper, now);
  return Number.isFinite(time) ? beijingDay(new Date(time)) : null;
}
