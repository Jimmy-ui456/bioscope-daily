import { attachEnrichment, translationOf } from './enrichment.js?v=0.2.148';
import { phraseOffset } from './reading-hit.js?v=0.2.148';
import { bilingualExpansion, chemicalBoundary, compoundText } from './search-terms.js?v=0.2.148';
import { coliAlias } from './reader.js?v=0.2.148';

const coliNames = ['大肠杆菌', '大肠埃希菌', '大肠埃希氏菌', 'Escherichia coli', 'E. coli', 'E.coli', 'E coli', 'Ecoli'];

export const LOCAL_TOPIC_LIMIT = 20;
const normal = value => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

export function localTopicSnapshot(value) {
  const { id, name, phrases, enabled } = value || {};
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)
    || typeof name !== 'string' || !name.trim() || name.length > 60 || /\p{Cc}/u.test(name)
    || typeof enabled !== 'boolean' || !Array.isArray(phrases) || !phrases.length || phrases.length > 12) return null;
  const unique = new Map();
  for (const phrase of phrases) {
    if (typeof phrase !== 'string' || !phrase.trim() || phrase.length > 100 || /\p{Cc}/u.test(phrase)) return null;
    if (!unique.has(normal(phrase))) unique.set(normal(phrase), phrase.trim());
  }
  return { id, name: name.trim(), phrases: [...unique.values()], enabled,
    ...(value.bilingual === true ? { bilingual: true } : {}),
    ...(value.wholeWords === true ? { wholeWords: true } : {}) };
}

export function restoreLocalTopics(value) {
  if (value === undefined) return { items: [], skipped: 0 };
  if (!Array.isArray(value)) return { items: [], skipped: 1 };
  const items = [], keys = new Set();
  for (const entry of value) {
    if (items.length >= LOCAL_TOPIC_LIMIT) break;
    const topic = localTopicSnapshot(entry);
    if (!topic || keys.has('id:' + topic.id) || keys.has('name:' + normal(topic.name))) continue;
    keys.add('id:' + topic.id); keys.add('name:' + normal(topic.name)); items.push(topic);
  }
  return { items, skipped: value.length - items.length };
}

// Keep user-entered phrases separate from the public glossary. An old topic
// remains literal, and disabling this option never removes the reader's words.
export function localTopicTerms(topic) {
  const terms = new Map();
  function include(term) {
    const key = normal(term);
    if (key && !terms.has(key)) terms.set(key, term.trim());
  }
  for (const phrase of topic.phrases) include(phrase);
  if (topic.bilingual === true) {
    for (const phrase of topic.phrases) {
      const equivalents = coliAlias.test(normal(phrase)) ? coliNames : bilingualExpansion(phrase)?.terms;
      for (const term of equivalents || []) include(term);
    }
  }
  return [...terms.values()];
}

export function localTopicHighlights(topic) {
  const terms = localTopicTerms(topic);
  return terms.map(text => topic.wholeWords === true || (topic.bilingual === true && (coliAlias.test(normal(text)) || chemicalBoundary(normal(text))))
    ? { text, wholeWords: true } : text);
}

// Build editable drafts only. Commas in a single phrase must stay literal.
// Never silently drop phrases that exceed the online form's group limit.
export function localTopicOnlineChoices(topic) {
  const terms = localTopicTerms(topic);
  const choices = terms.map(term => ({ label: term, fields: { terms: term } }));
  const group = terms.join(', ');
  if (terms.length > 1 && terms.length <= 5 && group.length <= 160 &&
      terms.every(term => !/[,，\p{Cc}\p{Cf}]/u.test(term))) {
    choices.unshift({ label: `任一词组（${terms.length} 个）`, fields: { anyPhrases: group } });
  }
  return choices;
}

export function localTopicPreview(papers, phrases, catalog = {}, options = null) {
  const topic = localTopicSnapshot({ id: 'preview', name: 'direct', phrases, enabled: true, wholeWords: options?.wholeWords });
  if (!topic) return null;
  const combined = { ...topic, name: 'combined', bilingual: true };
  const extraTerms = localTopicTerms(combined).slice(topic.phrases.length);
  if (!extraTerms.length && !options) return null;
  const variants = [topic, combined];
  if (options) variants.push({ ...(options.bilingual ? combined : topic), name: 'alternative', wholeWords: !topic.wholeWords });
  const matches = localTopicMatches(papers, variants, catalog);
  let direct = 0, total = 0, alternative = 0;
  for (const names of matches.values()) {
    if (names.includes('direct')) direct++;
    if (names.includes('combined')) total++;
    if (names.includes('alternative')) alternative++;
  }
  if (!options) return { direct, total, extraTerms };
  const selected = options.bilingual ? total : direct;
  return { direct, total, extraTerms, partial: topic.wholeWords ? alternative : selected, whole: topic.wholeWords ? selected : alternative };
}

// The caller supplies separate normalized title and abstract fields, so
// phrases, punctuation and English word boundaries retain the topic's rules.
export function localTopicPredicate(topic) {
  const terms = localTopicHighlights(topic).map(entry => typeof entry === 'string'
    ? { text: normal(entry), wholeWords: false }
    : { text: normal(entry.text), wholeWords: true });
  return (fields, titleOnly = false, originalTitle = '') => {
    // The catalog folds dash variants in historical titles for free-text
    // search. Saved topic phrases preserve them as entered.
    if (/[‐‑‒–—]/u.test(originalTitle)) fields = [normal(originalTitle), ...fields.slice(1)];
    return terms.some(term => fields.some((text, i) =>
      (!titleOnly || i % 2 === 0) && text && (topic.bilingual === true && !term.wholeWords
        ? compoundText(text, term.text) : phraseOffset(text, term.text, term.wholeWords) >= 0)));
  };
}

export function localTopicMatches(papers, topics, catalog = {}) {
  const compiled = topics.map(topic => ({ name: topic.name, test: localTopicPredicate(topic) }));
  const matches = new Map();
  if (!compiled.length) return matches;
  for (const paper of papers) {
    const title = normal(paper.title || ''), abstract = normal(paper.abstract || '');
    const translated = translationOf(attachEnrichment(paper, catalog));
    const titleZh = normal(translated?.titleZh || ''), abstractZh = normal(translated?.abstractZh || '');
    const fields = [title, abstract, titleZh, abstractZh];
    const names = compiled.filter(topic => topic.test(fields)).map(topic => topic.name);
    if (names.length) matches.set(paper.id, names);
  }
  return matches;
}
