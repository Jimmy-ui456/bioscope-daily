import { holdFromRecommendations } from './core.js?v=0.2.146';
import { phraseOffset } from './reading-hit.js?v=0.2.146';
import { coliAlias, coliName, titleAbstractFields } from './reader.js?v=0.2.146';
import { bilingualExpansion } from './search-terms.js?v=0.2.146';

const DAY = 86_400_000;
const RETENTION = 14 * DAY;
const LIMIT = 12;
const WEIGHTS = [0, 0.4, 0.9, 1.5];
const skip = new Set('or and not in of on an as at by to the is are for from with this that study studies research analysis results novel using based article paper review 研究 分析 影响 论文 综述 文献'.split(' '));

// Keep only short phrases attested in a result's title or abstract. Never keep
// the query string, fields, account, source URL, paper history or identifiers.
function normalize(value) {
  if (typeof value !== 'string' || value.length > 160) return null;
  const term = value.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
  // Keep the existing punctuation-free storage format for E. coli aliases.
  if (term.includes('.') && coliAlias.test(term)) return 'escherichia coli';
  if (term.length < 2 || term.length > 60 || skip.has(term) || term.split(' ').length > 6 ||
      !/^\p{L}[\p{L}\p{M}\d -]*$/u.test(term) || !/\p{L}.*\p{L}/u.test(term) ||
      /^(?:pmc|pmid|pmcid|doi|https?|www|orcid)[ -]?\d*\b/u.test(term) ||
      /\b(?:and|or|not)\b/u.test(term) || /\d{6}/u.test(term)) return null;
  return term;
}

// A small allowlist lets a singular noun match its regular plural without
// accepting arbitrary suffixes, word fragments, abbreviations or identifiers.
const pluralNoun = /(?:^|[ -])(?:cell|dataset|enzyme|fermentation|food|gene|lipid|metabolite|method|model|network|organism|plant|protein|sample|sequence|strain|yeast)$/u;
function matcher(term) {
  if (coliAlias.test(term)) return field => (field.includes('coli') || field.includes('大肠')) && coliName.test(field);
  const names = [term, ...(bilingualExpansion(term)?.terms || [])];
  const plurals = new Set(names.filter(name => pluralNoun.test(name)));
  return field => {
    if (!field) return false;
    for (const name of names) {
      if (!field.includes(name)) continue;
      if (phraseOffset(field, name, true) >= 0 || (plurals.has(name) && phraseOffset(field, name + 's', true) >= 0)) return true;
    }
    return false;
  };
}
const sameConcept = (term, other) => term === other || (coliAlias.test(term) && coliAlias.test(other)) || Boolean(bilingualExpansion(term)?.terms.includes(other));
const contains = (text, term) => coliAlias.test(term) ? coliName.test(text) : phraseOffset(text, term, true) >= 0;
const parts = item => item.also ? [item.term, ...item.also] : [item.term];
export const interestLabel = item => parts(item).join(' + ');
const sameGroup = (a, b) => a.length === b.length && a.every(term => b.some(other => sameConcept(term, other)));
const validGroup = terms => terms.length > 0 && terms.length <= 4 && terms.every((term, i) =>
  term && normalize(term) === term && !terms.slice(0, i).some(other => sameConcept(term, other)));
// A title hit for only part of a group gets the lower abstract weight.
function matchStrength(tests, title, abstract, zhTitle, zhAbstract) {
  let strength = 1;
  for (const matches of tests) {
    if (matches(title) || matches(zhTitle)) continue;
    if (!matches(abstract) && !matches(zhAbstract)) return 0;
    strength = 0.5;
  }
  return strength;
}

export function confirmedTerms(result, catalog = {}, excluded = null) {
  if (!result?.matchedTerms || result.error) return [];
  const terms = [];
  for (const paper of result.papers) {
    if (holdFromRecommendations(paper)) continue;
    const fields = titleAbstractFields(paper, catalog);
    for (const value of result.matchedTerms(paper)) {
      const term = normalize(value?.wholeWords === true ? value.text : value);
      if (!term || terms.some(t => sameConcept(t, term)) || !fields.some(text => contains(text, term))) continue;
      if (excluded?.(paper)) break;
      terms.push(term);
      if (terms.length === 4) return terms;
    }
  }
  return terms;
}

// Each entry is the evidence of one successful path through a catalog
// expression. Failed branches, exclusions, metadata and IDs have no hits.
// Never let a partial or overlong conjunction turn into separate boosts.
export function catalogInterest(result, catalog = {}, excluded = null) {
  if (result.error || !result.evidence?.size) return null;
  const groups = [];
  let count = 0;
  for (const [paper, hits] of result.evidence) {
    if (holdFromRecommendations(paper) || excluded?.(paper)) continue;
    const fields = titleAbstractFields(paper, catalog);
    const terms = [];
    for (const hit of hits) {
      const term = normalize(hit);
      if (!term || !fields.some(matcher(term))) { terms.length = 0; break; }
      if (!terms.some(other => sameConcept(term, other))) terms.push(term);
      if (terms.length > 4) break;
    }
    if (!terms.length || count + terms.length > 4 || groups.some(group => sameGroup(group, terms))) continue;
    groups.push(terms);
    count += terms.length;
    if (count === 4) break;
  }
  return count ? { groups } : null;
}

export function onlineTerms(fields, papers) {
  if (fields.doi?.trim() || !papers?.length) return [];
  const terms = [fields.terms, fields.title, ...(fields.anyPhrases || '').split(/[,，]/u)].filter(Boolean);
  return confirmedTerms({ papers, matchedTerms: () => terms });
}

function defaults() {
  return { version: 1, weight: 2, picks: true, items: [] };
}
function active(items, now) {
  return items.filter(item => item.at <= now && now - item.at < RETENTION);
}

