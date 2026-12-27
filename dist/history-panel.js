import { historyQuery, openHistory, recentIdentifier } from './history-search.js?v=0.2.154';
import { catalogFile } from './catalog-export.js?v=0.2.154';

export function historyPanel({ edition, esc, render, card, remote, download, notify, current = () => [], open = openHistory }) {
  let index, cursor, active, busy = false, message = '', failure = false, more = false;
  let filters = {}, draft = {}, rows = [], expanded = false;
  let classic = {};
  function stop() {
    active?.abort();
    active = null;
    if (busy) {
      cursor = null;
      busy = false;
      failure = true;
      message = '检索已停止，已显示的结果仍可阅读。';
    }
  }
  function reset(input) {
    stop();
    filters = draft = { ...input };
    expanded ||= Boolean(input.fromYear || input.toYear || input.journal);
    rows = [];
    more = failure = false;
    cursor = null;
    message = '';
  }
  function enter({ author = '', abstracts = false, ...shared }) {
    classic = { author, abstracts };
    if (shared.query?.trim() || shared.within?.trim()) return run(shared);
    reset(shared);
    render();
  }
  async function run(input) {
    if (busy && !input) return;
    if (input) reset(input);
    const job = active = new AbortController();
    busy = true;
    failure = false;
    message = '正在查找匹配的题录…';
    render();
    try {
      if (!cursor) {
        let plan;
        try { plan = historyQuery(filters); }
        catch (error) { message = error.message; return; }
        const local = recentIdentifier(plan, current());
        if (local) {
          if (local.row) rows = [local.row];
          message = local.withdrawn ? '近期库中该编号有撤稿标记，已收起历史副本。' : '近期库 · 编号精确匹配 1 条';
          return;
        }
        index ||= await open(edition.manifest, { remote: remote(), signal: job.signal });
        job.signal.throwIfAborted();
        if (index.size !== edition.size) { index = null; throw Error('edition'); }
        const next = await index.search(filters, job.signal);
        job.signal.throwIfAborted();
        cursor = next;
      }
      // Show three immediately. One explicit continuation reaches the first
      // ten without making readers fetch fifteen to inspect the tenth result.
      const reachTen = rows.length === 3 && !globalThis.navigator?.connection?.saveData;
      const page = await cursor.next(!rows.length ? 3 : reachTen ? 7 : 6, 9);
      job.signal.throwIfAborted();
      rows.push(...page.results);
      more = page.more;
      if (page.error) throw page.error;
      message = rows.length ? (more ? '已显示 ' : '共找到 ') + rows.length + ' 条' + (more ? '，可继续查找' : '')
        : more ? '当前批次没有符合条件的题录，后面还有候选。' : '没有找到匹配的历史题录。可减少限定词，或在综合检索中查摘要。';
    } catch {
      if (active !== job) return;
      failure = true;
      message = (rows.length ? '已保留 ' + rows.length + ' 条。' : '') + '部分数据未能载入或校验未通过。请重试，或切换到综合检索。';
    } finally {
      if (active === job) { busy = false; render(); }
    }
  }

  function markup() {
    const field = key => esc(draft[key] || '');
    const cards = rows.map(row => card(row, cursor?.highlights || [])).join('');
    const action = (key, text) => '<button type="button" class="button small" data-action="history-' + key + '">' + text + '</button>';
    return '<section class="catalog history-search">' +
      '<form id="history-form"><div class="catalog-head"><strong>历史快搜 · ' +
      edition.size.toLocaleString('en-US') + ' 条题录</strong>' + action('classic', '综合检索 · 近期、摘要与作者') + '</div>' +
      '<div class="catalog-fields"><label>题名、产品名或文献编号<input type="search" id="catalog-query" name="query" maxlength="512" placeholder="如 D-泛醇、DOI、PMID、PMC" value="' + field('query') + '"></label>' +
      '<label>同时包含<input type="search" id="catalog-within" name="within" maxlength="512" placeholder="如 大肠杆菌" value="' + field('within') + '"></label>' +
      '<button class="button dark" type="submit">检索</button></div>' +
      '<div class="catalog-options"><label><input type="checkbox" name="titleOnly"' +
      (draft.titleOnly ? ' checked' : '') + '> 仅查题名</label></div>' +
      (classic.author || classic.abstracts ? '<p class="history-criteria">' +
        [classic.author && '作者', classic.abstracts && '仅看站内有摘要'].filter(Boolean).join('、') +
        '条件仅在综合检索中生效，切回后保留。</p>' : '') +
      '<details id="history-limits"' + (expanded ? ' open' : '') + '><summary>发表年份与期刊</summary><div class="catalog-fields">' +
      '<label>起始年份<input inputmode="numeric" name="fromYear" maxlength="4" value="' + field('fromYear') + '"></label>' +
      '<label>截止年份<input inputmode="numeric" name="toYear" maxlength="4" value="' + field('toYear') + '"></label>' +
      '<label>刊名或缩写<input type="search" name="journal" maxlength="125" value="' + field('journal') + '"></label></div></details>' +
      '<p>历史题录截至 ' + esc(edition.through) + ' · 编号优先查近期库 · 检索词留在本机</p>' +
      '<details class="history-help"><summary>检索范围和匹配方式</summary><p>按需下载索引和题录。匹配题名、编号及部分已核实的别名线索。多词同时匹配，英文双引号限定短语。' +
      '摘要、关键词或物质名中的命中会单独标明。两个词同时出现，不能证明菌株能生产该物质。</p></details></form>' +
      '<div class="catalog-head"><span id="history-status" role="' + (failure ? 'alert' : 'status') + '">' + esc(message) + '</span>' +
      (busy ? action('cancel', '停止') : failure ? action('retry', '重试') : '') +
      (rows.length ? '<span>' + (rows[0].section === 'current' ? '导出近期题录 ' : '导出已显示的 ' + rows.length + ' 条（不含署名） ') +
        action('ris', 'RIS') + ' ' + action('csv', 'CSV') + '</span>' : '') +
      '</div>' + (rows.length ? '<p class="history-criteria">当前结果 · ' +
        [filters.query, filters.within, filters.titleOnly && '仅查题名', filters.journal, filters.fromYear && filters.fromYear + ' 年起', filters.toYear && '至 ' + filters.toYear + ' 年'].filter(Boolean).map(esc).join(' · ') + '</p>' : '') +
      '<div id="catalog-cards" aria-busy="' + busy + '">' + cards + '</div>' +
      (!busy && !failure && more ? '<div class="catalog-pager">' + action('more', '继续查找') + '</div>' : '') + '</section>';
  }
  async function exportRows(format) {
    try {
      const recent = rows[0]?.section === 'current';
      const { file, count } = await catalogFile(rows.slice(), { format });
      download(file, (recent ? 'BioScope-current-' : 'BioScope-history-') + count + '.' + format);
      notify(recent ? '已导出近期题录。' : '已生成 ' + count + ' 条题录，不含署名。');
    } catch { notify('题录未能导出，请重新检索。'); }
  }
  return {
    enter, run, stop, markup, exportRows,
    draft(value, showLimits) { draft = { ...value }; expanded = showLimits; },
    get fields() { return { ...classic, ...draft, titleOnly: Boolean(draft.titleOnly) }; },
    retry() { return cursor ? run() : run(filters); },
  };
}
