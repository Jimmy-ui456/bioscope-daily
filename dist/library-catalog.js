import { cleanDoi, isRetracted, paperPmcid, publicationNotice, validPublicationDate } from './core.js?v=0.2.202';
import { comparableTitle, pmcCompanion } from './paper-navigation.js?v=0.2.202';
import { compileReaderQuery } from './reader-query.js?v=0.2.202';
import { titleAbstractFields, coliAlias, coliName, pairedNames, searchIdentifier } from './reader.js?v=0.2.202';
import { onlineCitation } from './online-search.js?v=0.2.202';
import { mergeVolumes } from './catalog-volumes.js?v=0.2.202';
import { indexedNames } from './catalog-names.js?v=0.2.202';
import { productName, bilingualExpansion, shortSearchTerm, markSearchTerms, chemicalBoundary, compoundText } from './search-terms.js?v=0.2.202';
import { phraseOffset } from './reading-hit.js?v=0.2.202';
import { localTopicPredicate } from './local-topics.js?v=0.2.202';
import directoryInfo from './catalog-directory-info.js?v=0.2.202';
import journalNames from './catalog-journals.js?v=0.2.202';

// This fragment contains only two or three explicit public identifiers.
// Never interpret terms, filters, actions, addresses or a reader's state here.
const idPrefix = '#library/ids/';
export function identifierPath(ids) {
  if (!Array.isArray(ids) || ![2, 3].includes(ids.length) || new Set(ids).size !== ids.length ||
      !ids.every(id => typeof id === 'string' && id.length <= 350) || ids.join(' ').length > 512) return null;
  for (const id of ids) {
    if (/^[1-9]\d{4,11}$/.test(id) || /^PMC[1-9]\d{0,11}$/.test(id)) continue;
    if (!/^10\.\d{4,9}\/[a-z0-9._;()/-]+$/.test(id) || /\/.*10\.\d{4,9}\//.test(id) ||
        searchIdentifier(id)?.value !== id) return null;
  }
  return idPrefix + ids.map(encodeURIComponent).join('/');
}

// A public example can point to a local search. Only two simple terms
// are accepted. Never import reader state, actions or remote addresses.
export function catalogFromHash(hash) {
  if (typeof hash !== 'string' || hash.length > 3100) return null;
  if (hash.startsWith(idPrefix)) {
    let ids;
    try { ids = hash.slice(idPrefix.length).split('/').map(decodeURIComponent); }
    catch { return null; }
    if (identifierPath(ids) !== hash) return null;
    return { query: ids.join(' '), within: '', quick: true, identifiers: true };
  }
  const path = /^#library(\/quick)?\?/.exec(hash);
  if (!path) return null;
  const params = new URLSearchParams(hash.slice(path[0].length));
  for (const [name, value] of params) {
    if (!['q', 'within'].includes(name) || params.getAll(name).length !== 1 ||
        !value.trim() || value.length > 160 || !/^[\p{L}\p{M}\p{N}\p{Zs}\p{Pd}.,−·]+$/u.test(value) ||
        !/[\p{L}\p{N}]/u.test(value)) return null;
  }
  const query = params.get('q')?.trim();
  if (!query) return null;
  const fields = { query, within: params.get('within')?.trim() || '' };
  return path[1] ? { ...fields, quick: true } : fields;
}

export const CATALOG_SIZE = 50_000;
export const catalogDefaults = Object.freeze({ author: '', journal: '', fromYear: '', toYear: '', query: '', within: '', section: '', titleOnly: false, abstracts: false });
export const CATALOG_PROVIDERS = ['europepmc', 'crossref', 'openalex', 'doaj', 'plos'];
// New provider codes are restricted to the versioned extension, so the
// original pack continues to reject unknown source codes.
export const EXTENSION_PUBMED = 5;
function normalize(value) {
  const text = String(value || '');
  if (!/[^\x20-\x7e]| {2}/.test(text)) return text.trim().toLowerCase();
  return text.normalize('NFKC').replace(/[‐‑‒–—]/gu, '-').replace(/\s+/gu, ' ').trim().toLowerCase();
}