// Each mutation reads the current settings again. An old tab must not
// re-enable learning or bring back words cleared in another tab.
export function searchPreferences(storage, key) {
  function read(now = Date.now()) {
    try {
      const raw = storage.getItem(key);
      if (raw === null) return defaults();
      if (raw.length <= 6000) {
        const value = JSON.parse(raw);
        if (value?.version === 1 && WEIGHTS[value.weight] !== undefined && Number.isInteger(value.weight) &&
            typeof value.picks === 'boolean' && Array.isArray(value.items) && value.items.length <= LIMIT &&
            value.items.every(item => item && (item.also === undefined || (Array.isArray(item.also) && item.also.length)) &&
              validGroup(parts(item)) && Number.isSafeInteger(item.at) && item.at > 0) &&
            value.items.flatMap(parts).length <= LIMIT) {
          const items = value.weight ? active(value.items, now) : [];
          const state = { version: 1, weight: value.weight, picks: value.picks, items };
          if (items.length !== value.items.length && storage.getItem(key) === raw) {
            try { storage.setItem(key, JSON.stringify(state)); } catch { /* Expired terms still cannot rank. */ }
          }
          return state;
        }
      }
      return { ...defaults(), weight: 0, unavailable: true };
    } catch { return { ...defaults(), weight: 0, unavailable: true }; }
  }
  function update(change, now = Date.now()) {
    if (!change) return false;
    const current = read(now);
    if (current.unavailable && !change.reset) return false;
    const next = change.reset ? defaults() : current;
    if (change.weight !== undefined) {
      if (!Number.isInteger(change.weight) || WEIGHTS[change.weight] === undefined) return false;
      next.weight = change.weight;
    }
    if (typeof change.picks === 'boolean') next.picks = change.picks;
    if (change.clear || !next.weight) next.items = [];
    else if (change.remove) next.items = next.items.filter(item => interestLabel(item) !== change.remove);
    else if (change.groups || change.terms) {
      if (!change.groups && !Array.isArray(change.terms)) return false;
      const groups = change.groups || change.terms.map(normalize).filter(Boolean).map(term => [term]);
      if (!Array.isArray(groups) || !groups.length || !groups.every(g => Array.isArray(g) && validGroup(g))) return false;
      for (const group of groups.slice().reverse()) {
        next.items = next.items.filter(item => !sameGroup(parts(item), group));
        const [term, ...also] = group;
        next.items.unshift({ term, ...(also.length ? { also } : {}), at: now });
      }
      while (next.items.flatMap(parts).length > LIMIT) next.items.pop();
    }
    try { storage.setItem(key, JSON.stringify(next)); return true; }
    catch { return false; }
  }
  return { read, update };
}

// Time-equivalent tie breaker. Keep the strongest match per paper, even
// when a query is repeated, a bilingual synonym matches, or several terms overlap.
export function searchScores(papers, prefs, catalog = {}, now = Date.now()) {
  const scores = new Map();
  const weight = WEIGHTS[prefs.weight];
  if (!weight || !prefs.items.length) return scores;
  const recent = active(prefs.items, now).map(item => {
    const words = parts(item);
    return { term: interestLabel(item), words, tests: words.map(matcher),
      boost: weight * (1 - Math.floor((now - item.at) / DAY) / 14) };
  });
  for (const paper of papers) {
    if (holdFromRecommendations(paper)) continue;
    const [title, abstract, zhTitle, zhAbstract] = titleAbstractFields(paper, catalog);
    let best;
    for (const { term, words, tests, boost } of recent) {
      if (best && best.days >= boost) continue;
      const strength = matchStrength(tests, title, abstract, zhTitle, zhAbstract);
      if (!strength) continue;
      const days = boost * strength;
      if (!best || best.days < days) best = { term, ...(words.length > 1 ? { words } : {}), inTitle: strength === 1, days, slots: prefs.weight };
    }
    if (best) scores.set(paper.id, best);
  }
  return scores;
}

// Derive support from current feedback, not a second permanent copy of it.
// An online citation may have a title but no locally available abstract.
export function withSearchFeedback(searches, candidates, signals, references = new Map(), catalog = {}) {
  if (!searches.size || !signals.size) return searches;
  const evidence = new Map();
  for (const { term, words } of searches.values()) {
    if (!evidence.has(term)) evidence.set(term, { tests: (words || [term]).map(matcher), positive: [] });
  }
  const local = new Map(candidates.map(({ id, paper }) => [id, searches.get(paper.id)?.term]));
  for (const { id, choice, picked, title } of signals.values()) {
    // A dislike already suppresses this paper and similar titles in ranking.
    // It does not revoke an explicit interest for every other subject.
    if (choice < 0) continue;
    const reference = references.get(id);
    const fields = reference ? [...titleAbstractFields(reference, catalog)] : [];
    if (title && title !== reference?.title) fields.push(title.normalize('NFKC').replace(/\s+/gu, ' ').toLowerCase());
    for (const [term, group] of evidence) {
      if (local.get(id) !== term && !group.tests.every(test => fields.some(test))) continue;
      group.positive.push({ id, factor: choice > 0 ? 2 : picked ? 1.6 : 1.25,
        source: choice > 0 ? '喜欢' : picked ? '精选' : '收藏' });
    }
  }
  for (const group of evidence.values()) group.positive.sort((a, b) => b.factor - a.factor);
  const adjusted = new Map();
  for (const { id, paper } of candidates) {
    const match = searches.get(paper.id);
    if (!match) continue;
    const { positive } = evidence.get(match.term);
    const link = positive.find(item => item.id !== id);
    adjusted.set(paper.id, link ? { ...match, source: link.source, days: match.days * link.factor } : match);
  }
  return adjusted;
}
