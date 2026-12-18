import { API_URL, cleanDoi, isRetracted, plainText } from '../dist/core.js';
import { sourceFingerprint } from '../dist/enrichment.js';
import { withBioAITopic } from '../dist/bio-ai.js';

const batchLimit = 40;
const titleKey = value => String(value || '').replace(/\s+/gu, ' ').trim().replace(/ +([.,:;!?])/gu, '$1');
const withdrawn = paper => isRetracted(paper) || [paper.retracted, paper.isRetracted].some(flag => flag === true || flag === 'Y');

function eligible(paper) {
  return paper.collection === 'PubMed' && paper.source === 'MED' && paper.sourceId === paper.pmid
    && typeof paper.pmid === 'string' && /^[1-9]\d{0,19}$/.test(paper.pmid)
    && cleanDoi(paper.doi) && typeof paper.title === 'string' && paper.title.trim()
    && (paper.abstract == null || (typeof paper.abstract === 'string' && !paper.abstract.trim()))
    && !paper.isPreprint && !withdrawn(paper);
}

function verifiedAbstract(paper, record) {
  if (!record || record.source !== 'MED' || record.id !== paper.pmid || record.pmid !== paper.pmid
    || cleanDoi(record.doi) !== cleanDoi(paper.doi)
    || typeof record.title !== 'string' || titleKey(plainText(record.title)) !== titleKey(paper.title)
    || typeof record.abstractText !== 'string' || withdrawn(record) || record.isPreprint === true) return '';
  const types = record.pubTypeList?.pubType || [];
  if (!Array.isArray(types) || types.some(type => isRetracted({ type }) || /preprint/i.test(type))) return '';
  const abstract = plainText(record.abstractText);
  return abstract.length < 100000 ? abstract : '';
}

// One bounded lookup for the public pipeline only. Never submit local reader
// searches, titles, user imports or bookmarks to a provider.
export async function recoverPubmedAbstracts(papers, { fetchImpl = fetch, now = new Date() } = {}) {
  const candidates = papers.filter(eligible);
  const ids = [...new Set(candidates.map(p => p.pmid))].slice(0, batchLimit);
  const baseline = { papers, requested: ids.length, recovered: 0, failed: false };
  if (!ids.length) return baseline;
  const query = 'SRC:MED AND (' + ids.map(id => 'EXT_ID:' + id).join(' OR ') + ')';
  const url = API_URL + '?' + new URLSearchParams({ query, format: 'json', resultType: 'core', pageSize: String(batchLimit) });
  try {
    const response = await fetchImpl(url, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (!response.ok) return { ...baseline, failed: true };
    const data = await response.json();
    const rows = data?.resultList?.result;
    if (!Array.isArray(rows) || data.errCode || Number(data.hitCount) !== rows.length) return { ...baseline, failed: true };
    const records = new Map();
    for (const row of rows) {
      if (!ids.includes(row?.id)) continue;
      records.set(row.id, records.has(row.id) ? null : row);
    }
    let recovered = 0;
    const updated = papers.map(paper => {
      if (!eligible(paper)) return paper;
      const abstract = verifiedAbstract(paper, records.get(paper.pmid));
      if (!abstract) return paper;
      const next = { ...paper, abstract, readingScope: '仅摘要' };
      next.abstractSource = { provider: 'Europe PMC', pmid: paper.pmid, doi: cleanDoi(paper.doi),
        sourceFingerprint: sourceFingerprint(next), retrievedAt: now.toISOString() };
      recovered++;
      return withBioAITopic(next);
    });
    return { ...baseline, papers: updated, recovered };
  } catch {
    return { ...baseline, failed: true };
  }
}
