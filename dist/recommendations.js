import { canonicalPmcid, cleanDoi, holdFromRecommendations, isRetracted, validPublicationDate } from './core.js?v=0.2.181';
import { withSearchFeedback } from './search-interests.js?v=0.2.181';

export const RECOMMENDATION_VOTE_LIMIT = 200;
export const RECOMMENDATION_PAGE_SIZE = 8;

// Compare the same candidates, filters and negative signals. Saved or liked
// papers are still known for retraction and identity checks in both orders.
export function recommendationFeed(papers, votes, matches, options, page, topicsOnly, reading) {
  const ranked = rankRecommendations(papers, votes, matches, options);
  const positive = votes.some(v => v.choice > 0) || options.picks?.length || options.bookmarks?.length;
  const negative = votes.filter(v => v.choice < 0);
  const denied = new Set(negative.map(v => v.id));
  const reference = () => {
    const priority = row => row.topicNames.length && row.score >= 0 && !options.isRead?.(row.paper)
      && !denied.has(recommendationId(row.paper));
    const prior = rankRecommendations(papers, negative, matches, {
      ...options, bookmarks: [], picks: [],
      knownPapers: (options.knownPapers || []).concat(options.bookmarks || [], options.picks || []),
    });
    return { prior, priority };
  };
  const result = recommendationPage(ranked, page, topicsOnly, reading, positive ? reference : null, denied);
  return { ...result, candidateCount: ranked.length };
}

// Filter after ranking so votes, exclusions and explanations stay identical.
export function recommendationPage(ranked, page, topicsOnly, reading = null, reference = null, denied = null) {
  const matches = ranked.filter(row => row.topicNames.length);
  let pool = topicsOnly ? matches : ranked;
  const bilingual = reading?.isBilingual ? pool.filter(row => reading.isBilingual(row.paper)) : null;
  if (bilingual && reading.bilingualOnly) pool = bilingual;
  let rows = pool, counts;
  if (reading) {
    const read = [], unread = [];
    for (const row of pool) (reading.isRead(row.paper) ? read : unread).push(row);
    counts = { all: pool.length, read: read.length, unread: unread.length };
    if (reading.progress === 'unread') rows = unread;
    if (reading.progress === 'read') rows = read;
  }
  // Keep explicit dislikes reachable after the other eligible papers.
  // Split before blending so topic and search slots cannot promote them again.
  const deferred = [];
  const preferred = !denied?.size ? rows : rows.filter(row => {
    if (!denied.has(recommendationId(row.paper))) return true;
    deferred.push(row);
    return false;
  });
  const shown = reference && preferred.length > RECOMMENDATION_PAGE_SIZE && page > 0
    ? balancedPage(preferred, page, reference) : mixSearchResults(preferred, page);
  const space = page * RECOMMENDATION_PAGE_SIZE - shown.length;
  if (space > 0 && deferred.length) shown.push(...deferred.slice(0, space));
  return { shown, topicCount: matches.length, remaining: rows.length - shown.length, ...(counts ? { counts } : {}),
    ...(bilingual ? { bilingualCount: bilingual.length } : {}) };
}
// Both lists must use identical filters. Compare the first page with the
// full alternative order so a paper that came from page four keeps its rank.
export function firstPageImpact(shown, alternative) {
  const current = shown.slice(0, RECOMMENDATION_PAGE_SIZE);
  const prior = new Map(alternative.map(({ paper }, index) => [paper.id, index + 1]));
  if (prior.size !== alternative.length || new Set(current.map(row => row.paper.id)).size !== current.length) return null;
  const higher = [];
  let entered = 0;
  for (const [index, { paper }] of current.entries()) {
    const from = prior.get(paper.id);
    if (!from) return null;
    if (from > current.length) entered++;
    if (from > index + 1) higher.push({ paper, from, to: index + 1 });
  }
  return { size: current.length, entered, higher };
}

// Search is only applied to rows without a stronger signal.
const originalDay = row => row.search ? row.date + Math.min(6, 3 * row.topicNames.length) : row.rankDay;
const breakTie = (a, b) => b.date - a.date || Number(!!a.broad) - Number(!!b.broad) || a.index - b.index;
const withoutSearch = (a, b) => originalDay(b) - originalDay(a) || breakTie(a, b);

