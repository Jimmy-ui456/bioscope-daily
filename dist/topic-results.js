import { localTopicMatches } from './local-topics.js?v=0.2.132';
import { readingSearchResults } from './reader.js?v=0.2.132';
import { discoveryIdResults, discoveryKeys } from './discovery.js?v=0.2.132';

// Keep one topic's membership per source. Typing in the search box only
// filters those hits. Replacing a snapshot or its translations invalidates it.
export function createTopicSearch() {
  const cache = new Map();
  const none = {};
  return function search(topic, { current, earlier, discovery, translations, query }) {
    function within(key, papers, catalog) {
      if (!papers) return null;
      const extra = key === 'discovery';
      let entry = cache.get(key);
      if (entry?.topic !== topic || entry.papers !== papers || entry.catalog !== catalog ||
          (extra && (entry.current !== current || entry.earlier !== earlier))) {
        const matches = localTopicMatches(papers, [topic], catalog);
        let pool = papers.filter(paper => matches.has(paper.id));
        if (extra && pool.length) {
          // The two optional files may arrive in either order.
          const known = new Set([...current, ...(earlier || [])].flatMap(discoveryKeys));
          pool = pool.filter(item => !discoveryKeys(item).some(id => known.has(id)));
        }
        entry = { topic, papers, catalog, pool, ...(extra ? { current, earlier } : {}) };
        cache.set(key, entry);
      }
      const { pool } = entry;
      const identified = extra && discoveryIdResults(pool, query);
      const result = identified ? { papers: identified } : readingSearchResults(pool, query, catalog, { locate: true });
      return { pool, ...result };
    }
    return {
      current: within('current', current, translations),
      earlier: within('earlier', earlier, translations),
      discovery: within('discovery', discovery, none),
    };
  };
}
