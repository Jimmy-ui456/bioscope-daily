import { publicShareBase, requestedPublicReport } from './report-navigation.js?v=0.2.186';
import { sharedRecordIdentity } from './report-comparison.js?v=0.2.186';
import { paperPmcid, canonicalPmcid, cleanDoi, isRetracted, verifiedAbstractPmid } from './core.js?v=0.2.186';

export function recordLinks(paper) {
  const links = { pubmed: null, pmc: null };
  if (!paper || paper.isPreprint || (paper.doi && !cleanDoi(paper.doi))) return links;
  const med = ['Europe PMC', 'PubMed'].includes(paper.collection) && paper.source === 'MED' &&
    typeof paper.pmid === 'string' && /^[1-9]\d{0,11}$/u.test(paper.pmid) && paper.sourceId === paper.pmid;
  const pmcid = paperPmcid(paper);
  const archive = paper.collection === 'Europe PMC' && paper.source === 'PMC' &&
    pmcid && pmcid === canonicalPmcid(paper.sourceId);
  if ((!med && !archive) || (paper.pmcid && (!pmcid || canonicalPmcid(paper.pmcid) !== pmcid))) return links;
  const pmid = med ? paper.pmid : verifiedAbstractPmid(paper);
  if (pmid) links.pubmed = 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/';
  if (pmcid && /^PMC[1-9]\d{0,11}$/u.test(pmcid)) links.pmc = 'https://pmc.ncbi.nlm.nih.gov/articles/' + pmcid + '/';
  return links;
}

function paperIdentity(value) {
  if (typeof value !== 'string' || value.length > 2004 || /[\p{Cc}\p{Cf}]/u.test(value)) return null;
  if (value.startsWith('doi:')) {
    const raw = value.slice(4);
    if (!/^10\.\d{4,9}\/\S+$/u.test(raw)) return null;
    const { doi } = sharedRecordIdentity({ doi: raw });
    return doi ? { kind: 'doi', value: doi } : null;
  }
  const pmid = /^pmid:(\d{1,20})$/.exec(value);
  if (pmid) return { kind: 'pmid', value: pmid[1] };
  const source = /^epmc:([A-Z][A-Z0-9]{1,11}:[\w.:-]{1,160})$/u.exec(value);
  return source ? { kind: 'source', value: source[1] } : null;
}

export function incomingPaperNavigation(href) {
  const reportId = requestedPublicReport(href);
  if (reportId) return { reportId, paper: null };
  try {
    const values = new URL(href).searchParams.getAll('paper');
    return { reportId: null, paper: values.length ? { identity: values.length === 1 ? paperIdentity(values[0]) : null } : null };
  } catch { return { reportId: null, paper: null }; }
}

export function resolveSharedPaper(request, index, earlier = null) {
  if (!request?.identity) return { status: 'invalid' };
  if (!index) return { status: 'unavailable' };
  const { kind, value } = request.identity;
  // Never use the archive to settle conflicting live identifiers. Both
  // indexes are built from validated public records, never personal imports.
  const matches = index[kind].get(value) || earlier?.[kind].get(value) || [];
  if (matches.length !== 1) return { status: matches.length ? 'ambiguous' : 'missing' };
  return { status: 'found', paper: matches[0] };
}
export function pendingSharedPaper(request, index, snapshotStatus, earlier = null) {
  if (!request?.identity) return { status: 'invalid' };
  if (snapshotStatus === 'stale') return { status: 'stale' };
  return resolveSharedPaper(request, snapshotStatus === 'unavailable' ? null : index, earlier);
}

const exactFields = ['title', 'abstract', 'authors', 'journal', 'publishedAt', 'source', 'sourceId', 'collection',
  'url', 'version', 'type', 'status', 'isPreprint', 'isRetraction'];

export function comparableTitle(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').replace(/ ?[‐‑‒–—-] ?/gu, '-').replace(/ ?\.$/u, '');
}
function samePaperShape(a, b) {
  return a?.id === b?.id && exactFields.every(field => a[field] === b[field])
    && a.pmcid === b.pmcid && a.doi === b.doi && a.pmid === b.pmid;
}
// This exact pair is the PMC and MED spelling for ISSN 2198-3844.
// Never strip a parenthetical subtitle from an arbitrary journal name.
export function samePmcJournal(pmc, med) {
  if (!pmc.journal) return false;
  if (pmc.journal === med.journal) return true;
  return pmc.journal === 'Advanced Science' && med.journal === 'Advanced science (Weinheim, Baden-Wurttemberg, Germany)'
    && !!pmc.authors && pmc.authors === med.authors && !!pmc.publishedAt && pmc.publishedAt === med.publishedAt;
}
export function pmcCompanion(paper, index) {
  if (!paper || !index?.pmcGroups) return null;
  const pmcid = paperPmcid(paper);
  if (!pmcid || canonicalPmcid(paper.pmcid) !== pmcid) return null;
  const group = index.pmcGroups.get(pmcid);
  if (group?.length !== 2 || !group.some(p => samePaperShape(paper, p))) return null;
  if (group.some(p => p.collection !== 'Europe PMC' || canonicalPmcid(p.pmcid) !== pmcid
    || isRetracted(p) || p.isPreprint || typeof p.abstract !== 'string')) return null;
  const pmc = group.find(p => p.source === 'PMC'), med = group.find(p => p.source === 'MED');
  if (!pmc || !med || pmc.id === med.id || pmc.sourceId !== pmcid || pmc.abstract.trim() || !med.abstract.trim()
    || typeof med.pmid !== 'string' || !/^[1-9]\d{0,19}$/.test(med.pmid) || med.pmid !== med.sourceId
    || !cleanDoi(med.doi) || (pmc.doi && cleanDoi(pmc.doi) !== cleanDoi(med.doi)) || (pmc.pmid && pmc.pmid !== med.pmid)
    || !samePmcJournal(pmc, med) || pmc.version !== med.version || !pmc.type || pmc.type !== med.type) return null;
  const title = comparableTitle(pmc.title);
  if (!title || title !== comparableTitle(med.title)) return null;
  // A cache merge creates new objects. Never choose a side by object identity.
  return samePaperShape(paper, pmc) ? med : pmc;
}

export function sharedPaperLocation(paper, index, href, earlier = null) {
  if (!index || !paper) return null;
  const keys = sharedRecordIdentity(paper);
  const kind = keys.doi ? 'doi' : keys.pmid ? 'pmid' : 'source';
  const value = keys[kind];
  if (!value) return null;
  const original = resolveSharedPaper({ identity: { kind, value } }, index, earlier).paper;
  if (!original || !exactFields.every(field => original[field] === paper[field])) return null;
  const originalKeys = sharedRecordIdentity(original);
  if (keys.doi !== originalKeys.doi || keys.pmid !== originalKeys.pmid) return null;
  let url;
  try { url = new URL(publicShareBase(href)); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol)) return null;
  url.username = ''; url.password = '';
  url.search = '';
  url.searchParams.set('paper', `${kind === 'source' ? 'epmc' : kind}:${value}`);
  url.hash = 'overview';
  return url.href;
}

export function consumePaperLocation(href) {
  const url = new URL(href);
  url.searchParams.delete('paper');
  return url.href;
}