// Keep the original IDs, links and saved references intact. Collapse only a
// proven PMC/MED pair when both are visible in the same set of results.
export function readablePapers(papers, companions) {
  const pmcGroups = new Map();
  for (const p of papers) {
    const id = paperPmcid(p);
    if (!id) continue;
    if (!pmcGroups.has(id)) pmcGroups.set(id, []);
    pmcGroups.get(id).push(p);
  }
  const hidden = new Set();
  for (const pair of pmcGroups.values()) {
    if (pair.length !== 2) continue;
    const shell = pair.find(p => p.source === 'PMC' && typeof p.abstract === 'string' && !p.abstract.trim());
    const counterpart = shell && pair.every(p => typeof p.abstract === 'string') && pmcCompanion(shell, { pmcGroups });
    if (counterpart) {
      hidden.add(shell);
      companions?.set(shell.id, counterpart.id);
    }
  }
  return hidden.size ? papers.filter(p => !hidden.has(p)) : papers;
}

// Resolve source pairs before a dislike can leave a previously hidden PMC
// record on its own. Respect an explicit like for that other record.
export function readableCatchup(papers, choice) {
  const companions = new Map();
  const preferred = readablePapers(papers, companions);
  const denied = new Set(preferred.filter(p => choice(p) < 0).map(p => p.id));
  if (!denied.size) return preferred;
  return papers.filter(p => {
    if (denied.has(p.id)) return false;
    const full = companions.get(p.id);
    return !full || (denied.has(full) && choice(p) > 0);
  });
}

export function workKeys(p) {
  const doi = cleanDoi(p.doi), pmc = paperPmcid(p);
  const keys = [];
  if (doi) keys.push('d:' + doi);
  if (p.pmid) keys.push('p:' + p.pmid);
  if (pmc) keys.push('c:' + pmc);
  if (p.source && p.sourceId) keys.push('s:' + p.source + ':' + p.sourceId);
  if (p.id) keys.push('i:' + p.id);
  return keys;
}

// A few sources repeatedly encode inline emphasis. Strip only the known
// formatting wrappers so the displayed, indexed and exported titles agree.
function citationTitle(title) {
  if (!title?.includes('&')) return title;
  return title.replace(/&(?:amp;){0,10}lt;\/?(?:em|strong|i|b|sub|sup)&(?:amp;){0,10}gt;/giu, '').replace(/\s+/gu, ' ').trim();
}

