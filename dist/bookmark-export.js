import { cleanDoi, isRetracted, paperPmcid } from './core.js?v=0.2.200';
import { catalogIndex, savedCatalogScope, workKeys } from './library-catalog.js?v=0.2.200';
import { searchIdentifier } from './reader.js?v=0.2.200';
import { openHistory } from './history-search.js?v=0.2.200';
import { catalogFile, exportCitation } from './catalog-export.js?v=0.2.200';
import { medBylineNames } from './online-search.js?v=0.2.200';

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

function withSavedByline(row, online, exportByline) {
  const paper = row.paper;
  if (row.section !== 'archive' || paper.authors || paper.provider !== 'europepmc' || paper.source !== 'MED' ||
      !/^[1-9]\d{0,11}$/.test(paper.pmid) || paper.sourceId !== paper.pmid || preprint(paper) || paper.version) return row;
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
      const absent = checked.rows.filter(row => !exportCitation(row).authors).length;
      const savedNames = checked.rows.filter(row => row.fromShelfByline).length;
      const previewNames = checked.rows.filter(row => row.fromPreviewByline).length;
      const canRecheck = absent && checked.rows.some(row => row.section === 'archive' &&
        row.paper.source === 'MED' && !row.paper.authors);
      result = { ...checked, canRecheck };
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
      (available ? '<details><summary>查看待导出的 ' + available + ' 篇</summary><ol>' + result.rows.map(({ paper }) =>
        '<li>' + esc(paper.title) + '</li>').join('') + '</ol></details>' : '') + '</div>';
  }
  return { check, save, markup, reset, stop() { reset('核对已停止，未导出。'); render(); } };
}
