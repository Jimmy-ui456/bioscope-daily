import { noticeMarkup, onlinePublicationNotice } from './publication-notices.js?v=0.2.203';
import { API_URL, canonicalPmcid, cleanDoi, isRetracted, paperPmcid, plainText, publicationNotice } from './core.js?v=0.2.203';
import { medBylineNames, onlineCitation } from './online-search.js?v=0.2.203';
import { journalIssn } from './journal-key.js?v=0.2.203';
import { catalogCitation } from './library-catalog.js?v=0.2.203';

const ids = { MED: /^[1-9]\d{0,11}$/, PMC: /^PMC[1-9]\d{0,15}$/, PPR: /^PPR[1-9]\d{0,15}$/,
  AGR: /^[A-Z0-9]{1,32}$/, ETH: /^[1-9]\d{0,15}$/ };
const validId = (source, id) => Object.hasOwn(ids, source) && typeof id === 'string' && ids[source].test(id);
const validDoi = doi => typeof doi === 'string' && doi.length <= 350 && /^10\.\d{4,9}\/[a-z0-9+._;()/\-:]+$/i.test(doi);
const keyForTitle = text => String(text || '').normalize('NFC').replace(/\s+/gu, ' ').trim()
  .replace(/ ?[‐‑‒–—-] ?/gu, '-').replace(/ +([.,:;!?])/gu, '$1').replace(/\.$/u, '').toLowerCase();

// Only public identifiers from the selected archived citation belong in
// an external request. No typed query, title, filters or reader state.
export function abstractQuery(item) {
  if (!item || isRetracted(item)) return null;
  const doi = cleanDoi(item.doi);
  if (item.doi && !validDoi(doi)) return null;
  if (item.source) {
    if (!validId(item.source, item.sourceId)) return null;
    if (item.source === 'MED' && item.pmid && item.sourceId !== item.pmid) return null;
    if (item.source === 'PMC' && item.pmcid && item.sourceId !== item.pmcid) return null;
    return 'SRC:' + item.source + ' AND EXT_ID:' + item.sourceId;
  }
  if (item.pmid) return validId('MED', item.pmid) ? 'SRC:MED AND EXT_ID:' + item.pmid : null;
  return validDoi(doi) ? 'DOI:"' + doi + '"' : null;
}

// Only offer the original provider's public record on the saved shelf.
// A DOI found on a different service is not a reason to contact Europe PMC.
export function canReopenAbstract(item) {
  if (!['MED', 'PMC'].includes(item?.source) || (item.provider && item.provider !== 'europepmc') ||
      item.abstract || item.version || item.isPreprint || item.publicationType === 'preprint' || !abstractQuery(item)) return false;
  const citation = onlineCitation(item);
  return Boolean(citation && citation.id === item.id && citation.url === item.url);
}

function matchesId(item, row) {
  if (!validId(row?.source, row?.id)) return false;
  if (row.source === 'MED' && row.pmid && row.pmid !== row.id) return false;
  if (row.source === 'PMC' && ((row.pmcid && row.pmcid !== row.id) || (item.pmcid && item.pmcid !== row.id))) return false;
  if (item.source && (item.source !== row.source || item.sourceId !== row.id)) return false;
  if (item.pmid && (row.source !== 'MED' || row.pmid !== item.pmid || row.id !== item.pmid)) return false;
  if (item.pmcid && row.pmcid && row.pmcid !== item.pmcid) return false;
  if (item.doi && cleanDoi(row.doi) !== cleanDoi(item.doi)) return false;
  return true;
}

function flagged(row) {
  const types = row.pubTypeList?.pubType ?? [];
  return isRetracted(row) || [row.retracted, row.isRetracted, row.isRetraction].some(v => v === true || v === 'Y') ||
    !Array.isArray(types) || types.some(type => isRetracted({ type }) || /(?:withdrawn|expression of concern|published erratum|corrigendum|correction|retraction)/i.test(type)) ||
    /^(?:retracted|retraction|withdrawn|correction|corrigendum|erratum|expression of concern)\b/i.test(plainText(row.title));
}

function confirmedByline(item, row) {
  if (item.source !== 'MED' || row.id !== row.pmid || (item.pmcid && row.pmcid !== item.pmcid)) return '';
  const names = medBylineNames(row.authorString, true);
  const people = row.authorList?.author;
  if (!names.length || !Array.isArray(people) || names.length !== people.length) return '';
  return names.every((name, i) => name === people[i]?.fullName &&
    typeof people[i].lastName === 'string' && typeof people[i].initials === 'string' &&
    name === people[i].lastName + ' ' + people[i].initials) ? row.authorString : '';
}