function titleKeyFromText(text) {
  return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function titleKey(title) {
  return titleKeyFromText(normalize(citationTitle(title)));
}

// Tuple format is data only. Never take a URL from a downloaded row.
export function unpackRow(row, authors = row[9] || '') {
  const [title, doi, pmid, pmcid, publishedAt, journal, kind, source, key] = row;
  return { title: citationTitle(title), doi: doi || null, pmid: pmid || null, pmcid: pmcid || null, publishedAt,
    year: publishedAt.slice(0, 4), journal, authors: typeof authors === 'string' ? authors : '', provider: kind === EXTENSION_PUBMED ? 'pubmed' : CATALOG_PROVIDERS[kind], source: source || undefined,
    sourceId: key || pmid || pmcid, abstract: '' };
}

export function catalogCitation(p) {
  const item = onlineCitation(p);
  if (!item) return null;
  return { ...item, ...(item.provider === 'pubmed' ? { sourceId: item.pmid } : {}),
    pmid: p.pmid || item.pmid, pmcid: p.pmcid, journal: item.journal || p.journal, authors: p.authors || item.authors || '',
    ...(p.issn || p.journalIssn ? { issn: p.issn || p.journalIssn } : {}) };
}

async function decompress(payload) {
  if (typeof payload !== 'string' || payload.length > 8_000_000) throw new Error('题录包大小异常');
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}

// The original nine-column catalog stays usable by existing readers. Each
// optional byline is bound to the exact identifier at that position.
export const bylineKey = row => row[2] || row[1] || row[3];

export async function decodeBylines(payload, rows) {
  if (typeof payload !== 'string' || payload.length > 3_420_000) throw new Error('作者索引大小异常');
  const names = await decompress(payload);
  if (!Array.isArray(names) || names.length !== rows.length || names.some((entry, i) =>
    !Array.isArray(entry) || entry.length !== 2 || !entry[0] || entry[0] !== bylineKey(rows[i]) ||
    typeof entry[1] !== 'string' || entry[1].length > 6000 || /[\p{Cc}\p{Cf}<>@]/u.test(entry[1]))) {
    throw new Error('作者索引与题录不一致');
  }
  return names.map(entry => entry[1]);
}

// Keep each successful response independently. A transient failure can be
// retried once, without reloading the other files or waiting for user input.
export async function catalogSources({ archive, earlier, extra, extension }, mayRetry = () => false) {
  async function read(source) {
    let result;
    try { result = await source(); }
    catch (error) {
      if (!(error instanceof TypeError)) return null;
    }
    if (result != null || !mayRetry()) return result ?? null;
    return source();
  }
  const inputs = [archive, earlier, extra];
  if (extension) inputs.push(extension);
  const results = await Promise.allSettled(inputs.map(read));
  const [rows, previous, supplemental, more] = results.map(r => r.status === 'fulfilled' ? r.value ?? null : null);
  return { rows, previous, supplemental, ...(extension ? { more } : {}) };
}

export async function decodeCatalog(payload, expected = CATALOG_SIZE) {
  const rows = await decompress(payload);
  if (!Array.isArray(rows) || rows.length !== expected || rows.some(row =>
    !Array.isArray(row) || row.length !== 9 || !CATALOG_PROVIDERS[row[6]] ||
    row.some((v, i) => i === 6 ? !Number.isInteger(v) : typeof v !== 'string') || !row[0])) {
    throw new Error('题录包不完整');
  }
  return rows;
}

// The extension is a separate asset so older readers can still use their
// exact 50,000-row catalog and its position-bound bylines. The signed file
// stores each field as a column. No link targets or executable data are read.
export async function decodeCatalogExtension(payload) {
  if (typeof payload !== 'string' || payload.length > 1_100_000) throw new Error('新增题录大小异常');
  const { version, count, columns } = await decompress(payload) || {};
  if (version !== 1 || !Number.isInteger(count) || count < 1 || count > 20_000
    || !Array.isArray(columns) || columns.length !== 10 || columns.some(col => !Array.isArray(col) || col.length !== count)) {
    throw new Error('新增题录结构不完整');
  }
  const rows = [];
  for (let i = 0; i < count; i++) {
    const row = columns.map(col => col[i]);
    const [title, doi, pmid, pmcid, date, journal, , source, key, authors] = row;
    if (row.some((v, j) => j === 6 ? v !== 0 && !(v === EXTENSION_PUBMED && source === 'MED') : typeof v !== 'string')
      || !title || title.length > 1250 || journal.length > 125 || authors.length > 6000
      || /[\p{Cc}\p{Cf}]/u.test(title + journal + authors) || /[<>@]/u.test(authors)
      || !validPublicationDate(date) || !['MED', 'PMC', 'PPR', 'AGR', 'ETH'].includes(source)
      || (doi && (doi.length > 350 || cleanDoi(doi) !== doi || /[<>"\\\p{C}]/u.test(doi)
        || doi.split('/').some(part => !part || part === '.' || part === '..')))
      || (pmid && !/^[1-9]\d{0,11}$/u.test(pmid)) || (pmcid && !/^PMC[1-9]\d*$/u.test(pmcid))
      || (!doi && !pmid && !pmcid) || (source === 'MED' && (!pmid || key))
      || (source === 'PMC' && (!pmcid || key || pmid)) || (source === 'PPR' && !/^PPR[1-9]\d*$/u.test(key))
      || (!['PMC', 'MED'].includes(source) && (!/^[\w.:-]{1,160}$/u.test(key) || /^\.{1,2}$/u.test(key)))) {
      throw new Error('新增题录字段无效');
    }
    rows.push(row);
  }
  return rows;
}

export function catalogIndex({ current = [], earlier = [], extras = [], supplements = [], rows = [], translations = {}, bylines = [], volumes = [] }) {
  const records = [], seen = new Set(), titles = new Set();
  const recent = current.concat(earlier);
  // PMCID alone cannot settle contradictory local journal records.
  // Keep these pairs visible unless pmcCompanion has verified the match.
  const blocked = new Set(recent.filter(isRetracted).flatMap(workKeys));
  function add(paper, section, fields, archivePosition) {
    if (section === 'archive' && publicationNotice(paper)?.withdrawn) return;
    const keys = workKeys(paper);
    const published = cleanDoi(paper.publishedDoi);
    if (published) keys.push('d:' + published);
    if (!keys.length || keys.some(k => blocked.has(k) || (seen.has(k) && (section === 'archive' || !k.startsWith('c:'))))) return;
    const titleText = normalize(paper.title);
    const cleanTitle = citationTitle(paper.title);
    const title = titleKeyFromText(cleanTitle === paper.title ? titleText : normalize(cleanTitle));
    if ((section === 'archive' || section === 'extra') && title && titles.has(title)) return;
    for (const key of keys) seen.add(key);
    if (title) titles.add(title);
    const texts = fields || [titleText, normalize(paper.abstract), '', ''];
    // Keep title fields even and abstract fields odd. An indexed name is
    // evidence of a match, never a substitute for a readable abstract.
    const terms = section === 'archive' && indexedNames(paper);
    if (terms) for (const term of terms) texts.push('', term);
    records.push({ paper, section, archivePosition, titleText, texts, date: String(paper.publishedAt || paper.year || '') });
  }
  const live = new Set(current);
  const companions = new Map();
  const local = readablePapers(recent, companions).slice().sort((a, b) => Number(Boolean(b.abstract)) - Number(Boolean(a.abstract)));
  for (const p of local) add(p, live.has(p) ? 'current' : 'earlier', titleAbstractFields(p, translations));
  for (const p of extras) if (!isRetracted(p)) add(p, 'extra');
  const recentCount = records.length;
  for (const [i, row] of rows.entries()) add(unpackRow(row, bylines[i]), 'archive', undefined, i);
  // Keep the richer author and journal metadata when an older supplemental
  // record also occurs in the archive. Do not count it as a new arrival.
  for (const p of supplements) if (!isRetracted(p)) add(p, 'extra');
  records.sort((a, b) => b.date.localeCompare(a.date));
  if (volumes.length) {
    for (const k of blocked) seen.add(k);
    const names = new Set(Array.from(titles, title => title.replaceAll(' ', '')));
    return { records: mergeVolumes(records, volumes, seen, names), recentCount, companions };
  }
  if (rows.length) identifierIndexes.set(records, new Map());
  return { records, recentCount, companions };
}



// Paired by ISSN in the two metadata sources. Match the complete pair only,
// so that a journal with an additional suffix remains a different journal.
const journalPairs = [
  ['Metab Eng', 'Metabolic Engineering'],                          // 1096-7176
  ['ACS Synth Biol', 'ACS Synthetic Biology'],                     // 2161-5063
  ['Microb Cell Fact', 'Microbial Cell Factories'],                // 1475-2859
  ['Synth Syst Biotechnol', 'Synthetic and Systems Biotechnology'], // 2405-805X
  ['Biotechnol Adv', 'Biotechnology Advances'],                    // 0734-9750
  ['Curr Opin Biotechnol', 'Current Opinion in Biotechnology'],    // 0958-1669
  ['Appl Microbiol Biotechnol', 'Applied Microbiology and Biotechnology'], // 0175-7598
  ['Biotechnol Bioeng', 'Biotechnology and Bioengineering'],       // 0006-3592
  ['World J Microbiol Biotechnol', 'World Journal of Microbiology and Biotechnology'], // 1573-0972
  ['Bioresour Technol', 'Bioresource Technology'],                 // 0960-8524
];
const foldName = s => normalize(s).normalize('NFD').replace(/\p{M}+/gu, '').replace(/\.|(?<=l)·(?=l)/gu, '').trim();
export { foldName as journalNameKey };
const journalKey = new Map();
for (const [short, full] of journalPairs) {
  journalKey.set(foldName(short), full);
  journalKey.set(foldName(full), full);
}

// Archive bylines commonly use single ASCII spaces and one final period.
// In that subset only case, the period and outer spaces can change. Keep
// the full Unicode rules for initials, accent marks and nonstandard spaces.
const bylineCache = new WeakMap();
function authorField(p, raw) {
  if (typeof raw !== 'string') return foldName(raw);
  if (!/[^\x20-\x7e]| {2}|\.(?=.)/.test(raw)) {
    return (raw.endsWith('.') ? raw.slice(0, -1) : raw).trim().toLowerCase();
  }
  // A later byline download can fill or replace the metadata on this object.
  let previous = bylineCache.get(p);
  if (previous?.raw !== raw) {
    previous = { raw, text: foldName(raw) };
    bylineCache.set(p, previous);
  }
  return previous.text;
}

// Build the journal dictionary only if a reader actually filters by venue.
// The original pairs also cover publisher spellings that differ from NLM.
let journalAliases;
function journalCode(term) {
  if (!journalAliases) {
    journalAliases = new Map(journalKey);
    for (const [short, full, id] of [...journalNames, ...directoryInfo.aliases]) {
      const a = foldName(short), b = foldName(full);
      const code = journalKey.get(a) || journalKey.get(b) || id;
      journalAliases.set(a, code);
      journalAliases.set(b, code);
    }
  }
  return journalAliases.get(term);
}

// Use public identifiers only. Never treat similar titles or an unverified
// PMCID alone as permission to replace a saved citation with another paper.
export function savedCatalogScope(records, { bookmarks = [], online = [] }, companions = new Map()) {
  const local = bookmarks.map(id => {
    const source = /^epmc:([^:]+):(.+)$/u.exec(id);
    return { id, doi: /^doi:/iu.test(id) ? cleanDoi(id) : null,
      pmid: /^pmid:\d+$/u.test(id) ? id.slice(5) : null,
      source: source?.[1], sourceId: source?.[2] };
  });
  const requests = local.concat(online).map(item => {
    const pmid = item.pmid || (item.source === 'MED' ? item.sourceId : null);
    const keys = workKeys({ ...item, pmid }).filter(key => !key.startsWith('c:'));
    if (companions.has(item.id)) keys.push('i:' + companions.get(item.id));
    return { item, pmid, keys };
  });
  // Avoid a second full-library index. Collect only the IDs on this shelf.
  const index = new Map();
  for (const { keys } of requests) for (const key of keys) index.set(key, undefined);
  if (index.size) {
    for (const row of records) for (const key of workKeys(row.paper)) {
      if (index.has(key)) index.set(key, index.get(key) === undefined ? row : null);
    }
  }
  const selected = new Set();
  let matched = 0;
  for (const { item, pmid, keys } of requests) {
    const hits = new Set(keys.map(key => index.get(key)).filter(row => row !== undefined));
    if (hits.size !== 1 || hits.has(null)) continue;
    const [row] = hits;
    const p = row.paper;
    const pmcid = paperPmcid(item) || (item.source === 'PMC' ? item.sourceId : null);
    if ((pmcid && paperPmcid(p) && pmcid !== paperPmcid(p)) ||
        (item.doi && p.doi && cleanDoi(item.doi) !== cleanDoi(p.doi)) ||
        (pmid && p.pmid && pmid !== p.pmid) ||
        (item.source && item.source === p.source && item.sourceId !== p.sourceId) ||
        (item.title && comparableTitle(item.title) !== comparableTitle(p.title))) continue;
    selected.add(row);
    matched++;
  }
  return { rows: records.filter(row => selected.has(row)), total: requests.length,
    missing: requests.length - matched, merged: matched - selected.size };
}

export function personalCatalogScope(records, { topic, journal, term }, titleOnly = false) {
  if (!topic && !journal) return [];
  const selected = topic || (term && { phrases: [term] });
  const test = selected && localTopicPredicate(selected);
  const venue = journal && metadataMatch(false, journal, true);
  if (journal && !venue) return [];
  return records.filter(({ paper, texts }) => {
    if (venue && (paper.isPreprint || paper.source === 'PPR' || paper.publicationType === 'preprint' || !venue(paper))) return false;
    return !test || test(texts, titleOnly, paper.title);
  });
}

function metadataMatch(isAuthor, value, exact = false) {
  const only = !isAuthor && value.startsWith('=');
  if (only) exact = true;
  const term = foldName(only ? value.slice(1) : value);
  if (!term || term.length > (isAuthor ? 100 : 160) || !/[\p{L}\p{N}]/u.test(term) || term.includes('"')) return null;
  const alias = !isAuthor && journalCode(term);
  const strict = exact || journalKey.has(term);
  // Crossref lists family and given names with a comma. Removing it affects
  // a match only if the query crosses that space, not a single surname.
  const joinNames = term.includes(' ') && !term.includes(',');
  // The same journal occurs on many papers. Check it once per predicate.
  const venues = isAuthor ? null : new Map();
  return p => {
    const raw = isAuthor ? p.authors : p.journal;
    if (!raw || ['作者信息未提供', '期刊信息未提供', '预印本平台'].includes(raw)) return false;
    if (venues) {
      let result = venues.get(raw);
      if (result === undefined) {
        const title = foldName(raw);
        result = title === term || Boolean(alias && journalCode(title) === alias)
          || (!strict && phraseOffset(title, term, true) >= 0);
        if (venues.size < 4096) venues.set(raw, result);
      }
      return result;
    }
    const name = authorField(p, raw);
    const text = joinNames && p.provider === 'crossref' ? name.replace(/,\s+/gu, ' ') : name;
    return phraseOffset(text, term, true) >= 0;
  };
}

export function needsBylines({ query = '', within = '', author = '' } = {}) {
  return Boolean(String(author || '').trim()) || [query, within].some(s =>
    /(?:^|[\s(（+＋])(?:author|auth|au|作者)\s*[:：]/iu.test(s));
}

function metadataFilters({ author, journal, fromYear, toYear }) {
  const start = String(fromYear ?? '').trim(), end = String(toYear ?? '').trim();
  if ([start, end].some(y => y && !/^[1-9]\d{3}$/u.test(y))) return { error: '发表年份请填写四位数字，或留空。' };
  if (start && end && start > end) return { error: '起始年份不能晚于结束年份。' };
  const name = String(author ?? '').trim(), venue = String(journal ?? '').trim();
  const authorTest = name && metadataMatch(true, name), journalTest = venue && metadataMatch(false, venue);
  if ((name && !authorTest) || (venue && !journalTest)) return { error: '请检查作者和期刊名称，字段内直接填写名称即可。' };
  return {
    test(paper) {
      if (start || end) {
        const year = String(paper.publishedAt || paper.year || '').slice(0, 4);
        if (!/^[1-9]\d{3}$/u.test(year) || (start && year < start) || (end && year > end)) return false;
      }
      return (!journalTest || journalTest(paper)) && (!authorTest || authorTest(paper));
    },
  };
}

function catalogIdentifier(input) {
  if (input.includes('"')) return null;
  const id = searchIdentifier(input.replace(/^doi\s*：/iu, 'doi:'));
  if (id) return id;
  // Bare numbers are PubMed lookups in the full catalog. Preserve the
  // reader's ordinary number searches and the original DOI suffix here.
  const term = normalize(input);
  if (/^\d{5,12}$/u.test(term)) return { kind: 'pmid', value: term };
  return /^(?:pmid|pmc)/u.test(term) ? searchIdentifier(term) : null;
}

function matchIdentifier({ kind, value }) {
  if (kind === 'pmcid') return paper => paperPmcid(paper) === value;
  return paper => paper[kind] === value;
}

// A plus may belong to a DOI suffix or URL parameter inside a Boolean query.
function expandPluses(part) {
  return part.replace(/\s+[+＋]\s+/gu, ' AND ').replace(/\S+/gu, token => {
    if (!/[+＋]/u.test(token) || searchIdentifier(token.replace(/^[（(]/u, ''))) return token;
    return token.replace(/(?<=[\p{L}\p{N}])[+＋](?=[\p{L}\p{N}])/gu, ' AND ');
  });
}

function compileField(raw, titleEvidence = false) {
  const input = String(raw || '').trim();
  if (!input) return { test: () => true };
  if (input.length > 512) return { error: '每栏最多 512 个字符。' };
  const identifier = catalogIdentifier(input);
  if (identifier) return { identifier, test: matchIdentifier(identifier) };
  let invalid = false;
  const expression = pairedNames(input).join(' AND ');
  const compiled = compileReaderQuery(expression.split(/("[^"]*")/u).map((part, i) => i % 2 ? part : expandPluses(part)).join(''), (word, quoted) => {
    if (!quoted && /^HAS\s*[:：]\s*PMC$/iu.test(word)) return paper => Boolean(paperPmcid(paper));
    const meta = !quoted && /^(author|auth|au|作者|journal|期刊)\s*[:：]\s*(.*)$/isu.exec(word);
    if (meta) {
      const match = metadataMatch(!/^(journal|期刊)$/iu.test(meta[1]), meta[2].trim().replace(/^"([^"]+)"$/u, '$1'));
      if (!match) invalid = true;
      return match || (() => false);
    }
    const tiab = !quoted && /^(?:TIAB|题名摘要)\s*[:：]\s*(.*)$/isu.exec(word);
    const phrase = tiab ? tiab[1].trim() : word;
    const literal = quoted || /^"[^"]+"$/u.test(phrase);
    const rawTerm = phrase.replace(/^"([^"]+)"$/u, '$1');
    const id = catalogIdentifier(rawTerm);
    if (id) return matchIdentifier(id);
    const term = normalize(rawTerm);
    if (!term || term.includes('"')) invalid = true;
    if (!term) return () => false;
    const terms = [term];
    if (!literal) {
      for (const t of bilingualExpansion(term)?.terms || []) terms.push(normalize(t));
    }
    const product = !literal && productName(term);
    const aliases = !literal && coliAlias.test(term);
    const whole = shortSearchTerm(term);
    const names = terms.map(t => [t, chemicalBoundary(t)]);
    return (_, fields, hits) => {
      // The Boolean parser suppresses positive hits in every NOT branch.
      // Keep exclusions on the original scope, even when looking for a
      // title-only explanation of one successful OR alternative.
      const target = titleEvidence ? (hits ? fields.titles : fields.all) : fields;
      for (const field of target) {
        if (!field) continue;
        const found = product ? field.match(product.match)?.[0] : aliases ? field.match(coliName)?.[0] : whole
          ? (phraseOffset(field, term, true) >= 0 && term) : names.find(([t, exact]) => t && (exact
            ? phraseOffset(field, t, true) >= 0 : compoundText(field, t)))?.[0];
        if (found) { if (hits) hits.push(found); return true; }
      }
      return false;
    };
  }, { traceAlternatives: titleEvidence });
  return invalid ? { error: '请检查词组、作者、期刊名称与双引号是否完整。' } : compiled;
}

// Only attribute evidence for an unambiguous name by itself. A second
// text condition or a Boolean expression may match different fields.
export function catalogAccess(rows, { query, within, titleOnly } = {}) {
  const active = /^HAS:PMC$/i.test(within || '');
  if (!query || (within && !active)) return null;
  const product = !titleOnly && productName(query);
  let title = 0, sourceOnly = 0, pmc = 0;
  for (const row of rows) {
    if (paperPmcid(row.paper)) pmc++;
    if (!product) continue;
    const words = row.texts;
    if (product.match.test(words[0]) || product.match.test(words[2] || '')) title++;
    else if (words.slice(5).some(term => product.match.test(term))) sourceOnly++;
  }
  return { active, pmc, title, sourceOnly };
}

// Preserve the exact result set and the original learning sample. Ranking
// changes presentation only, including the order used by an explicit export.
export function catalogRanking(result, { query = '', within = '', titleOnly = false } = {}) {
  const title = new Set(), readable = new Set();
  const a = compileField(query, true), b = compileField(within, true);
  function titleMatch(row, hits) {
    const { paper, texts } = row;
    const titles = [texts[0], texts[2]];
    const fields = { titles, all: titleOnly ? titles : texts };
    hits.length = 0;
    return a.test(paper, fields, hits) && b.test(paper, fields, hits) && hits.length > 0;
  }
  // A metadata-only or exclusion-only result cannot receive title credit.
  // OR needs a fresh trace as another branch may have supplied the first hit.
  const possible = result.evidence?.size || /\bOR\b/u.test(query) || /\bOR\b/u.test(within);
  if (possible && !result.error && !a.error && !b.error && result.papers.length > 1) {
    const hits = [];
    for (const row of result.papers) {
      if (!titleMatch(row, hits)) continue;
      title.add(row);
      if (row.paper.abstract?.trim()) readable.add(row);
    }
  }
  // The fourth indexed field is the translated abstract for this exact
  // source version. Original and translated titles alone are not enough.
  const bilingual = [], originals = [];
  for (const row of result.papers) {
    if (!row.paper.abstract?.trim()) continue;
    if (row.texts?.[3]) bilingual.push(row);
    else originals.push(row);
  }
  const abstracts = bilingual.length + originals.length;
  const canGroupReading = abstracts > 0 && (abstracts < result.papers.length ||
    (bilingual.length > 0 && originals.length > 0));
  return {
    title: title.size, readable: readable.size, abstracts, bilingual: bilingual.length, canGroupReading,
    ordered(mode) {
      if (mode === 'local') {
        if (!canGroupReading) return result;
        const citations = result.papers.filter(row => !row.paper.abstract?.trim());
        return { ...result, papers: [...bilingual, ...originals, ...citations] };
      }
      const choice = mode === 'readable' ? readable : mode === 'title' ? title : null;
      if (!choice?.size || choice.size === result.papers.length) return result;
      return {
        ...result,
        papers: [...choice, ...result.papers.filter(row => !choice.has(row))],
        matchedTerms(row) {
          const hits = [];
          if (choice.has(row) && titleMatch(row, hits)) return markSearchTerms(hits);
          return result.matchedTerms(row);
        },
      };
    },
  };
}

export function catalogWithdrawal(filters = {}) {
  if (Object.keys(catalogDefaults).some(k => k !== 'query' && filters[k])) return null;
  const text = String(filters.query || '').trim();
  const id = catalogIdentifier(text);
  const notice = id && publicationNotice({ [id.kind]: id.value });
  return notice?.withdrawn ? notice : null;
}

// Only a catalog snapshot owns these lazy maps. Replacing the snapshot
// drops them. Author loading never changes identifiers. Narrow only an
// entire exact field, never one branch of a Boolean expression.
const identifierIndexes = new WeakMap();
function candidateRows(records, id) {
  const indexes = id && identifierIndexes.get(records);
  if (!indexes) {
    if (!id || records.length < 100000) return records;
    const matches = matchIdentifier(id);
    return records.filter(row => matches(row.paper));
  }
  const { kind, value } = id;
  let byId = indexes.get(kind);
  if (!byId) {
    byId = new Map();
    for (const row of records) {
      const key = kind === 'pmcid' ? paperPmcid(row.paper) : row.paper[kind];
      if (key) byId.set(key, byId.has(key) ? null : row);
    }
    indexes.set(kind, byId);
  }
  const hit = byId.get(value);
  // A conflicting PMCID can legitimately refer to several visible rows.
  if (hit === null) return records;
  return hit ? [hit] : [];
}

export function catalogSearch(records, options = {}) {
  const { query = '', within = '', section = '', titleOnly = false, abstracts = false } = options;
  const metadata = metadataFilters(options);
  const a = compileField(query), b = compileField(within);
  const papers = [], counts = {};
  if (a.error || b.error || metadata.error) return { papers, counts, error: a.error || b.error || metadata.error };
  const evidence = new Map();
  const inspect = Boolean(query || within);
  for (const row of candidateRows(records, a.identifier || b.identifier)) {
    const { paper } = row;
    if (abstracts && !paper.abstract?.trim()) continue;
    if (!metadata.test(paper)) continue;
    const texts = inspect && row.texts;
    const fields = inspect && titleOnly ? [texts[0], texts[2]] : texts;
    const hits = inspect && evidence.size < 24 ? [] : undefined;
    if (inspect && (!a.test(paper, fields, hits) || !b.test(paper, fields, hits))) continue;
    counts[row.section] = (counts[row.section] || 0) + 1;
    if (section && row.section !== section) continue;
    papers.push(row);
    if (hits?.length) evidence.set(paper, hits);
  }
  // Keep learning bounded to the first 24 matches. Locate highlights on
  // demand for the actual visible page, including matches beyond that cap.
  function matchedTerms(row) {
    const { paper, texts } = row;
    if (evidence.has(paper)) return markSearchTerms(evidence.get(paper));
    const fields = titleOnly ? [texts[0], texts[2]] : texts;
    const hits = [];
    return a.test(paper, fields, hits) && b.test(paper, fields, hits) ? markSearchTerms(hits) : [];
  }
  return { papers, counts, evidence, matchedTerms };
}
