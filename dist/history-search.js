import { PAGE, WORD_BITS, ID_BITS, DenseIds, fingerprint, words, identifierKey, lookup, citationAt, evidenceText } from './history-codec.js?v=0.2.202';
import { readVolume } from './catalog-volumes.js?v=0.2.202';
import { coliAlias, coliName, pairedNames, searchIdentifier } from './reader.js?v=0.2.202';
import { productName, bilingualGroups, compoundText, markSearchTerms } from './search-terms.js?v=0.2.202';
import { catalogCitation, catalogIndex, readablePapers } from './library-catalog.js?v=0.2.202';
import { canonicalPmcid, cleanDoi, isRetracted, paperPmcid, validPublicationDate, publicationNotice } from './core.js?v=0.2.202';

const aliases = new Map(bilingualGroups().flatMap(group => group.map(term => [term.toLowerCase(), group])));
const aliasGroup = text => aliases.get(text.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' '));

function intersect(a, b) {
  if (a instanceof DenseIds && b instanceof DenseIds) {
    const out = new DenseIds(a.bits.length * 32);
    for (let i = 0; i < a.bits.length; i++) {
      let word = out.bits[i] = a.bits[i] & b.bits[i];
      while (word) { out.length++; word &= word - 1; }
    }
    return out;
  }
  if (a instanceof DenseIds) return b.filter(id => a.has(id));
  if (b instanceof DenseIds) return a.filter(id => b.has(id));
  const out = new Uint32Array(Math.min(a.length, b.length));
  let i = 0, j = 0, n = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out[n++] = a[i++]; j++; }
    else if (a[i] < b[j]) i++;
    else j++;
  }
  return out.slice(0, n);
}
function phrase(title, tokens, terms) {
  const normalized = ' ' + words(title).join(' ') + ' ';
  return tokens.some((t, i) => normalized.includes(' ' + t.join(' ') + ' ') &&
    (!['亮氨酸', '丙氨酸', '丝氨酸'].includes(terms[i]) || compoundText(title, terms[i])));
}

function clause(raw, titleOnly) {
  const id = searchIdentifier(raw) || (/^[1-9]\d{4,11}$/.test(raw) && { kind: 'pmid', value: raw });
  if (id) return { id, terms: [], check: p => p[id.kind] === id.value };
  const product = productName(raw);
  const coli = coliAlias.test(raw);
  const quoted = /^"(.+)"$/u.exec(raw);
  const group = aliasGroup(raw);
  const terms = quoted ? [quoted[1]] : coli ? ['Escherichia coli', 'E. coli', 'Ecoli', '大肠杆菌', '大肠埃希菌', '大肠埃希氏菌']
    : product?.terms || group || [raw];
  const tokens = terms.map(words).filter(a => a.length);
  if (!tokens.length) throw Error('请输入题名词或文献编号。');
  if (product || coli) {
    const pattern = product?.match || coliName;
    // The same predicate is applied to the original title, including
    // punctuation, after the inverted index has selected candidates.
    return { terms, all: [coli ? '@coli' : product.specific ? '@d-panthenol' : '@panthenol'],
      check: p => pattern.test(evidenceText(p.title)) || (!titleOnly && p.evidence?.some(t => pattern.test(evidenceText(t)))) };
  }
  if (group) return { terms, all: ['@alias:' + group[0]], check: p => phrase(p.title, tokens, terms) };
  if (quoted) return { terms, all: tokens[0], check: p => phrase(p.title, tokens, terms) };
  return { terms, all: tokens[0], check: p => {
    const present = new Set(words(p.title));
    return tokens[0].every(t => present.has(t));
  } };
}

// A second, explicit search can use the existing two bilingual fields.
// Keep the original query intact, including phrases and single multiword names.
export function bilingualPair(query) {
  if (!query || query.length > 512 || !/\p{Script=Han}/u.test(query)) return null;
  const raw = query.trim();
  if (aliasGroup(raw)) return null;
  let pair = null;
  for (const match of raw.matchAll(/\s+/gu)) {
    const left = raw.slice(0, match.index), right = raw.slice(match.index + match[0].length);
    if (!/\p{Script=Han}/u.test(left) || !/\p{Script=Han}/u.test(right)) continue;
    const a = aliasGroup(left), b = aliasGroup(right);
    if (!a || !b) continue;
    if (pair || a === b) return null;
    pair = [left, right];
  }
  return pair;
}

