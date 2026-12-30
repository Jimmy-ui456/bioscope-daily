import { cleanDoi, isRetracted, paperPmcid } from './core.js?v=0.2.207';
import { catalogIndex, savedCatalogScope, workKeys } from './library-catalog.js?v=0.2.207';
import { searchIdentifier } from './reader.js?v=0.2.207';
import { historyQuery, openHistory } from './history-search.js?v=0.2.207';
import { evidenceField, indexedNames } from './catalog-names.js?v=0.2.207';
import { catalogFile, exportCitation } from './catalog-export.js?v=0.2.207';
import { medBylineNames } from './online-search.js?v=0.2.207';
import { canReopenAbstract } from './catalog-abstract.js?v=0.2.207';

function identifier(item) {
  const pmid = item.pmid || (item.source === 'MED' ? item.sourceId : '');
  if (pmid) return /^[1-9]\d{0,11}$/.test(pmid) ? 'PMID:' + pmid : '';
  const doi = cleanDoi(item.doi);
  if (doi && searchIdentifier(doi)?.kind === 'doi') return doi;
  return item.source === 'PMC' && /^PMC[1-9]\d{0,15}$/.test(item.sourceId) ? item.sourceId : '';
}

const preprint = paper => Boolean(paper.isPreprint || paper.source === 'PPR' || paper.publicationType === 'preprint' ||
  ['biorxiv', 'medrxiv', 'arxiv'].includes(paper.provider));
const uniqueKeys = paper => workKeys(paper).filter(key => !key.startsWith('c:'));

function agrees(item, row) {
  const paper = row.paper;
  if (isRetracted(paper) || !item.title || (item.version && item.version !== paper.version)) return false;
  if (preprint(item) !== preprint(paper) || (item.source === 'PPR' && paper.source !== 'PPR')) return false;
  if (item.source === 'PMC' && item.sourceId !== paperPmcid(paper)) return false;
  if (item.doi && cleanDoi(item.doi) !== cleanDoi(paper.doi)) return false;
  const pmid = item.pmid || (item.source === 'MED' ? item.sourceId : null);
  if (pmid && pmid !== (paper.pmid || (paper.source === 'MED' && paper.sourceId))) return false;
  if (item.pmcid && item.pmcid !== paperPmcid(paper)) return false;
  return savedCatalogScope([row], { online: [item] }).rows.length === 1;
}

function needsMedByline({ section, paper }) {
  return section === 'archive' && !paper.authors && paper.provider === 'europepmc' && paper.source === 'MED' &&
    /^[1-9]\d{0,11}$/.test(paper.pmid) && paper.sourceId === paper.pmid && !preprint(paper) && !paper.version;
}

function uniqueMedItems(online, includePubmed = false) {
  const unique = new Map();
  for (const item of online) {
    const id = item.source === 'MED' ? item.sourceId : includePubmed && item.provider === 'pubmed' && item.pmid;
    if (id) unique.set(id, unique.has(id) ? null : item);
  }
  return unique;
}

// Use only the verified archive payload. A saved query, personal notes and
// the identifier search's empty match list are not evidence for a field.
export function shelfClues(rows, online) {
  const unique = uniqueMedItems(online, true), clues = new Map();
  for (const row of rows) {
    const paper = row.paper;
    if (row.section !== 'archive' || !Array.isArray(paper.evidence) || !paper.evidence.length ||
        !['europepmc', 'pubmed'].includes(paper.provider) || paper.source !== 'MED' || !/^[1-9]\d{0,11}$/.test(paper.pmid) ||
        paper.sourceId !== paper.pmid || paper.version || preprint(paper)) continue;
    const item = unique.get(paper.pmid);
    if (!item || (item.provider || 'europepmc') !== paper.provider || item.title !== paper.title || !agrees(item, row)) continue;
    const canonical = item.provider === 'pubmed'
      ? item.pmid === paper.pmid && item.url === 'https://pubmed.ncbi.nlm.nih.gov/' + paper.pmid + '/'
      : (!item.provider || item.provider === 'europepmc') && item.url === 'https://europepmc.org/article/MED/' + paper.pmid;
    if (!canonical) continue;
    // These two abstract terms are carried only in the verified volume metadata.
    const verified = indexedNames(paper) || ({ '31017569': ['d-panthenol'], '40265493': ['dexpanthenol'] })[paper.pmid];
    const fields = new Map();
    for (const term of new Set(paper.evidence)) {
      if (!verified?.includes(term)) continue;
      try {
        if (historyQuery({ query: term, titleOnly: true }).match(paper)) continue;
      } catch { continue; }
      const field = evidenceField(paper.pmid, term);
      if (!fields.has(field)) fields.set(field, []);
      fields.get(field).push(term);
    }
    if (fields.size) clues.set(row, [...fields].map(([field, terms]) => field + '含 ' + terms.join('、')).join(' · '));
  }
  return clues;
}