function searchSlots(rows) {
  return rows.find(row => row.search)?.search.slots || 0;
}

function ordinaryOrder(rows) {
  if (rows[0]?.ordinaryIndex !== undefined) return rows.slice().sort((a, b) => a.ordinaryIndex - b.ordinaryIndex);
  return searchSlots(rows) ? rows.slice().sort(withoutSearch) : rows;
}

// Give promoted local topics room in the protected half. The same four
// papers must be available before and after any positive feedback.
function protectedHalf(prior, priority, ordinary = null, slots = 0) {
  const half = RECOMMENDATION_PAGE_SIZE / 2;
  const topics = prior.filter(priority).slice(0, 2);
  const preferred = [...new Set(topics.concat(prior).map(row => row.paper))];
  if (!ordinary) return new Set(preferred.slice(0, half));
  const common = preferred.filter(paper => ordinary.has(paper)).slice(0, half - slots);
  const keep = new Set(common);
  for (const paper of preferred) {
    if (keep.size === half) break;
    keep.add(paper);
  }
  return keep;
}

// Start from the order with positive feedback removed, but keep dislikes,
// topic preferences, keyword weights and the exact same filtered pool.
function balancedPage(rows, page, reference) {
  const size = RECOMMENDATION_PAGE_SIZE;
  const visible = new Set(rows.map(row => row.paper));
  const { prior: all, priority } = reference();
  const prior = all.filter(row => visible.has(row.paper));
  if (prior.length !== rows.length || visible.size !== rows.length) return mixSearchResults(rows, page);
  const neutral = ordinaryOrder(prior).slice(0, size);
  const fixed = protectedHalf(neutral, priority);
  const ordinary = ordinaryOrder(rows);
  const first = new Set(fixed);
  for (const row of ordinary) {
    if (first.size === size) break;
    first.add(row.paper);
  }
  const regular = ordinary.filter(row => first.has(row.paper)).concat(ordinary.filter(row => !first.has(row.paper)));
  const slots = Math.max(searchSlots(rows), searchSlots(prior));
  if (!slots) return regular.slice(0, size * page);

  // No more than 'slots' protected papers can change because of a query.
  // Fill the rest from the same non-search order used when keywords are off.
  const keep = protectedHalf(mixSearchResults(prior, 1), priority, fixed, slots);
  const preferred = mixSearchResults(rows, 1).concat(rows);
  const outside = [...keep].filter(paper => !first.has(paper)).length;
  for (const row of preferred) {
    if (keep.size >= size - slots + outside) break;
    if (first.has(row.paper)) keep.add(row.paper);
  }
  for (const row of preferred) {
    if (keep.size === size) break;
    keep.add(row.paper);
  }
  return blend(rows, page, regular, slots, rows.filter(row => keep.has(row.paper)));
}

export function mixSearchResults(rows, page) {
  const slots = searchSlots(rows);
  if (!slots) return ordinaryOrder(rows).slice(0, page * RECOMMENDATION_PAGE_SIZE);
  if (rows.length <= RECOMMENDATION_PAGE_SIZE) return rows.slice(0, page * RECOMMENDATION_PAGE_SIZE);
  return blend(rows, page, ordinaryOrder(rows), slots, []);
}

// Fill each page from the next unused papers in the two orders. Every
// extension starts from the same first page, including after a filter change.
function blend(rows, page, ordinary, slots, shown) {
  const size = RECOMMENDATION_PAGE_SIZE;
  const count = page * size;
  if (shown.length >= count) return shown;
  const positions = new Map(rows.map((row, index) => [row, index]));
  const used = new Set(shown);
  let normal = 0, weighted = 0;
  while (shown.length < Math.min(count, rows.length)) {
    const group = [];
    const add = row => {
      if (!used.has(row)) { used.add(row); group.push(row); }
    };
    while (group.length < size - slots && normal < rows.length) add(ordinary[normal++]);
    while (group.length < size && weighted < rows.length) add(rows[weighted++]);
    shown.push(...group.sort((a, b) => positions.get(a) - positions.get(b)));
  }
  return shown;
}
const stop = new Set('about against among analysis based between during effects from into novel paper study their these this through using were which with without'.split(' '));
const DAY_MS = 86_400_000;

