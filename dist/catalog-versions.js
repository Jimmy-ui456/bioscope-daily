import { cleanDoi, isRetracted } from './core.js?v=0.2.145';
import { searchIdentifier } from './reader.js?v=0.2.145';
import links from './catalog-links.js?v=0.2.145';

const proofLabels = {
  C: 'Crossref 双向登记',
  P: 'Crossref 预印本登记，已核对期刊题名与作者',
  E: 'Europe PMC、PubMed 与 Crossref 交叉核对',
  B: 'bioRxiv 登记，同题名、同作者',
};

// A version relationship never aliases the two identifiers. Exact searches,
// favorites, the ranking sample and each version's own URL stay independent.
const byDoi = new Map();
for (const [preprint, journal, code] of links) {
  const proof = proofLabels[code];
  byDoi.set(preprint, Object.freeze({ isPreprint: true, other: journal, proof }));
  byDoi.set(journal, Object.freeze({ isPreprint: false, other: preprint, proof }));
}

export function versionFor(paper) {
  if (!paper?.doi) return null;
  const link = byDoi.get(paper.doi) || byDoi.get(cleanDoi(paper.doi));
  if (!link || isRetracted(paper)) return null;
  if (paper.publishedDoi && (!link.isPreprint || cleanDoi(paper.publishedDoi) !== link.other)) return null;
  if (link.isPreprint ? paper.publicationType === 'journal' : paper.isPreprint || paper.source === 'PPR' || paper.publicationType === 'preprint') return null;
  return link;
}

// Only consider versions that survived the same filters. The comparison
// covers every page and precedes pagination, ordering and optional export.
export function pairedPreprints(rows) {
  const journals = new Set(), preprints = new Map();
  for (const row of rows) {
    const p = row.paper;
    if (!byDoi.has(p.doi)) continue;
    const link = versionFor(p);
    if (link?.isPreprint) preprints.set(row, link.other);
    else if (link) journals.add(p.doi);
  }
  const paired = new Set();
  for (const [row, journal] of preprints) if (journals.has(journal)) paired.add(row);
  return paired;
}

// Offer a separate, explicit lookup only for an unfiltered missing DOI.
export function alternativeVersion(records, filters) {
  const { query, within, author, journal, fromYear, toYear, section, abstracts, titleOnly } = filters;
  if (within || author || journal || fromYear || toYear || section || abstracts || titleOnly) return null;
  const identifier = searchIdentifier(String(query || '').trim());
  if (identifier?.kind !== 'doi') return null;
  const id = identifier.value;
  const link = byDoi.get(id);
  if (!link) return null;
  const match = records.find(r => r.paper.doi === link.other);
  if (!match || versionFor(match.paper)?.other !== id || records.some(r => r.paper.doi === id)) return null;
  return link;
}