// Extra name fields only live as long as this verified online response.
// They never become part of the preview, a bookmark or an exported citation.
const comparisonBylines = new WeakMap();
function rememberNames(result, people) {
  const names = [];
  for (const { firstName, lastName, initials } of people) {
    if (typeof firstName !== 'string' || firstName.length > 100 || lastName.length > 100 ||
        !/^\p{L}[\p{L}\p{M}'’. -]*$/u.test(firstName) || !/\p{L}{2}/u.test(firstName) ||
        !/\p{L}{2}/u.test(lastName) || /^[\p{Lu}. -]{1,5}$/u.test(firstName) ||
        firstName.split(/[ .-]+/u).filter(Boolean).map(part => part[0].toUpperCase()).join('') !== initials) return;
    names.push(lastName.normalize('NFC') + ', ' + firstName.normalize('NFC'));
  }
  if (new Set(names).size === names.length) comparisonBylines.set(result, Object.freeze(names));
}

export function verifyCatalogAbstract(item, data) {
  const rows = data?.resultList?.result;
  if (!abstractQuery(item) || data?.errCode || !Array.isArray(rows) || rows.length > 3 ||
      String(data.hitCount) !== String(rows.length)) return { status: 'unverified' };
  if (!rows.length) return { status: 'missing' };
  const matching = rows.filter(row => matchesId(item, row));
  if (matching.length !== 1) return { status: matching.some(flagged) ? 'warning' : 'unverified' };
  const row = matching[0], blocked = flagged(row);
  if (typeof row.title !== 'string' || !item.title?.trim() || keyForTitle(plainText(row.title)) !== keyForTitle(item.title)) {
    return { status: blocked ? 'warning' : 'unverified' };
  }
  const notice = onlinePublicationNotice(row);
  if (notice?.invalid) return { status: blocked ? 'warning' : 'unverified' };
  const details = notice ? { notice } : {};
  if (blocked || notice?.hold) return { status: 'warning', ...details };
  if (row.abstractText == null || row.abstractText === '') return { status: 'missing', ...details };
  if (typeof row.abstractText !== 'string' || row.abstractText.length > 100000 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(row.abstractText)) return { status: 'unverified' };
  const abstract = plainText(row.abstractText);
  if (!abstract) return { status: 'missing', ...details };
  const authors = typeof row.authorString === 'string' ? plainText(row.authorString) : '';
  const doi = cleanDoi(row.doi);
  const result = { status: 'ready', ...details, abstract, authors: authors.length > 800 ? authors.slice(0, 800) + '…' : authors,
    byline: confirmedByline(item, row),
    doi: validDoi(doi) ? doi : null, pmcid: canonicalPmcid(row.pmcid), pmid: validId('MED', row.pmid) ? row.pmid : null,
    isPreprint: row.source === 'PPR' || Boolean(row.pubTypeList?.pubType?.some(type => /^preprint$/i.test(type))),
    source: row.source, id: row.id, url: 'https://europepmc.org/article/' + row.source + '/' + row.id };
  if (result.byline && !notice && !result.isPreprint) rememberNames(result, row.authorList.author);
  return result;
}

const maxBytes = 2_000_000;
async function boundedJson(response) {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) throw new Error('response');
  const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0, text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error('response size');
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { await reader.cancel().catch(() => {}); }
}