export function recommendationTerms(title) {
  const words = typeof title === 'string' ? title.slice(0, 300).normalize('NFKC').toLowerCase().match(/\p{L}[\p{L}\p{M}\d]{3,39}/gu) || [] : [];
  return [...new Set(words.filter(word => !stop.has(word)))].slice(0, 24);
}

export function recommendationId(paper) {
  const doi = typeof paper.doi === 'string' && !/[\p{Cc}\p{Cf}]/u.test(paper.doi) ? cleanDoi(paper.doi) : null;
  if (doi && doi.length <= 500) return `doi:${doi}`;
  if (paper.source === 'MED' && typeof paper.sourceId === 'string' && /^\d{1,20}$/.test(paper.sourceId)
    && paper.id === `epmc:MED:${paper.sourceId}`) return `id:pmid:${paper.sourceId}`;
  return typeof paper.id === 'string' && paper.id.trim() && paper.id.length <= 500 && !/\p{Cc}/u.test(paper.id)
    ? `id:${paper.id}` : null;
}

function separateVersion(paper) {
  return paper.version || paper.publishedDoi || paper.isPreprint || paper.publicationType === 'preprint';
}
function pmcSource(paper) {
  return paper.source === 'PMC' && (!paper.collection || paper.collection === 'Europe PMC') && !separateVersion(paper)
    && typeof paper.title === 'string' && paper.title.trim() && typeof paper.sourceId === 'string'
    && /^PMC[1-9]\d{0,11}$/.test(paper.sourceId) && paper.id === 'epmc:PMC:' + paper.sourceId
    && (!paper.pmcid || paper.pmcid === paper.sourceId);
}
function pmcRecord(paper) {
  return paper.collection === 'Europe PMC' && paper.pmcid === paper.sourceId && pmcSource(paper);
}

// Require the original Europe PMC key and full title plus a unique, unversioned
// record with a DOI and PMID. Additional sources may veto but never create a link.
function pmcLinks(titles, shared, other = []) {
  const byKey = new Map(), links = new Map();
  for (const batch of shared) {
    for (const paper of batch || []) {
      if (!titles.has(paper.id) || links.has(paper.id) || !pmcRecord(paper) || paper.title !== titles.get(paper.id)
        || typeof paper.pmid !== 'string' || !/^[1-9]\d{0,11}$/.test(paper.pmid)) continue;
      const id = recommendationId(paper);
      if (!id?.startsWith('doi:')) continue;
      const link = { id, paper };
      links.set(paper.id, link);
      for (const key of [paper.id, 'pmid:' + paper.pmid, id]) {
        if (byKey.has(key)) byKey.get(key).conflict = link.conflict = true;
        byKey.set(key, link);
      }
    }
  }
  if (!links.size) return links;
  for (const batch of [...shared, ...other]) {
    for (const paper of batch || []) {
      const pmc = canonicalPmcid(paper.pmcid);
      const source = paper.source === 'PMC' && canonicalPmcid(paper.sourceId);
      const med = paper.source === 'MED' && paper.sourceId;
      const doi = paper.doi && recommendationId(paper);
      for (const key of [paper.id, pmc && 'epmc:PMC:' + pmc, source && 'epmc:PMC:' + source,
        med && 'pmid:' + med, paper.pmid && 'pmid:' + paper.pmid, doi]) {
        const link = byKey.get(key);
        if (!link || link.paper === paper) continue;
        const target = link.paper;
        if (separateVersion(paper) || (paper.doi && doi !== link.id)
          || (paper.pmcid && pmc !== target.pmcid) || (paper.source === 'PMC' && source !== target.pmcid)
          || (paper.pmid && paper.pmid !== target.pmid) || (med && med !== target.pmid)
          || (paper.id === target.id && (!pmcSource(paper) || paper.title !== target.title))) link.conflict = true;
      }
    }
  }
  for (const [key, link] of links) if (link.conflict) links.delete(key);
  return links;
}

