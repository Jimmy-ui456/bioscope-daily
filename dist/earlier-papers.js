import { cleanDoi, isValidPaper } from './core.js?v=0.2.115';
import { indexPaperReferences } from './paper-references.js?v=0.2.115';
import { snapshotTime } from './snapshot-coverage.js?v=0.2.115';

// The archive has its own lifetime. Never merge it into the current library,
// a personal import, the recommendation pool or the daily collection counts.
export function parseEarlierPapers(data) {
  if (data?.version !== 1 || !Array.isArray(data.papers)) return null;
  const ids = new Set();
  for (const p of data.papers) {
    if (!isValidPaper(p) || !p.title.trim() || !p.id.trim() || ids.has(p.id)
        || !snapshotTime(p.lastSeenAt)) return null;
    ids.add(p.id);
  }
  return data.papers;
}

export function indexEarlierPapers(live, earlier) {
  const ids = new Set(live.map(p => p.id));
  const dois = new Set(live.map(p => cleanDoi(p.doi)).filter(Boolean));
  const pmids = new Set(live.map(p => p.pmid).filter(Boolean));
  const current = indexPaperReferences(live);
  const papers = earlier.filter(p => !ids.has(p.id) && !current(p.id) &&
    !dois.has(cleanDoi(p.doi)) && !pmids.has(p.pmid) &&
    !(p.pmid && ids.has('pmid:' + p.pmid)) && !(p.doi && ids.has('doi:' + cleanDoi(p.doi))));
  return { papers, byId: new Map(papers.map(p => [p.id, p])),
    resolve: indexPaperReferences([...live, ...papers]) };
}
