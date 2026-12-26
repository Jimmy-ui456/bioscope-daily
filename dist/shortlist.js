import { holdFromRecommendations, validPublicationDate } from './core.js?v=0.2.148';
import { discoveryKeys } from './discovery.js?v=0.2.148';
import { mixSearchResults, rankRecommendations, recommendationId } from './recommendations.js?v=0.2.148';

export const SHORTLIST_LIMIT = 12;
export const SHORTLIST_DAYS = 14;

// Keep the ordinary recommendation order within each direction. A short list
// is a separate reading choice; it never changes stored votes or preferences.
export function readingShortlist({ papers, topics, day, extras = [], votes = [], bookmarks = [],
  matches = new Map(), isRead = () => false, knownPapers = [], changes = null, picks = [], searches = new Map(), catalog = {} }) {
  if (!validPublicationDate(day) || !topics.length) return [];
  const since = new Date(Date.parse(day) - (SHORTLIST_DAYS - 1) * 86400000).toISOString().slice(0, 10);
  const active = new Set(topics);
  // A checkpoint only describes the main library. Publication may predate
  // the last visit when an article arrived late or its abstract was filled in.
  const pool = changes ? papers : papers.concat(extras);
  const changeFor = paper => changes?.added.has(paper.id) ? 'added' : changes?.restored.has(paper.id) ? 'restored' : null;
  const denied = new Set(votes.filter(item => item.choice === -1).map(item => item.id));
  const identity = paper => ['id:' + paper.id, ...discoveryKeys(paper)];
  const seen = new Set();
  for (const paper of knownPapers) {
    if (holdFromRecommendations(paper)) for (const key of identity(paper)) seen.add(key);
  }
  for (const paper of pool) {
    if (holdFromRecommendations(paper) || denied.has(recommendationId(paper)) || isRead(paper)) {
      for (const key of identity(paper)) seen.add(key);
    }
  }
  const eligible = pool.filter(paper => typeof paper.abstract === 'string' && paper.abstract.trim()
    && validPublicationDate(paper.publishedAt) && paper.publishedAt <= day
    && (changes ? changeFor(paper) : paper.publishedAt >= since)
    && paper.topics.some(topic => active.has(topic)));
  const ranked = rankRecommendations(eligible, votes, matches, { bookmarks, picks, searches, catalog, knownPapers: pool.concat(knownPapers), isRead });
  const rows = [];
  for (const row of mixSearchResults(ranked, Infinity)) {
    const keys = identity(row.paper);
    if (keys.some(key => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    rows.push({ ...row, ...(changes ? { change: changeFor(row.paper) } : {}), directions: row.paper.topics.filter(topic => active.has(topic)) });
  }

  const counts = new Map(topics.map(topic => [topic, 0]));
  const used = new Set(), sources = new Set(), picked = [];
  const count = topic => counts.get(topic);
  function add(row) {
    const focus = row.directions.slice().sort((a,b) => count(a) - count(b))[0];
    counts.set(focus, count(focus) + 1);
    used.add(row);
    if (row.paper.provider) sources.add(row.paper.provider);
    picked.push({ ...row, focus });
  }

  // Reserve at most two early places for explicit local interests. Each
  // multi-topic paper occupies one place even if it matches several directions.
  for (const row of rows.filter(r => r.topicNames.length).slice(0, 2)) add(row);
  if (changes) {
    // Give a backfill and a late arrival a place even in a busy week.
    for (const match of [row => row.change === 'restored', row => row.paper.publishedAt < since]) {
      const row = rows.find(match);
      if (row && !used.has(row)) add(row);
    }
  }
  for (const row of rows) {
    if (picked.length >= SHORTLIST_LIMIT) break;
    if (!used.has(row) && row.directions.some(topic => !count(topic))) add(row);
  }
  for (const row of rows) {
    if (picked.length >= SHORTLIST_LIMIT) break;
    if (row.paper.provider && !sources.has(row.paper.provider)) add(row);
  }
  while (picked.length < SHORTLIST_LIMIT) {
    let best = null, least = Infinity;
    for (const row of rows) {
      if (used.has(row)) continue;
      const current = Math.min(...row.directions.map(count));
      if (current < least) { best = row; least = current; }
    }
    if (!best) break;
    add(best);
  }
  return picked;
}