// Keep the stored key for undo. Merely displaying the new DOI never rewrites
// browser storage, and a separate explicit DOI vote remains independent.
export function pmcVoteView(votes, shared, ...other) {
  if (!votes.length) return votes;
  const titles = new Map(), doiTitles = new Set();
  for (const vote of votes) {
    if (/^id:epmc:PMC:PMC[1-9]\d{0,11}$/.test(vote.id) && vote.title.length < 300) titles.set(vote.id.slice(3), vote.title);
    if (vote.id.startsWith('doi:')) doiTitles.add(vote.title);
  }
  // An older online bookmark can still display the source key after a vote
  // was cast on the current DOI card. These citations omit collection/pmcid.
  for (const batch of doiTitles.size ? other : []) {
    for (const paper of batch || []) {
      if (!paper.doi && doiTitles.has(paper.title) && pmcSource(paper) && !titles.has(paper.id)) titles.set(paper.id, paper.title);
    }
  }
  if (!titles.size) return votes;
  const links = pmcLinks(titles, shared, other);
  if (!links.size) return votes;
  const saved = new Map(votes.map(vote => [vote.id, vote])), view = new Map();
  for (const [key, { id, paper }] of links) {
    const pmcId = 'id:' + key;
    const prior = saved.get(pmcId), current = saved.get(id);
    if (prior && current) continue;
    const vote = prior || current;
    if (vote && vote.title === paper.title && vote.title.length < 300) {
      view.set(vote, { ...vote, id, pmcId, storedId: vote.id });
    }
  }
  return view.size ? votes.map(vote => view.get(vote) || vote) : votes;
}

// A MED record can acquire a DOI after its first appearance. Only connect
// unversioned records with an explicit, internally consistent PMID.
function linkedPmid(paper, id) {
  if (!id || paper.version || paper.publishedDoi || paper.isPreprint || paper.publicationType === 'preprint' ||
      (paper.source && paper.source !== 'MED') ||
      (paper.provider && !['europepmc', 'pubmed'].includes(paper.provider))) return null;
  const med = paper.source === 'MED';
  const pmid = paper.pmid || (med && paper.sourceId);
  if (typeof pmid !== 'string' || !/^[1-9]\d{0,11}$/.test(pmid) || (med && paper.sourceId !== pmid) ||
      (paper.pmcid && !canonicalPmcid(paper.pmcid))) return null;
  const typed = paper.id === 'pmid:' + pmid || paper.id === 'pubmed:' + pmid || paper.id === 'epmc:MED:' + pmid;
  if (!typed && ((!med && paper.provider !== 'pubmed') || !id.startsWith('doi:') || paper.id !== id)) return null;
  return pmid;
}

function heldIds(libraries, held) {
  const ids = new Set(), groups = new Map();
  const heldPmc = new Map();
  const missingDoi = new Set();
  for (const source of libraries) {
    for (const paper of source || []) {
      if (!paper.doi) {
        const pmid = paper.pmid || (paper.source === 'MED' && paper.sourceId);
        if (pmid) missingDoi.add(pmid);
      }
      if (!held(paper)) continue;
      const id = recommendationId(paper);
      if (id) ids.add(id);
      if (pmcSource(paper)) heldPmc.set(paper.id, paper.title);
      const pmid = linkedPmid(paper, id);
      if (pmid && !groups.has(pmid)) groups.set(pmid, { ids: new Set() });
    }
  }
  if (heldPmc.size) {
    for (const [key, link] of pmcLinks(heldPmc, libraries)) {
      ids.add('id:' + key);
      ids.add(link.id);
    }
  }
  for (const pmid of groups.keys()) if (!missingDoi.has(pmid)) groups.delete(pmid);
  if (!groups.size) return ids;

  // Do not let an incomplete record join two conflicting DOIs or PMC IDs.
  const doiOwners = new Map();
  for (const source of libraries) {
    for (const paper of source || []) {
      const pmid = paper.pmid || (paper.source === 'MED' && paper.sourceId);
      if (!pmid) continue;
      const group = groups.get(pmid);
      if (!group && !paper.doi) continue;
      const id = recommendationId(paper);
      const doi = id?.startsWith('doi:') ? id : null;
      if (doi) doiOwners.set(doi, !doiOwners.has(doi) || doiOwners.get(doi) === pmid ? pmid : null);
      if (!group || linkedPmid(paper, id) !== pmid) continue;
      const pmc = canonicalPmcid(paper.pmcid);
      if ((paper.doi && !doi) || (doi && group.doi && group.doi !== doi) ||
          (pmc && group.pmc && pmc !== group.pmc)) group.conflict = true;
      group.doi ||= doi;
      group.pmc ||= pmc;
      group.ids.add(id);
    }
  }
  for (const [pmid, group] of groups) {
    if (group.conflict || (group.doi && doiOwners.get(group.doi) !== pmid)) continue;
    for (const id of group.ids) ids.add(id);
  }
  return ids;
}
export function excludedRecommendationIds(...libraries) {
  return heldIds(libraries, holdFromRecommendations);
}
export function exactRecommendationRetraction(paper, ...libraries) {
  if (isRetracted(paper)) return true;
  const id = recommendationId(paper);
  return Boolean(id && heldIds([...libraries, [paper]], isRetracted).has(id));
}