// A shortcut only locates a saved card. It cannot request an abstract,
// supply a name or resolve two records that disagree about the same PMID.
export function missingBylineTargets(rows, online) {
  const unique = uniqueMedItems(online);
  const matches = new Map();
  for (const row of rows) {
    if (!needsMedByline(row)) continue;
    const item = unique.get(row.paper.pmid);
    if (!item || item.title !== row.paper.title || !canReopenAbstract(item) || !agrees(item, row)) continue;
    matches.set(item.id, matches.has(item.id) ? null : { id: item.id, title: item.title });
  }
  return [...matches.values()].filter(Boolean);
}

function withSavedByline(row, online, exportByline) {
  const paper = row.paper;
  if (!needsMedByline(row)) return row;
  const matching = online.filter(item => item.source === 'MED' && item.sourceId === paper.pmid);
  const candidates = matching.map(item => item.authors || !exportByline ? item :
    { ...item, authors: exportByline(item, paper) }).filter(item => item.authors);
  const authors = candidates[0]?.authors;
  const fromShelfByline = matching.some(item => item.authors) && medBylineNames(authors).length > 0;
  if (!medBylineNames(authors, !fromShelfByline).length || candidates.some(item => item.authors !== authors ||
      (item.provider && item.provider !== 'europepmc') || !agrees(item, row))) return row;
  if (!fromShelfByline && matching.some(item => !agrees(item, row) ||
      (item.authors && exportByline?.(item, paper) !== authors))) return row;
  return { ...row, fromShelfByline, fromPreviewByline: !fromShelfByline, paper: { ...paper, authors } };
}

// Reuse loaded records before requesting a single identifier shard. The
// caller provides the search cursor, never an endpoint accepting a shelf.
export async function matchBookmarks({ current, earlier, extras, bookmarks, online, lookup, signal, progress, exportByline }) {
  signal.throwIfAborted();
  const { records, companions } = catalogIndex({ current, earlier, extras });
  const local = savedCatalogScope(records, { bookmarks }, companions);
  const total = bookmarks.length + online.length;
  const rows = [...local.rows], seen = new Set(rows.flatMap(row => uniqueKeys(row.paper)));
  const known = new Set([...current, ...earlier, ...extras].flatMap(workKeys));
  const checked = new Map();
  let missing = local.missing;
  for (const [index, item] of online.entries()) {
    signal.throwIfAborted();
    const query = identifier(item);
    let hit = savedCatalogScope(records, { online: [item] }).rows[0];
    if (!hit && query && !workKeys(item).some(k => known.has(k))) {
      if (!checked.has(query)) {
        const page = await lookup(query, signal);
        signal.throwIfAborted();
        if (page.error) throw page.error;
        checked.set(query, !page.more && page.results.length === 1 ? page.results[0] : null);
      }
      hit = checked.get(query);
    }
    if (!hit || !agrees(item, hit)) missing++;
    else {
      const keys = uniqueKeys(hit.paper);
      if (!keys.some(k => seen.has(k))) {
        rows.push(withSavedByline(hit, online, exportByline));
        for (const k of keys) seen.add(k);
      }
    }
    progress?.(bookmarks.length + index + 1, total);
  }
  signal.throwIfAborted();
  return { rows, total, missing, merged: total - missing - rows.length };
}

