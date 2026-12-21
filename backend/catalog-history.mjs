import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import { discoveryKeys, discoveryView, discoveryAbstract } from '../dist/discovery.js';

// "seen" includes the current and earlier libraries, fresh and retained
// records, and identifiers observed in rejected or withdrawn revisions.
export function rollCatalogHistory({ snapshot, previous, previousCrossref, seen }) {
  const old = discoveryView(previous);
  const history = catalogHistoryView(previous);
  if (!history || (previous && !old) || old?.through > snapshot.through) {
    throw new Error('Cannot roll an invalid or newer discovery snapshot');
  }
  const candidates = [
    ...(old?.items || []).map(item => ({ ...item, previous: item.previous || old.through })),
    ...catalogCrossref(previousCrossref).map(item => ({ ...item, previous: previousCrossref.through })),
    ...history,
  ].sort((a, b) => b.previous.localeCompare(a.previous) || (b.version || 0) - (a.version || 0));
  const used = new Set(seen);
  const items = [], abstracts = {};
  for (const item of candidates) {
    const keys = discoveryKeys(item);
    if (keys.some(key => used.has(key))) continue;
    keys.forEach(key => used.add(key));
    const { provider, sourceId, title, publishedAt, doi, pmid, version, publishedDoi, topics, previous } = item;
    items.push({ provider, sourceId, title, publishedAt, doi, pmid, version, publishedDoi, topics, previous });
    const evidence = discoveryAbstract(item, item);
    if (evidence) abstracts[item.id] = { provider, sourceId, title, publishedAt, version, ...evidence };
  }
  const result = { version: 1, items, abstracts };
  if (catalogHistoryView({ ...snapshot, catalogHistory: result })?.length !== items.length) {
    throw new Error('Invalid supplemental history');
  }
  return result;
}