export function changeRecommendationVote(votes, id, choice, paper, storedId = id) {
  const existing = votes.find(vote => vote.id === storedId);
  const removed = choice === 0 || existing?.choice === choice;
  const next = votes.filter(vote => vote.id !== storedId);
  if (!removed && paper) next.push({ id, title: paper.title.slice(0, 300), choice });
  return { next, removed };
}

export function restoreRecommendationVotes(value) {
  if (value === undefined) return { votes: [], skipped: 0 };
  if (!Array.isArray(value)) return { votes: [], skipped: 1 };
  const votes = [], seen = new Set();
  for (const vote of value) {
    if (votes.length >= RECOMMENDATION_VOTE_LIMIT) break;
    const { id, title, choice } = vote || {};
    if (typeof id !== 'string' || id.length > 504 || /[\p{Cc}\p{Cf}]/u.test(id)
      || !(id.startsWith('doi:') && cleanDoi(id) === id.slice(4) || id.startsWith('id:') && id.slice(3).trim())
      || typeof title !== 'string' || !title.trim() || title.length > 300 || ![-1, 1].includes(choice) || seen.has(id)) continue;
    votes.push({ id, title, choice });
    seen.add(id);
  }
  return { votes, skipped: value.length - votes.length };
}

// A saved citation may also be in the main library or have an explicit vote.
// Resolve it on each ranking pass so undo never leaves a hidden preference.
function signalsByTerm(votes, picks, bookmarks, excluded) {
  const signals = new Map();
  for (const vote of votes) if (!excluded.has(vote.id)) signals.set(vote.id, vote);
  for (const [items, picked] of [[picks, true], [bookmarks, false]]) {
    for (const paper of items) {
      const id = recommendationId(paper);
      if (id && !excluded.has(id) && !signals.has(id)) signals.set(id, { id, title: paper.title, picked, choice: 0 });
    }
  }
  const index = new Map();
  for (const signal of signals.values()) {
    for (const term of recommendationTerms(signal.title)) {
      if (!index.has(term)) index.set(term, []);
      index.get(term).push(signal);
    }
  }
  return { index, signals };
}

// An exact local match can otherwise sit hundreds of results below the fold
// when translations lag. Preserve the first six results and all original scores.
function surfaceTopicMatches(ranked, votes, isRead) {
  if (ranked.length <= RECOMMENDATION_PAGE_SIZE) return ranked;
  const latest = ranked.reduce((day, row) => Math.max(day, row.date), -Infinity);
  const disliked = new Set(votes.filter(vote => vote.choice < 0).map(vote => vote.id));
  const eligible = row => row.topicNames.length && Number.isFinite(row.date) && row.date >= latest - 30
    && row.score >= 0 && !disliked.has(recommendationId(row.paper)) && !isRead(row.paper);
  const page = ranked.slice(0, RECOMMENDATION_PAGE_SIZE);
  const visible = page.filter(eligible);
  const needed = 2 - visible.length;
  if (needed <= 0) return ranked;
  const covered = new Set(visible.flatMap(row => row.topicNames));
  const extra = [];
  let fallback;
  for (let i = RECOMMENDATION_PAGE_SIZE; i < ranked.length; i++) {
    const row = ranked[i];
    if (!eligible(row)) continue;
    if (row.topicNames.every(name => covered.has(name))) { fallback ??= row; continue; }
    extra.push(row);
    if (extra.length === needed) break;
    for (const name of row.topicNames) covered.add(name);
  }
  if (extra.length < needed && fallback) extra.push(fallback);
  if (!extra.length) return ranked;
  for (let i = page.length - 1; i >= 0 && page.length > RECOMMENDATION_PAGE_SIZE - extra.length; i--) {
    if (!visible.includes(page[i])) page.splice(i, 1);
  }
  const selected = new Set([...page, ...extra]);
  return [...page, ...extra.map(row => ({ ...row, topicPriority: true })), ...ranked.filter(row => !selected.has(row))];
}