export function suggestHistory(input, { filtered = false, hasMatches = false } = {}) {
  const raw = input.trim();
  if (filtered || !raw || raw.length > 512) return false;
  if (pairedNames(raw).length === 2) return true;
  return !hasMatches && Boolean(productName(raw) || aliasGroup(raw) || searchIdentifier(raw) || /^[1-9]\d{4,11}$/u.test(raw));
}

// The overview offers another scope only after the current one has no
// results. Enter and the original reader search keep their own semantics.
export function emptyReaderLookup(input, { filtered, hasMatches, error } = {}) {
  if (filtered || hasMatches || error) return null;
  const query = input.trim();
  if (suggestHistory(query)) return { query };
  const pair = bilingualPair(query);
  return pair ? { query: pair[0], within: pair[1] } : null;
}

// Prefer distinctive words when choosing which postings to read first.
function titleKeys(tokens) {
  const keys = [...new Set(tokens)];
  if (keys.length >= 6) keys.sort((a, b) => b.length - a.length);
  return keys;
}

// Only the explicit list button uses this grammar. Normal searches keep
// their intersection semantics. Punctuation may be part of a valid DOI.
export function identifierList({ query = '', within, titleOnly, journal, fromYear, toYear }) {
  if (query.length > 512 || within?.trim() || titleOnly || journal?.trim() || fromYear || toYear) return [];
  const parts = query.trim().replace(/(^|\s)(pmid|pmcid|doi):\s+/giu, '$1$2:').split(/\s+/u);
  if (parts.length < 2 || parts.length > 3) return [];
  for (const part of parts) {
    if (/^[1-9]\d{4,11}$/.test(part)) continue;
    const id = searchIdentifier(part);
    if (!id || (id.kind === 'pmid' && !/^[1-9]\d{0,11}$/.test(id.value)) ||
        (id.kind === 'pmcid' && !/^PMC[1-9]\d{0,11}$/.test(id.value)) ||
        (id.kind === 'doi' && /10\.\d{4,9}\/.*10\.\d{4,9}\//u.test(id.value))) return [];
  }
  return parts;
}

function rowIdentifiers({ paper }) {
  return [cleanDoi(paper.doi), paper.pmid || (paper.source === 'MED' && paper.sourceId) || null, paperPmcid(paper)];
}

// A shared identifier with conflicting metadata warrants a single lookup,
// not a second independent-looking result or an automatic record merge.
export function listMatch(rows, row) {
  const keys = rowIdentifiers(row);
  const previous = rows.findIndex(r => rowIdentifiers(r).some((k, i) => k && k === keys[i]));
  if (previous < 0) return null;
  const found = rows[previous];
  return { previous, same: row.paper.title === found.paper.title && rowIdentifiers(found).every((k, i) => k === keys[i]) };
}

export function retryTitle(input) {
  const raw = input.query?.trim();
  if (!raw || raw.length > 510 || raw.startsWith('"') || words(raw).length < 6 ||
      /:\/\/|(?:^|\s)(?:AND|OR|NOT)(?=\s|$)/u.test(raw) ||
      /(?:^|[\s(])(?:ti|tiab|title|abstract|author|auth|journal|year|doi|pmid|pmcid|src|ext_id|issn|cas)\s*:/iu.test(raw)) return '';
  try { historyQuery(input); return ''; } catch { /* Only offer this on a parse error. */ }
  const query = '"' + raw + '"';
  try { historyQuery({ ...input, query }); return query; } catch { return ''; }
}

export function historyQuery({ query = '', within = '', fromYear = '', toYear = '', journal = '', titleOnly = false }) {
  const fields = [query, within].map(q => q.trim()).filter(Boolean);
  if (!fields.length) throw Error('请输入题名词、DOI、PMID 或 PMCID。');
  const parts = fields.flatMap(q => searchIdentifier(q) || /^".+"$/u.test(q) ? [q] :
    q.replace(/(?<=[\p{L}\p{N}])[+＋](?=[\p{L}\p{N}])/gu, ' AND ').split(/\s+(?:[+＋]|AND)\s+/iu).flatMap(pairedNames));
  if (parts.some(q => !searchIdentifier(q) && !/^".+"$/u.test(q) && !productName(q) && /(?:^|\s)(?:OR|NOT)(?:\s|$)|\w+:/iu.test(q))) {
    throw Error('复杂逻辑和字段检索请切换到高级检索。');
  }
  const clauses = parts.map(part => clause(part, titleOnly));
  const count = clauses.reduce((n, c) => n + (c.all || [c.id]).length, 0);
  if (count > 24) {
    // A quoted title is one phrase. Cap only its lookup keys, keeping the
    // complete token sequence in clause.check and every additional filter.
    const first = clauses[0];
    const slots = 24 - count + (first.all?.length || 0);
    if (!/^".+"$/u.test(fields[0]) || fields[0].length > 512 || slots < 6) throw Error('请缩短检索词。');
    first.all = titleKeys(first.all).slice(0, slots);
    if (first.all.length < 6) throw Error('请缩短检索词。');
  }
  const year = v => /^(?:19|20)\d{2}$/u.test(v);
  if ((fromYear && !year(fromYear)) || (toYear && !year(toYear)) || (fromYear && toYear && +fromYear > +toYear)) {
    throw Error('请检查起止年份。');
  }
  const venue = words(journal).join(' ');
  return { clauses, highlights: markSearchTerms(clauses.flatMap(c => c.terms)),
    min: +(fromYear || 1900) * 10000, max: +(toYear || 2099) * 10000 + 1231,
    match: p => clauses.every(c => c.check(p)) && (!venue || words(p.journal).join(' ').includes(venue)) };
}

// Keep title results in their own scope. An identifier takes the exact route
// below, and neither the daily abstracts nor index-only clues are titles.
export function recentTitles(plan, current, earlier) {
  const papers = earlier || current;
  if (!papers.length || plan.clauses.some(c => c.id)) return [];
  const matches = new Set(papers.filter(p => {
    if (!validPublicationDate(p.publishedAt) || typeof p.title !== 'string') return false;
    const day = Number(p.publishedAt.replaceAll('-', ''));
    return day >= plan.min && day <= plan.max &&
      plan.match({ title: p.title, journal: typeof p.journal === 'string' ? p.journal : '' });
  }));
  // Keep exactly the catalog's visible records. A hidden variant sharing an
  // identifier must not make a different title match or bypass a withdrawal.
  if (!matches.size) return [];
  const section = earlier ? 'earlier' : 'current';
  return catalogIndex({ current, earlier }).records.filter(row => row.section === section && matches.has(row.paper));
}

// The daily feed can be newer than the archive. Check uniqueness before the
// regular catalog collapses duplicate work keys, and keep its original card.
export function recentIdentifier(plan, papers, section = 'current') {
  if (plan.clauses.length !== 1 || !plan.clauses[0].id) return;
  const { kind, value } = plan.clauses[0].id;
  const matches = papers.filter(p => {
    if (kind === 'doi') return cleanDoi(p.doi) === value;
    if (kind === 'pmcid') return paperPmcid(p) === value;
    return (p.pmid || (p.source === 'MED' && p.sourceId)) === value;
  });
  // The reader already verifies an empty PMC shell against its MED article.
  // A shared identifier alone is not enough to choose between versions.
  const unique = kind === 'pmcid' && matches.length === 2 ? readablePapers(matches) : matches;
  if (unique.length !== 1) return;
  const [paper] = unique;
  if (paper.source === 'MED' && paper.sourceId && paper.pmid && paper.sourceId !== paper.pmid) return;
  if (paper.source === 'PMC' && paper.sourceId && canonicalPmcid(paper.sourceId) !== paperPmcid(paper)) return;
  if (isRetracted(paper)) return { withdrawn: true };
  if (!validPublicationDate(paper.publishedAt)) return;
  const day = Number(paper.publishedAt.replaceAll('-', ''));
  if (day < plan.min || day > plan.max || !plan.match({ ...paper, [kind]: value })) return;
  const row = catalogIndex({ [section]: papers }).records.find(r => r.paper === paper);
  if (row) return { row };
}

function checkedRow(plan, paper, included = true) {
  if (!/^\d{4}$/.test(paper.publishedAt) && !validPublicationDate(paper.publishedAt)) throw Error('历史日期校验失败。');
  if (!included || !plan.match(paper) || publicationNotice(paper)?.withdrawn) return null;
  const item = catalogCitation(paper);
  if (!item || item.title !== paper.title || (item.pmid || null) !== paper.pmid ||
    (paper.doi && item.doi !== paper.doi)) throw Error('题录标识校验失败。');
  const evidence = paper.evidence.filter(term => plan.clauses.some(c => !c.id &&
    !c.check({ ...paper, evidence: [] }) && c.check({ ...paper, title: '', evidence: [term] })));
  return { paper, section: 'archive', texts: [paper.title.toLowerCase(), '', '', '', '', ...evidence], evidence };
}

// Only keys introduced by the curated clause parser can select a prefix.
// Ordinary title tokens contain no @. Dates and venues need a full search.
export function openingKey(plan, { journal, fromYear, toYear }) {
  if (journal || fromYear || toYear) return '';
  const keys = plan.clauses.map(c => c.all?.length === 1 ? c.all[0] : '');
  if (keys.length === 1 && keys[0].startsWith('@')) return keys[0];
  const pair = keys.sort().join('+');
  return pair === '@coli+@panthenol' || pair === '@coli+@d-panthenol' ? pair : '';
}

// A compact file holds every posting for several small, public groups.
// Keep existing first pages and identifier lookups on their original routes.
export function compactEntry(edition, plan, filters) {
  if (!Array.isArray(edition.compact) || plan.clauses.some(c => c.id) || openingKey(plan, filters)) return;
  let selected;
  for (const { all } of plan.clauses) {
    if (all.length !== 1 || !all[0].startsWith('@')) continue;
    const key = all[0];
    const entry = edition.compact.find(e => e?.groups && Object.hasOwn(e.groups, key));
    const count = entry?.groups[key];
    if (Number.isInteger(count) && count > 0 && count <= 900 && (!selected || count < selected.count)) {
      selected = { entry, key, count };
    }
  }
  return selected;
}

export async function compactCursor(edition, { entry, key, count }, plan, options) {
  const data = await readVolume(entry, { ...options, history: true });
  const ids = data.groups?.[key];
  if (data.format !== 2 || data.base !== edition.manifest.hash || data.size !== edition.size ||
      !Array.isArray(ids) || ids.length !== count ||
      !ids.every((id, i) => Number.isInteger(id) && id >= 0 && id < data.size && (!i || id > ids[i - 1]))) {
    throw Error('历史索引校验失败。');
  }
  const rows = [];
  for (const id of ids) {
    const paper = data.papers[id];
    const day = Number(paper.publishedAt.replaceAll('-', '').padEnd(8, '0'));
    const row = checkedRow(plan, paper, day >= plan.min && day <= plan.max);
    if (row) rows.push(row);
  }
  let offset = 0;
  async function next(limit) {
    options.signal?.throwIfAborted();
    const results = rows.slice(offset, offset + limit);
    offset += results.length;
    return { results, more: offset < rows.length };
  }
  return { next, highlights: plan.highlights };
}

export async function readOpening(edition, options) {
  const data = await readVolume(edition.opening, { ...options, history: true });
  if (data.format !== 1 || data.base !== edition.manifest.hash || data.size !== edition.size) {
    throw Error('历史索引版本不兼容。');
  }
  return data;
}

// A page contains raw candidates. Apply every filter before displaying it,
// and hand off only at the boundary of a complete, already displayed batch.
export function openingCursor(data, key, plan, full) {
  const [count, ids] = data.groups[key];
  if (!Number.isInteger(count) || count < 0 || count > data.size || ids.length !== Math.min(count, 16) ||
    !ids.every((id, i) => Number.isInteger(id) && id >= 0 && id < data.size && (!i || id > ids[i - 1]))) {
    throw Error('历史索引校验失败。');
  }
  const rows = ids.map(id => checkedRow(plan, data.papers[id]));
  let offset = 0, cursor;
  async function next(limit, budget) {
    if (cursor) return cursor.next(limit, budget);
    let i = offset, pages = 0;
    const results = [];
    while (i < ids.length && results.length < limit) {
      if ((!i || Math.floor(ids[i] / PAGE) !== Math.floor(ids[i - 1] / PAGE)) && ++pages > budget) break;
      if (rows[i]) results.push(rows[i]);
      i++;
    }
    if (i === ids.length && i < count && results.length < limit) {
      cursor = await full({ key, count, ids: ids.slice(0, offset) });
      return cursor.next(limit, budget);
    }
    offset = i;
    return { results, more: i < count };
  }
  return { next, highlights: plan.highlights };
}

export async function openHistory(manifest, options = {}) {
  options = { ...options, history: true };
  const info = await readVolume(manifest, options);
  if (info.format !== 1 || !Number.isInteger(info.size) || info.size < 1 || info.size > 2 ** 24 ||
      info.pages.length !== Math.ceil(info.size / PAGE) || info.words.length !== 2 ** WORD_BITS ||
      info.identifiers.length !== 2 ** ID_BITS) throw Error('历史索引版本不兼容。');
  let venues;
  // Only explicit lookups in the same request share this map. Its keys are
  // verified manifest entries, never search terms or unverified responses.
  function block(entry, settings, group) {
    if (!group) return readVolume(entry, settings);
    if (!group.has(entry)) group.set(entry, readVolume(entry, settings));
    return group.get(entry);
  }

  // Call only after exhausting the original identifier and reader routes.
  // Keep the link on the result, never on the saved or exported citation.
  async function resolvePmc(plan, signal, group) {
    const id = plan.clauses.length === 1 && plan.clauses[0].id;
    if (id?.kind !== 'pmcid' || !options.pmcGuide) return null;
    const invalid = () => Error('PMC 编号对照校验失败。');
    const load = entry => block(entry, { ...options, signal }, group);
    const guide = await load(options.pmcGuide);
    signal?.throwIfAborted();
    if (guide.format !== 1 || guide.base !== manifest.hash || !validPublicationDate(guide.date) ||
        guide.source !== 'https://ftp.ncbi.nlm.nih.gov/pub/pmc/PMC-ids.csv.gz' ||
        !/^[0-9a-f]{64}$/.test(guide.sha256) || !Array.isArray(guide.parts) || guide.parts.length !== 64 ||
        !Number.isSafeInteger(guide.count) || guide.count < 1 || guide.count > info.size ||
        guide.parts.reduce((n, p) => n + p.count, 0) !== guide.count) throw invalid();
    const part = guide.parts[identifierKey('pmcid', id.value) % guide.parts.length];
    const rows = await load(part);
    signal?.throwIfAborted();
    if (!Array.isArray(rows) || rows.length !== part.count) throw invalid();
    const found = rows.filter(row => 'PMC' + row[0] === id.value);
    if (!found.length) return null;
    const [pmc, position, pmid, doi] = found[0];
    if (found.length !== 1 || found[0].length !== 4 || !Number.isSafeInteger(pmc) ||
        !Number.isSafeInteger(position) || position < 0 || position >= info.size ||
        !Number.isSafeInteger(pmid) || pmid <= 0 || !doi) throw invalid();
    const [page, table] = await Promise.all([load(info.pages[Math.floor(position / PAGE)]), venues || load(info.venues)]);
    signal?.throwIfAborted();
    venues = table;
    const paper = citationAt(page, position, table);
    if (paper.provider !== 'europepmc' || paper.source !== 'MED' || paper.sourceId !== String(pmid) ||
        paper.pmid !== String(pmid) || paper.doi !== doi || paper.pmcid || !validPublicationDate(paper.publishedAt)) {
      throw invalid();
    }
    const linked = { ...paper, pmcid: id.value };
    if (isRetracted(paper) || publicationNotice(paper) || publicationNotice(linked)) throw invalid();
    const day = Number(paper.publishedAt.replaceAll('-', ''));
    const row = checkedRow(plan, linked, day >= plan.min && day <= plan.max);
    return row && { ...row, paper, mappedPmc: id.value, pmcDate: guide.date };
  }

  async function search(filters, signal, group, prefix) {
    const plan = historyQuery(filters);
    const opts = { ...options, signal, binary: true };
    async function find(key, id) {
      const bits = id ? ID_BITS : WORD_BITS;
      const entry = (id ? info.identifiers : info.words)[key & ((1 << bits) - 1)];
      return lookup(await block(entry, opts, group), key >>> bits, info.size, id);
    }
    let candidates;
    for (const c of plan.clauses) {
      let hits;
      if (c.id) hits = await find(identifierKey(c.id.kind, c.id.value), true);
      else {
        // On long titles, try more distinctive words before common ones.
        // Once only a couple of candidates remain, checking their titles
        // with plan.match costs less than fetching every other word index.
        const terms = titleKeys(c.all);
        const long = terms.length >= 6;
        for (const term of terms) {
          const result = await find(fingerprint(term), false);
          hits = hits ? intersect(hits, result) : result;
          if (!hits.length || (long && hits.length <= 2)) break;
        }
      }
      candidates = candidates ? intersect(candidates, hits) : hits;
      if (!candidates.length) break;
    }
    let loaded = -1, data, start = 0;
    while (start < info.pages.length && info.pages[start].oldest > plan.max) start++;
    const dense = candidates instanceof DenseIds ? candidates.positions(start * PAGE) : null;
    let offset = 0;
    const advance = () => dense ? dense.next().value : candidates[offset++];
    let pos = advance();
    while (pos < start * PAGE) pos = advance();
    function more() {
      return pos !== undefined && info.pages[Math.floor(pos / PAGE)].newest >= plan.min;
    }
    async function readBatch(page, wanted, budget) {
      // At most one hit per position. Only read pages needed even if
      // every candidate matches. Keep dense scans and data savers lazy.
      const pages = new Set([page]);
      // The first batch reserves one of four requests for the journal table.
      // Once loaded, its slot can serve a page without raising the peak.
      const width = group || dense || globalThis.navigator?.connection?.saveData ? 1 : venues ? 4 : 3;
      for (let n = 1; n < Math.min(width, wanted) && pages.size < budget; n++) {
        const id = candidates[offset + n - 1];
        if (id === undefined) break;
        const following = Math.floor(id / PAGE);
        if (info.pages[following].newest < plan.min) break;
        pages.add(following);
      }
      const entries = [...pages].map(i => info.pages[i]);
      const needTable = !venues;
      if (needTable) entries.push(info.venues);
      // Consume in publication order so a later error keeps the verified prefix.
      const blocks = await Promise.allSettled(entries.map(entry => block(entry, { ...options, signal }, group)));
      signal?.throwIfAborted();
      if (needTable) {
        const table = blocks.pop();
        if (table.status === 'rejected') throw table.reason;
        venues = table.value;
      }
      return new Map([...pages].map((key, i) => [key, blocks[i]]));
    }
    // For a handoff, verify the complete prefix of the *intersected* list.
    // Even rejected candidates were consumed by the original page reads.
    if (prefix) {
      if (prefix.key !== openingKey(plan, filters) || prefix.count !== candidates.length) {
        throw Error('历史题录续查核对失败。');
      }
      for (const id of prefix.ids) {
        if (id !== pos) throw Error('历史题录续查核对失败。');
        pos = advance();
      }
      // Recover just the shared boundary page if the next row still uses it.
      // It did not count against the next page budget in the ordinary cursor.
      const last = Math.floor(prefix.ids.at(-1) / PAGE);
      if (more() && Math.floor(pos / PAGE) === last) {
        const block = (await readBatch(last, 1, 1)).get(last);
        if (block.status === 'rejected') throw block.reason;
        data = block.value;
        loaded = last;
      }
    }
    async function next(limit = 10, maxPages = 12) {
      const results = [];
      let batch = new Map();
      let fetched = 0;
      try {
        while (more() && results.length < limit) {
          signal?.throwIfAborted();
          const page = Math.floor(pos / PAGE);
          if (page !== loaded) {
            if (!batch.size) {
              if (fetched >= maxPages) break;
              batch = await readBatch(page, limit - results.length, maxPages - fetched);
              fetched += batch.size;
            }
            const block = batch.get(page);
            batch.delete(page);
            if (block.status === 'rejected') throw block.reason;
            data = block.value;
            loaded = page;
          }
          const paper = citationAt(data, pos, venues);
          const date = data[4][pos % PAGE];
          if (date < plan.min) { pos = undefined; break; }
          const row = checkedRow(plan, paper, date <= plan.max);
          if (row) results.push(row);
          pos = advance();
        }
      } catch (error) {
        signal?.throwIfAborted();
        return { results, more: more(), error };
      }
      return { results, more: more() };
    }
    return { next, highlights: plan.highlights };
  }
  return { size: info.size, search, resolvePmc };
}
