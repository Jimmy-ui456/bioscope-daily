import { isRetracted, validPublicationDate } from './core.js?v=0.2.137';
import { crossrefSupplementView } from './crossref-supplement.js?v=0.2.137';
import { DISCOVERY_TOPICS, discoveryAbstract, discoveryCitation } from './discovery.js?v=0.2.137';
import { onlineCitation } from './online-search.js?v=0.2.137';

function journal({ doi, title, publishedAt }) {
  if (typeof doi !== 'string' || /[<>"\\?#]/u.test(doi) || doi.split('/').some(s => !s || s === '.' || s === '..')
    || typeof title !== 'string' || title.length > 1000 || /^(?:withdrawn|retracted|retraction)\b/i.test(title)) return null;
  const item = onlineCitation({ provider: 'crossref', doi, title, publishedAt, publicationType: 'journal' });
  return item?.publishedAt && item.doi === doi ? item : null;
}

// Crossref has its own window and availability. A failed discovery request
// must not hide valid journal articles already delivered with the main feed.
export function catalogCrossref(value) {
  const data = crossrefSupplementView(value);
  const items = [];
  for (const direction of data?.directions || []) {
    for (const record of direction.records || []) {
      const item = journal({ ...record, publishedAt: record.date });
      if (item) items.push({ ...item, topics: [direction.id] });
    }
  }
  return items;
}

// Previous records live outside the rolling window and its per-source counts.
// Rebuild each link from its identifier. Never reuse an abstract across versions.
export function catalogHistoryView(snapshot) {
  const history = snapshot?.catalogHistory;
  if (history === undefined) return [];
  if (history?.version !== 1 || !validPublicationDate(snapshot.through) ||
    !Array.isArray(history.items) || history.items.length > 50_000) return null;
  const items = [], seen = new Set();
  for (const row of history.items) {
    const item = row?.provider === 'crossref' ? journal(row) : discoveryCitation(row);
    if (!item || isRetracted(row) || seen.has(item.id) || !validPublicationDate(row.previous)
      || row.previous < item.publishedAt || row.previous > snapshot.through
      || !Array.isArray(row.topics) || !row.topics.length || new Set(row.topics).size !== row.topics.length
      || row.topics.some(topic => !DISCOVERY_TOPICS.includes(topic))) return null;
    seen.add(item.id);
    const evidence = discoveryAbstract(item, history.abstracts?.[item.id]);
    items.push({ ...item, topics: row.topics, previous: row.previous, ...evidence });
  }
  return items;
}