// Resolve existing records only for the current render. No new library of
// search histories or copies of abstracts is written to browser storage.
function feedbackPapers(signals, sources) {
  const wanted = new Set();
  for (const signal of signals.values()) if (signal.choice >= 0) wanted.add(signal.id);
  const found = new Map();
  for (const source of sources) for (const paper of source) {
    if (!wanted.size) return found;
    const id = recommendationId(paper);
    if (!wanted.has(id)) continue;
    found.set(id, paper);
    if (paper.abstract) wanted.delete(id);
  }
  return found;
}

// Count each word once per eligible abstract. Reuse just the last pool,
// without keeping discarded papers alive or caching any personal feedback.
let lastContext;
function abstractContext(candidates) {
  if (lastContext?.size === candidates.length && candidates.every(({ paper }, index) => {
    const row = lastContext.rows.get(paper);
    return row?.index === index && row.text === paper.abstract;
  })) return lastContext.rows;
  const rows = new WeakMap(), counts = new Map();
  candidates.forEach(({ paper }, index) => {
    const text = paper.abstract;
    const words = new Set(typeof text === 'string' && text.length <= 5000 ? text.toLowerCase().match(/\b[a-z]{4,}\b/g) : []);
    for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);
    rows.set(paper, { index, text, words });
  });
  for (const { paper } of candidates) {
    const { words } = rows.get(paper);
    for (const word of words) if (counts.get(word) < 2 || counts.get(word) > candidates.length / 20) words.delete(word);
  }
  lastContext = { size: candidates.length, rows };
  return rows;
}

// Don't weaken the vote if either abstract is missing, there is additional
// evidence in the titles or abstracts, or the source is ambiguous.
function weakTitleMatch(candidates) {
  const records = new Map();
  for (const { id, paper } of candidates) records.set(id, records.has(id) ? null : paper);
  let context;
  return (signal, paper, common) => {
    const source = records.get(signal.id);
    if (typeof source?.title !== 'string' || signal.title !== source.title.slice(0, 300) || !source.abstract || !paper.abstract) return false;
    context ??= abstractContext(candidates);
    const a = context.get(source).words, b = context.get(paper).words;
    if (a.size < 8 || b.size < 8) return false;
    for (const word of a) if (word !== common && b.has(word)) return false;
    const corroborates = (title, other) => recommendationTerms(title).some(word => word !== common && other.has(word));
    return !corroborates(source.title, b) && !corroborates(paper.title, a);
  };
}

