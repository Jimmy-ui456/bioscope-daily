import { API_URL, canonicalPmcid, cleanDoi, isRetracted, plainText, validPublicationDate } from '../dist/core.js';
import { sourceFingerprint } from '../dist/enrichment.js';
import { comparableTitle, samePmcJournal } from '../dist/paper-navigation.js';

const limit = 30;
const titleKey = s => typeof s === 'string' ? comparableTitle(plainText(s)) : '';
const eligible = p => p.collection === 'Europe PMC' && p.source === 'PMC' && p.pmcid && p.sourceId === canonicalPmcid(p.pmcid)
  && p.id === 'epmc:PMC:' + p.sourceId && !p.doi && !p.pmid && p.abstract === '' && !isRetracted(p) && !p.isPreprint
  && !p.version && p.license === 'cc by' && validPublicationDate(p.publishedAt);

// Keep author order and spelling. MED may supply extra initials for the same
// byline. Preserve both forms instead of silently rewriting the PMC record.
function sameByline(pmc, med) {
  if (!pmc || !med) return false;
  if (pmc === med) return true;
  const parts = s => s.replace(/\.$/, '').split(/,\s*/u);
  const names = parts(pmc), fuller = parts(med);
  return names.length === fuller.length && names.every((name, i) =>
    name === fuller[i] || (/ [A-Z]{1,4}$/.test(name) && fuller[i].startsWith(name) && /^[A-Z]{1,3}$/.test(fuller[i].slice(name.length))));
}

function match(p, r) {
  if (r?.source !== 'MED' || r.pmcid !== p.sourceId || !r.pmid || r.pmid !== r.id || typeof r.pmid !== 'string'
    || !/^[1-9]\d{0,11}$/u.test(r.pmid) || typeof r.doi !== 'string' || r.doi.length > 400
    || !cleanDoi(r.doi) || /[\p{Cc}\p{Cf}<>"\\?#]/u.test(r.doi) || isRetracted(r)
    || [r.isPreprint, r.isRetracted, r.retracted, r.withdrawn].some(v => v === true || v === 'Y')
    || !validPublicationDate(r.firstPublicationDate) || !titleKey(p.title) || titleKey(p.title) !== titleKey(r.title)
    || r.isOpenAccess !== 'Y' || r.license !== 'cc by' || typeof r.abstractText !== 'string'
    || typeof r.authorString !== 'string' || r.authorString.length > 6000 || typeof r.journalInfo?.journal?.title !== 'string') return null;
  const types = r.pubTypeList?.pubType;
  if (!Array.isArray(types) || !types.includes('Journal Article') || types.some(type => isRetracted({ type }) || /preprint/i.test(type))) return null;
  const authors = plainText(r.authorString), journal = plainText(r.journalInfo.journal.title);
  if (!sameByline(p.authors, authors) || !samePmcJournal(p, { authors, journal, publishedAt: r.firstPublicationDate })) return null;
  const abstract = plainText(r.abstractText);
  if (!abstract || abstract.length >= 100000) return null;
  return { pmid: r.pmid, doi: cleanDoi(r.doi), authors, journal, abstract, publishedAt: r.firstPublicationDate };
}

// Only the scheduled, public, model-free collection uses this lookup. Keep
// original IDs, source dates and URLs so existing references still resolve.
export async function recoverPmcCitations(papers, { fetchImpl = fetch } = {}) {
  const candidates = papers.filter(eligible);
  const ids = [...new Set(candidates.map(p => p.sourceId))].slice(0, limit);
  const baseline = { papers, requested: ids.length, recovered: 0, paired: 0, failed: false };
  if (!ids.length) return baseline;
  const query = 'SRC:MED AND (' + ids.map(id => 'PMCID:' + id).join(' OR ') + ')';
  const url = API_URL + '?' + new URLSearchParams({ query, resultType: 'core', format: 'json', pageSize: '50' });
  try {
    const response = await fetchImpl(url, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (!response.ok) return { ...baseline, failed: true };
    const data = await response.json();
    const rows = data?.resultList?.result;
    if (!Array.isArray(rows) || rows.length > 50 || data.errCode || Number(data.hitCount) !== rows.length) return { ...baseline, failed: true };
    const changes = new Map();
    let recovered = 0, paired = 0;
    for (const id of ids) {
      const local = papers.filter(p => p.pmcid === id);
      const remote = rows.filter(r => r?.pmcid === id);
      if (local.length !== 1 || remote.length !== 1 || !eligible(local[0])) continue;
      const [paper] = local;
      const verified = match(paper, remote[0]);
      if (!verified) continue;
      const { pmid, doi, authors, journal, publishedAt, abstract } = verified;
      if (rows.some(r => r !== remote[0] && (r?.pmid === pmid || cleanDoi(r?.doi) === doi))) continue;
      const others = papers.filter(p => p.pmid === pmid || cleanDoi(p.doi) === doi || p.id === 'doi:' + doi || p.id === 'pmid:' + pmid);
      if (others.length) {
        // Two separate local records must retain distinct bookmark/share keys.
        const [med] = others;
        if (others.length === 1 && med.collection === 'Europe PMC' && med.source === 'MED' && med.pmid === pmid
          && med.sourceId === pmid && cleanDoi(med.doi) === doi && !med.pmcid && !med.isPreprint && !isRetracted(med)
          && titleKey(med.title) === titleKey(paper.title) && med.journal === journal && med.type === paper.type
          && !med.version && med.abstract?.trim() && med.authors === authors) {
          changes.set(med, { ...med, pmcid: id });
          paired++;
        }
        continue;
      }
      const next = { ...paper, doi, pmid, abstract, readingScope: '仅摘要' };
      next.abstractSource = { provider: 'Europe PMC', pmid, pmcid: id, doi, authors, publishedAt,
        license: 'cc by', sourceFingerprint: sourceFingerprint(next) };
      changes.set(paper, next);
      recovered++;
    }
    return { ...baseline, papers: papers.map(p => changes.get(p) || p), recovered, paired };
  } catch {
    return { ...baseline, failed: true };
  }
}