export async function requestCatalogAbstract(item, { signal, fetchImpl = fetch } = {}) {
  const query = abstractQuery(item);
  if (!query) return { status: 'unverified' };
  const url = API_URL + '?' + new URLSearchParams({ query, format: 'json', resultType: 'core', pageSize: '3' });
  try {
    const response = await fetchImpl(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', cache: 'no-store' });
    if (response.status === 429) return { status: 'limited' };
    return verifyCatalogAbstract(item, await boundedJson(response));
  } catch {
    return { status: 'failed' };
  }
}

const messages = {
  missing: '来源未提供可核对的摘要，请查看原文。',
  unverified: '编号、题名或来源记录无法唯一核对，未展示摘要。',
  warning: '来源含撤稿、更正或其他警示，请先核对原文与公告。',
  limited: '来源暂时限流，请稍后重试。',
  failed: '未能读取在线摘要，可重试或打开原文。',
  loading: '正在向 Europe PMC 请求这篇文献…',
};
const identity = item => JSON.stringify([item.id, item.doi, item.pmid, item.pmcid, item.source, item.sourceId,
  item.title, item.publishedAt, item.isPreprint, item.publicationType, item.version, item.provider]);

// The cache never leaves this tab and stays separate from the local search
// index, backups, user profiles, the online shelf and translation inputs.
export function createAbstractReader({ esc, repaint, notify, compare, fetchImpl, timeout = 16000 }) {
  const open = new Set(), pending = new Map(), results = new Map();
  let serial = 0;
  function preview(item, result) {
    // The comparison dialog has no notice panel. Keep any record with an
    // update, correction or other warning in its original context.
    if (result.status !== 'ready' || result.notice || publicationNotice(item)) return;
    const paper = { id: 'epmc-preview:' + ++serial, catalogPreview: true, title: item.title,
      source: result.source, sourceId: result.id, doi: result.doi,
      pmid: result.source === 'MED' ? result.id : result.pmid, pmcid: result.source === 'PMC' ? result.id : result.pmcid,
      publishedAt: item.publishedAt, version: item.version,
      isPreprint: result.isPreprint || item.isPreprint === true || item.publicationType === 'preprint',
      url: result.url, abstract: result.abstract };
    if (!publicationNotice(paper)) return Object.freeze(paper);
  }
  function comparable() {
    return Array.from(results.values(), result => result.preview).filter(Boolean);
  }
  function citationFor(paper) {
    if (!paper?.catalogPreview) return;
    for (const result of results.values()) if (result.preview === paper) return result.citation;
  }
  function comparisonRow(paper) {
    if (!paper?.catalogPreview) return null;
    const result = [...results.values()].find(r => r.preview === paper);
    const item = result?.citation;
    if (!item || item.url !== result.url || item.source !== result.source || item.sourceId !== result.id ||
        keyForTitle(item.title) !== keyForTitle(paper.title) || (item.doi && cleanDoi(item.doi) !== result.doi)) return null;
    // The preview may have been opened from a saved record. Only use
    // the complete, structured byline checked in this tab.
    const authors = !paper.version && usableByline(item, result) ? result.byline : '';
    if (authors && item.authors && item.authors !== authors) return null;
    return { section: 'preview', fromPreviewByline: Boolean(authors), paper: {
      ...item, provider: 'europepmc', authors, doi: result.doi, pmid: paper.pmid, pmcid: paper.pmcid,
      version: paper.version, isPreprint: paper.isPreprint,
    } };
  }
  function usableByline(item, result) {
    return result?.preview && result.byline && !result.preview.isPreprint && !item.version &&
      !item.authorString && (!item.provider || item.provider === 'europepmc');
  }
  function comparisonNames(paper) {
    if (!comparisonRow(paper)?.fromPreviewByline) return [];
    for (const result of results.values()) {
      if (result.preview === paper) return comparisonBylines.get(result) || [];
    }
    return [];
  }
  // Reloaded bookmarks use the public MED source number. History also
  // carries the explicit PMID and sometimes PMCID. Accept only these two
  // exact shapes, tied to the same verified response in this tab.
  function compatible(item, result) {
    const citation = result?.citation;
    return citation && result.source === 'MED' && result.pmid === result.id &&
      result.doi === citation.doi && !result.preview.isPreprint && canReopenAbstract(item) &&
      !publicationNotice(item) && !item.authorString && (!item.authors || item.authors === result.byline) &&
      item.journal === citation.journal && item.year === citation.year &&
      // The shelf retains joined serials, but omits a single catalog ISSN.
      (item.issn === citation.issn || (!citation.issn && item.pmid && item.issn && journalIssn(item.issn) === item.issn));
  }
  function cached(item, key, offer = false) {
    const direct = results.get(key);
    if (direct || !results.size || item.source !== 'MED') return direct;
    const matches = [...results.values()].filter(r => r.medSourceId === item.sourceId);
    if (matches.length !== 1) return;
    const result = matches[0];
    // Rendering a button must not contribute authors to an export.
    if (result.otherViewKey === key && (offer || result.openedBoth) && compatible(item, result)) return result;
  }
  function forBookmark(item) {
    const result = item && cached(item, identity(item));
    // Longer initials need the source's structured names, which are never stored.
    if (!usableByline(item, result) || item.authors || !medBylineNames(result.byline).length) return item;
    return { ...item, authors: result.byline };
  }
  // A saved citation may omit identifiers present in the archive. Check
  // those against the already verified source before borrowing its byline.
  function exportByline(item, paper) {
    const key = identity(item);
    let result = cached(item, key);
    if (!result) {
      // The reader may have opened the preview before saving its public citation.
      const same = [...results.values()].filter(r => r.citationKey === key);
      if (same.length === 1 && same[0].byline && !medBylineNames(same[0].byline).length) result = same[0];
    }
    if (!usableByline(item, result) || (item.authors && item.authors !== result.byline) || publicationNotice(paper)) return '';
    if (result.pmid !== paper.pmid || (result.doi && result.doi !== cleanDoi(paper.doi)) ||
        (result.pmcid && result.pmcid !== paperPmcid(paper))) return '';
    return result.byline;
  }
  // A history row must have its own exact preview in this tab.
  // Recheck both the original archive fields and the verified MED response.
  function historyByline(paper) {
    if (!results.size || paper?.provider !== 'europepmc' || paper.source !== 'MED' ||
        !paper.pmid || paper.sourceId !== paper.pmid || paper.authors || paper.authorString ||
        paper.version || paper.isPreprint || paper.publicationType === 'preprint' || isRetracted(paper)) return '';
    const item = catalogCitation(paper);
    const preview = item && cached(item, identity(item))?.preview;
    if (!preview || !comparisonRow(preview)?.fromPreviewByline) return '';
    return exportByline(item, paper);
  }
  function markup(item) {
    if (!abstractQuery(item)) return '';
    const key = identity(item), active = open.has(key), result = cached(item, key, true);
    const status = pending.has(key) ? 'loading' : result?.status;
    const button = (action, text) => '<button type="button" class="button small" data-action="catalog-abstract" data-operation="' +
      action + '" data-citation="' + esc(item.id) + '" aria-expanded="' + active + '">' + text + '</button>';
    if (!active || !status) return button('open', result?.status === 'ready' ? '展开在线摘要' : '在线摘要');
    const close = button('close', status === 'loading' ? '取消读取' : '收起在线摘要');
    const known = publicationNotice(item)?.items || [];
    const additions = result?.notice?.items.filter(n => !known.some(k => k.type === n.type && k.url === n.url));
    const extra = additions?.length ? noticeMarkup({ ...result.notice, items: additions }, esc) : '';
    if (status !== 'ready') return close + extra + '<span class="preview-note" role="status">' + messages[status] + '</span>' +
      (['failed', 'limited'].includes(status) ? button('retry', '重试') : '');
    const pick = result.preview && compare ? compare(result.preview) : '';
    return close + extra + pick + '<div class="catalog-abstract-body"><p class="preview-note" role="status">原文摘要 · <a href="' +
      esc(result.url) + '" target="_blank" rel="noopener noreferrer">Europe PMC · ' + esc(result.source + ' ' + result.id) +
      ' ↗</a></p>' + (result.authors ? '<p class="paper-meta">' + esc(result.authors) + '</p>' : '') +
      '<p class="original-abstract" dir="auto">' + esc(result.abstract) + '</p></div>';
  }
  function stop(item) {
    const key = identity(item);
    open.delete(key);
    pending.get(key)?.abort();
    pending.delete(key);
  }
  async function activate(item, action) {
    if (!abstractQuery(item)) return;
    const key = identity(item);
    if (action === 'close') {
      stop(item);
      repaint(item, true);
      return;
    }
    if (pending.has(key)) return;
    const match = action === 'open' && cached(item, key, true);
    if (match) {
      if (match.otherViewKey === key) match.openedBoth = true;
      open.add(key);
      repaint(item, true);
      return;
    }
    if (pending.size >= 3) { notify('已有 3 篇在读取，请稍后再试。'); return; }
    open.add(key);
    const controller = new AbortController();
    pending.set(key, controller);
    repaint(item, true);
    const timer = setTimeout(() => controller.abort(), timeout);
    const result = await requestCatalogAbstract(item, { signal: controller.signal, fetchImpl });
    clearTimeout(timer);
    if (controller !== pending.get(key)) return;
    pending.delete(key);
    results.delete(key);
    result.preview = preview(item, result);
    results.set(key, result);
    // Save the source citation only. Never persist the fetched text or the temporary selection ID.
    if (result.preview) result.citation = onlineCitation(forBookmark(item));
    if (result.citation) result.citationKey = identity(result.citation);
    if (item.source === 'MED') result.medSourceId = item.sourceId;
    if (compatible(item, result)) {
      const full = identity({ ...result.citation, pmid: result.pmid, pmcid: result.pmcid });
      if (key === full) result.otherViewKey = result.citationKey;
      else if (key === result.citationKey) result.otherViewKey = full;
    }
    while (results.size > 40) {
      const stale = [...results].find(([k, r]) => !open.has(k) && !(r.openedBoth && open.has(r.otherViewKey)));
      if (!stale) break;
      results.delete(stale[0]);
    }
    repaint(item);
  }
  function reset() {
    for (const controller of pending.values()) controller.abort();
    pending.clear();
    open.clear();
  }
  return { markup, activate, stop, reset, comparable, citationFor, forBookmark, exportByline, historyByline, comparisonRow, comparisonNames };
}