export function rankRecommendations(papers, votes, topicMatches = new Map(),
  { bookmarks = [], picks = [], searches = new Map(), catalog = {}, knownPapers = [], isRead = () => false } = {}) {
  const disliked = new Set(votes.filter(vote => vote.choice < 0).map(vote => vote.id));
  // Check the original vote key without migrating or rewriting the saved vote.
  const previous = [];
  for (const { id } of votes) {
    if (typeof id !== 'string') continue;
    if (id.startsWith('doi:')) previous.push({ doi: id.slice(4) });
    const match = /^id:(?:pmid|pubmed):([1-9]\d{0,11})$/.exec(id);
    if (match) previous.push({ id: id.slice(3), pmid: match[1] });
  }
  const excluded = excludedRecommendationIds(papers, knownPapers, bookmarks, picks, previous);
  const { index: signals, signals: feedback } = signalsByTerm(votes, picks, bookmarks, excluded);
  const frequencies = new Map();
  const candidates = [];
  for (const paper of papers) {
    const id = recommendationId(paper);
    if (excluded.has(id) || (!id && holdFromRecommendations(paper))) continue;
    const terms = signals.size ? recommendationTerms(paper.title).filter(term => signals.has(term)) : [];
    for (const term of terms) frequencies.set(term, (frequencies.get(term) || 0) + 1);
    candidates.push({ paper, id, terms });
  }
  const weightedSearches = searches.size && feedback.size
    ? withSearchFeedback(searches, candidates, feedback, feedbackPapers(feedback, [picks, bookmarks, papers, knownPapers]), catalog)
    : searches;
  const rareLimit = Math.max(2, candidates.length / 40);
  let weakMatch;
  const ranked = candidates.map(({ paper, id, terms }, index) => {
    const overlaps = new Map();
    for (const term of terms) for (const signal of signals.get(term)) {
      if (signal.id === id) continue;
      if (!overlaps.has(signal)) overlaps.set(signal, []);
      overlaps.get(signal).push(term);
    }
    let score = 0, savedDays = 0, pickDays = 0;
    const positive = new Set(), negative = new Set(), saved = new Set(), picked = new Set();
    for (const [signal, common] of overlaps) {
      if (signal.choice) {
        score += signal.choice * Math.min(common.length, 3);
        for (const term of common) (signal.choice > 0 ? positive : negative).add(term);
      } else if (common.length >= 2 || frequencies.get(common[0]) <= rareLimit) {
        // A single frequent word is too broad to infer interest from saving.
        if (signal.picked) pickDays = Math.min(4.5, pickDays + 1.5 * common.length);
        else savedDays = Math.min(3, savedDays + common.length);
        for (const term of common) (signal.picked ? picked : saved).add(term);
      }
    }
    const date = validPublicationDate(paper.publishedAt) ? Date.parse(paper.publishedAt) / DAY_MS : -Infinity;
    const bounded = Math.max(-8, Math.min(8, score));
    const topicNames = topicMatches.get(paper.id) || [];
    // Explicit feedback takes precedence over picks and bookmarks, which
    // take precedence over searches. No duplicate boost for the same paper.
    const weak = !score && !negative.size && !disliked.has(id);
    const pickBoost = weak && pickDays >= savedDays ? pickDays : 0;
    const bookmarkDays = weak && !pickBoost ? savedDays : 0;
    const search = weak && !pickBoost && !bookmarkDays ? weightedSearches.get(paper.id) : null;
    const matched = score > 0 ? positive : score < 0 ? negative : pickBoost ? picked : saved;
    // Within an exact date and score tie, prefer more specific evidence.
    const single = score > 0 && positive.size === 1 ? positive.values().next().value : null;
    const broad = single && frequencies.get(single) > rareLimit;
    let weakTitle = false;
    if (broad && score === 1 && overlaps.size === 1 && candidates.length >= 100 && candidates.length <= 1000) {
      weakMatch ??= weakTitleMatch(candidates);
      weakTitle = weakMatch(overlaps.keys().next().value, paper, single);
    }
    const rankDay = date + (weakTitle ? 0.5 : 2 * bounded) + bookmarkDays + pickBoost + (search?.days || 0) + Math.min(6, 3 * topicNames.length);
    return { paper, index, score: bounded, bookmarkDays, date, rankDay, ...(broad ? { broad } : {}),
      ...(weakTitle ? { weakTitle } : {}),
      ...(pickBoost ? { pickDays: pickBoost } : {}), ...(search ? { search } : {}),
      matched: [...matched].slice(0, 4), topicNames };
  }).sort((a, b) => (b.rankDay - a.rankDay) || breakTie(a, b));
  if (!topicMatches.size) return ranked;
  const promoted = surfaceTopicMatches(ranked, votes, isRead);
  if (!ranked.some(row => row.search)) return promoted;
  // A search can change which two topics are already in the first eight.
  // Preserve the exact no-search order before read/language filters run.
  const ordinary = surfaceTopicMatches(ranked.slice().sort(withoutSearch), votes, isRead);
  const positions = new Map(ordinary.map((row, index) => [row.index, index]));
  for (const row of promoted) row.ordinaryIndex = positions.get(row.index);
  return promoted;
}
