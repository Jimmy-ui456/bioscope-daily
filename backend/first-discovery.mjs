import { canonicalPmcid, cleanDoi, paperPmcid } from '../dist/core.js';
import { parseEarlierPapers } from '../dist/earlier-papers.js';
import { snapshotTime } from '../dist/snapshot-coverage.js';

function identity(paper) {
  const doi = cleanDoi(paper.doi);
  const pmid = paper.pmid || null;
  const pmc = paperPmcid(paper);
  const conflict = typeof paper.id !== 'string' || (paper.doi && !doi) ||
    (pmid && !/^[1-9]\d{0,19}$/.test(pmid)) || (paper.pmcid && !canonicalPmcid(paper.pmcid)) ||
    (paper.source === 'MED' && paper.sourceId !== pmid) ||
    (paper.source === 'PMC' && (!pmc || canonicalPmcid(paper.sourceId) !== pmc)) ||
    (paper.id.startsWith('doi:') && (!doi || cleanDoi(paper.id) !== doi)) ||
    (paper.id.startsWith('pmid:') && (!pmid || paper.id !== 'pmid:' + pmid));
  const keys = [doi && 'doi:' + doi, pmid && 'pmid:' + pmid].filter(Boolean);
  return { paper, doi, pmid, pmc, keys, conflict };
}

function uniqueMatch(rows) {
  const index = new Map();
  for (const row of rows) {
    // A conflicting record cannot supply a date or make another match appear unique.
    for (const key of row.keys) index.set(key, row.conflict || index.has(key) ? null : row);
  }
  return row => {
    const matches = new Set(row.keys.filter(key => index.has(key)).map(key => index.get(key)));
    return matches.size === 1 ? [...matches][0] : null;
  };
}

// Use the archive only as evidence of an earlier discovery. A title, a
// publication date or a PMC companion on its own cannot establish identity.
export function preserveFirstDiscovery(papers, archive, previousThrough) {
  const through = snapshotTime(previousThrough);
  const earlier = through && parseEarlierPapers(archive);
  if (!earlier?.length) return papers;
  const current = papers.map(identity);
  const prior = uniqueMatch(earlier.map(identity)), back = uniqueMatch(current);
  return papers.map((paper, i) => {
    const row = current[i], old = prior(row);
    if (!old || back(old) !== row) return paper;
    if (['doi', 'pmid', 'pmc'].some(key => old[key] && row[key] && old[key] !== row[key])) return paper;
    const first = snapshotTime(old.paper.discoveredAt), last = snapshotTime(old.paper.lastSeenAt);
    const arrival = snapshotTime(paper.discoveredAt);
    if (!first || !last || !arrival || first > last || last > through || first >= arrival) return paper;
    return { ...paper, discoveredAt: old.paper.discoveredAt };
  });
}
