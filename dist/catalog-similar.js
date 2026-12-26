import { holdFromRecommendations } from './core.js?v=0.2.148';
import { versionFor } from './catalog-versions.js?v=0.2.148';
import { titleKey, workKeys } from './library-catalog.js?v=0.2.148';

const common = new Set(('about against among along based between both effect effects from how into more novel other over ' +
  'study their these this through under using were what which with without across after before during have toward towards ' +
  'within role case used new via for and are the that than use review implications different not its').split(' '));

function words(row) {
  const text = row.titleText.replace(/\b(?:escherichia\s+coli|e\.?\s*coli)\b/gu, ' ecoli ');
  const tokens = text.match(/[\p{L}\p{M}\p{Nd}]+/gu) || [];
  return new Set(tokens.filter(t => t.length < 41 && (t.length > 2 || t === 'ai' || t === 'ml') &&
    /\p{L}/u.test(t) && !common.has(t)));
}

export function canFindSimilar(row) {
  return Boolean(row?.titleText && !holdFromRecommendations(row.paper) && words(row).size >= 2);
}

function work(row) {
  const paper = row.paper, keys = workKeys(paper);
  const related = versionFor(paper)?.other || paper.publishedDoi;
  if (related) keys.push('d:' + related);
  // Ignore spacing and punctuation for suggestions only. A matching title
  // alone must never merge two catalog entries or change their identifiers.
  const title = titleKey(paper.title).replaceAll(' ', '');
  if (title) keys.push('t:' + title);
  return keys;
}

const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

// Binary TF-IDF over original titles only. Keep a posting list per word
// instead of a second copy of every title or a document-by-document matrix.
// Yield while building the first index so navigation and typing stay usable.
export async function indexSimilarTitles(records, pause = yieldTask) {
  const postings = new Map(), norms = new Float64Array(records.length);
  let size = 0, deadline = performance.now() + 8;
  for (let i = 0; i < records.length; i++) {
    if (!(i % 128) && performance.now() >= deadline) {
      await pause();
      deadline = performance.now() + 8;
    }
    const row = records[i];
    if (holdFromRecommendations(row.paper)) continue;
    size++;
    for (const word of words(row)) {
      // Most rare terms occur only once. Retain their contribution to the
      // title norm without allocating an object and an array per singleton.
      const entry = postings.get(word);
      if (entry === undefined) postings.set(word, i);
      else if (typeof entry === 'number') postings.set(word, { ids: [entry, i], weight: 0 });
      else entry.ids.push(i);
    }
  }
  const singleWeight = Math.log((size + 1) / 1.5) ** 2;
  let processed = 0;
  for (const entry of postings.values()) {
    if (!(processed++ % 256) && performance.now() >= deadline) {
      await pause();
      deadline = performance.now() + 8;
    }
    if (typeof entry === 'number') { norms[entry] += singleWeight; continue; }
    if (entry.ids.length >= 256) entry.ids = Uint32Array.from(entry.ids);
    entry.weight = Math.log((size + 1) / (entry.ids.length + 0.5)) ** 2;
    for (const i of entry.ids) norms[i] += entry.weight;
  }

  return function similarTitles(seed, excluded = () => false) {
    const index = records.indexOf(seed);
    if (index < 0 || !norms[index] || !canFindSimilar(seed)) return [];
    const terms = [...words(seed)].filter(term => typeof postings.get(term) === 'object');
    const scores = new Float64Array(records.length), counts = new Uint16Array(records.length);
    for (const term of terms) {
      const { ids, weight } = postings.get(term);
      if (ids.length > size * 0.4) continue;
      for (const i of ids) {
        scores[i] += weight;
        counts[i]++;
      }
    }
    const ranked = [];
    for (let i = 0; i < counts.length; i++) {
      if (i === index || counts[i] < 2) continue;
      const score = scores[i] / Math.sqrt(norms[i] * norms[index]);
      if (score >= 0.25) ranked.push({ i, score });
    }
    ranked.sort((a, b) => b.score - a.score || a.i - b.i);
    terms.sort((a, b) => postings.get(b).weight - postings.get(a).weight);
    const seen = new Set(work(seed)), results = [];
    for (const { i } of ranked) {
      const row = records[i], keys = work(row);
      if (keys.some(k => seen.has(k)) || holdFromRecommendations(row.paper) || excluded(row)) continue;
      for (const key of keys) seen.add(key);
      const matched = words(row);
      const shared = terms.filter(t => matched.has(t) && postings.get(t).ids.length <= size * 0.4);
      results.push({ row, words: shared.slice(0, 4).map(t => t === 'ecoli' ? 'E. coli' : t) });
      if (results.length === 5) break;
    }
    return results;
  };
}

// Replacing the catalog invalidates the index. A failed build can be retried.
const indexes = new WeakMap();
export function similarTitleIndex(records) {
  if (!indexes.has(records)) {
    const pending = indexSimilarTitles(records).catch(error => {
      indexes.delete(records);
      throw error;
    });
    indexes.set(records, pending);
  }
  return indexes.get(records);
}