export function createBookmarkExport({ edition, remote, snapshot, readEarlier, render, progress, download, esc, exportByline }) {
  let job, source, result, message = '';
  const unchanged = () => {
    const now = snapshot();
    return now && source && now.bookmarks === source.bookmarks && now.online === source.online && now.current === source.current;
  };
  function reset(note = '') {
    job?.abort();
    job = source = result = null;
    message = note;
  }
  const changed = '收藏或文献已变化，请刷新后重新核对。';
  async function check() {
    if (job) return;
    reset();
    const now = snapshot();
    if (!now) { message = '收藏已变化或受保护，请先刷新并核对本机记录。'; render(); return; }
    source = { ...now };
    const active = job = new AbortController();
    const { signal } = active;
    const input = source;
    message = '正在核对收藏编号…';
    render();
    try {
      let index;
      const responses = new Map();
      async function lookup(query) {
        if (responses.has(query)) return responses.get(query);
        index ||= await openHistory(edition.manifest, { remote: remote(), signal });
        signal.throwIfAborted();
        if (index.size !== edition.size) throw Error('edition');
        const cursor = await index.search({ query }, signal);
        const page = await cursor.next(2, 3);
        responses.set(query, page);
        return page;
      }
      function update(n, total) {
        if (active !== job) return;
        message = '正在核对收藏 ' + n + ' / ' + total + '…';
        progress(message);
      }
      const run = earlier => matchBookmarks({ ...input, earlier, signal, lookup, progress: update, exportByline });
      let checked = await run(input.earlier || []);
      if (checked.missing && !input.earlier) {
        signal.throwIfAborted();
        const earlier = await readEarlier();
        if (!earlier) throw Error('earlier');
        checked = await run(earlier);
      }
      signal.throwIfAborted();
      if (!unchanged()) { message = changed; return; }
      const count = checked.rows.length;
      const unnamed = new Set(checked.rows.filter(row => !exportCitation(row).authors));
      const absent = unnamed.size;
      const savedNames = checked.rows.filter(row => row.fromShelfByline).length;
      const previewNames = checked.rows.filter(row => row.fromPreviewByline).length;
      const canRecheck = absent && checked.rows.some(row => row.section === 'archive' &&
        row.paper.source === 'MED' && !row.paper.authors);
      result = { ...checked, canRecheck, absent: unnamed, clues: shelfClues(checked.rows, input.online),
        targets: canRecheck ? missingBylineTargets(checked.rows, input.online) : [] };
      message = [checked.total + ' 条收藏匹配 ' + count + ' 篇', checked.merged && '合并同文 ' + checked.merged + ' 条',
        checked.missing && '未匹配 ' + checked.missing + ' 条，不导出', savedNames && savedNames + ' 篇署名取自收藏',
        previewNames && previewNames + ' 篇署名取自本页已核实的在线摘要，仅用于本次导出',
        absent && absent + ' 篇缺少署名', canRecheck && '查看可用的在线摘要后，可重新核对署名'].filter(Boolean).join(' · ');
    } catch {
      if (!signal.aborted) message = '核对未完成，请重试。原收藏未变。';
    } finally {
      if (job === active) { job = null; render(); }
    }
  }
  async function save(format) {
    if (!result?.rows.length || job) return;
    const selection = result;
    try {
      const { file, count } = await catalogFile(selection.rows, { format });
      if (selection !== result) return;
      if (!unchanged()) { reset(changed); render(); return; }
      download(file, 'BioScope-saved-' + count + '.' + format);
    } catch {
      if (selection === result) { reset('题录未能导出，请重新核对。'); render(); }
    }
  }
  function locate(id) {
    if (!id || !result?.targets.some(item => item.id === id)) return false;
    if (!unchanged()) { reset(changed); render(); return false; }
    return true;
  }
  function bylineLinks() {
    const targets = result?.targets;
    if (!targets?.length) return '';
    const button = ({ id, title }) => '<div class="byline-entry"><span>' + esc(title) + '</span>' +
      '<button type="button" class="button small" data-action="shelf-locate" data-target="' + esc(id) +
      '" aria-label="定位在线摘要，' + esc(title) + '">定位在线摘要</button></div>';
    if (targets.length === 1) return button(targets[0]);
    return '<details><summary>可定位在线摘要的论文 · ' + targets.length +
      ' 篇</summary><ol>' + targets.map(t => '<li>' + button(t) + '</li>').join('') + '</ol></details>';
  }
  function reviewItem(row) {
    const clue = result.clues.get(row);
    return '<li>' + esc(row.paper.title) + (result.absent.has(row) ? ' · 缺少署名' : '') +
      (clue ? '<div class="shelf-clues">题名外线索 · ' + esc(clue) + '</div>' : '') + '</li>';
  }
  function markup() {
    if (source && !unchanged()) reset(changed);
    const button = (key, text, style = '') => '<button type="button" class="button small ' + style +
      '" data-action="shelf-' + key + '">' + text + '</button>';
    const available = result?.rows.length;
    return '<div class="topic-catalog-entry shelf-entry">' +
      (job ? button('stop', '停止核对') : available ? button('ris', '导出 RIS', 'dark') + button('csv', '导出 CSV')
        : button('check', '核对全部收藏并导出', 'dark')) +
      (available && result.canRecheck ? button('check', '重新核对') : '') +
      '<button id="shelf-catalog" class="button small" data-action="shelf-catalog">综合筛选</button>' +
      '<p class="help">按编号核对全部收藏，按需下载公开索引。综合筛选可带入顶部检索词，范围限原题录库。</p>' +
      '<div id="shelf-check-status" role="status">' + esc(message) + '</div>' +
      bylineLinks() +
      (available ? '<details><summary>查看待导出的 ' + available + ' 篇' +
        (result.clues.size ? ' · ' + result.clues.size + ' 篇有题名外线索' : '') +
        '</summary><ol>' + result.rows.map(reviewItem).join('') + '</ol></details>' : '') + '</div>';
  }
  return { check, save, markup, locate, reset, stop() { reset('核对已停止，未导出。'); render(); } };
}
