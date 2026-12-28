import { historyQuery, openHistory, recentIdentifier, recentTitles, retryTitle } from './history-search.js?v=0.2.181';
import { catalogFile } from './catalog-export.js?v=0.2.181';

const recentBatch = 10;

export function historyPanel({ edition, esc, render, card, remote, download, notify,
  current = () => [], earlier = () => null, readEarlier, open = openHistory }) {
  let index, cursor, active, prepared, busy = false, message = '', failure = false, more = false;
  let fallback = null, pendingEarlier = null;
  let filters = {}, draft = {}, rows = [], expanded = false;
  let recent = null;
  let phrase = '';
  let classic = {};
  const openIndex = async job => open(edition.manifest, { remote: remote(), signal: job.signal });
  // An explicit text link needs the same verified manifest regardless of the
  // daily snapshot. No query, postings or result pages run before startup.
  function prepare({ query, within }) {
    if (active || index || prepared || globalThis.navigator?.connection?.saveData) return;
    try {
      if (historyQuery({ query, within }).clauses.some(c => c.id)) return;
    } catch { return; }
    const job = new AbortController();
    const pending = openIndex(job).catch(() => {
      // Discard a failure before handoff. Once the reader has taken the
      // request, keep its normal error and explicit retry behavior.
      if (prepared?.job === job) prepared = null;
      return null;
    });
    prepared = { query, within, job, pending };
  }
  function stop() {
    prepared?.job.abort();
    prepared = null;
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
    fallback = pendingEarlier = null;
    recent = null;
    phrase = '';
    filters = draft = { ...input };
    expanded ||= Boolean(input.fromYear || input.toYear || input.journal);
    rows = [];
    more = failure = false;
    cursor = null;
    message = '';
  }
  function enter({ author = '', abstracts = false, section = '', ...shared }) {
    classic = { author, abstracts };
    if (section) classic.section = section;
    if (shared.query?.trim() || shared.within?.trim()) return run(shared);
    reset(shared);
    render();
  }
  function exact(plan, papers, section = 'current') {
    const result = recentIdentifier(plan, papers, section);
    if (!result) return false;
    if (result.row) rows = [result.row];
    message = (section === 'earlier' ? '往期库' : '近期库') +
      (result.withdrawn ? '中该编号有撤稿标记，已收起历史副本。' : ' · 编号精确匹配 1 条');
    return true;
  }
  async function checkEarlier(job) {
    message = '历史题录未命中，正在核对往期编号…';
    render();
    // Another view may have completed the shared request during this search.
    const papers = earlier() || await readEarlier();
    job.signal.throwIfAborted();
    if (!papers) {
      failure = true;
      message = '往期库暂时无法读取，请重试。';
      return;
    }
    if (!exact(pendingEarlier, current()) && !exact(pendingEarlier, papers, 'earlier')) {
      message = '近期、往期和历史题录未找到匹配。请核对编号与筛选条件。';
    }
    pendingEarlier = null;
  }
  async function run(input) {
    if (busy && !input) return;
    const early = prepared && input?.query === prepared.query && input?.within === prepared.within ? prepared : null;
    if (early) prepared = null;
    if (input) reset(input);
    const job = active = early?.job || new AbortController();
    busy = true;
    failure = false;
    message = '正在查找匹配的题录…';
    try {
      if (pendingEarlier) return await checkEarlier(job);
      if (!cursor) {
        let plan;
        try { plan = historyQuery(filters); }
        catch (error) {
          phrase = retryTitle(filters);
          message = phrase ? '若粘贴的是论文题名，可按原词序重试。复杂逻辑和字段请用高级检索。' : error.message;
          return;
        }
        const papers = current();
        if (exact(plan, papers)) return;
        const matches = recentTitles(plan, papers);
        if (matches.length) recent = { rows: matches, shown: 0, highlights: plan.highlights };
        if (plan.clauses.length === 1 && plan.clauses[0].id) {
          const cached = earlier();
          if (cached && exact(plan, cached, 'earlier')) return;
          if (!cached && readEarlier) fallback = plan;
        }
        render();
        const loaded = index || await (early?.pending || openIndex(job));
        job.signal.throwIfAborted();
        if (loaded?.size !== edition.size) throw Error('edition');
        index = loaded;
        const next = await index.search(filters, job.signal);
        job.signal.throwIfAborted();
        cursor = next;
      } else render();
      // Show three immediately. One explicit continuation reaches the first
      // ten without making readers fetch fifteen to inspect the tenth result.
      const reachTen = rows.length === 3 && !globalThis.navigator?.connection?.saveData;
      const page = await cursor.next(!rows.length ? 3 : reachTen ? 7 : 6, 9);
      job.signal.throwIfAborted();
      rows.push(...page.results);
      if (rows.length) fallback = null;
      more = page.more;
      if (page.error) throw page.error;
      // A partial, failed or cancelled search cannot establish a zero count.
      if (recent && !rows.length && !more) {
        recent.only = true;
        recent.shown ||= Math.min(recentBatch, recent.rows.length);
      }
      if (!rows.length && !more && fallback) {
        pendingEarlier = fallback;
        fallback = null;
        cursor = null;
        if (!globalThis.navigator?.connection?.saveData) return await checkEarlier(job);
        message = '历史题录未命中。省流量模式下，可按需读取往期库。';
        return;
      }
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

  function showRecent(enabled) {
    if (!recent || (!enabled && recent.only)) return;
    recent.shown = enabled ? Math.min(recent.shown + recentBatch, recent.rows.length) : 0;
    render();
  }
  function visibleRows() {
    return recent?.shown ? recent.rows.slice(0, recent.shown) : rows;
  }
  function markup() {
    const field = key => esc(draft[key] || '');
    const visible = visibleRows();
    const local = Boolean(recent?.shown);
    const cards = visible.map(row => card(row, local ? recent.highlights : cursor?.highlights || [])).join('');
    const action = (key, text) => '<button type="button" class="button small" data-action="history-' + key + '">' + text + '</button>';
    const status = !local ? message : recent.only ? '历史题录无匹配 · 近期题名 ' + recent.rows.length + ' 篇'
      : '近期库 · 题名匹配 ' + recent.rows.length + ' 篇' + (failure ? ' · 历史检索未完成' : '');
    const switcher = recent?.only ? '' : local ? action('archive', '返回历史检索')
      : recent ? action('recent', '查看近期题名 · ' + recent.rows.length + ' 篇') : '';
    const controls = busy ? action('cancel', local ? '停止历史检索' : '停止') : local ? ''
      : failure ? action('retry', '重试') : pendingEarlier ? action('more', '核对往期编号')
      : phrase && draft.query === filters.query ? action('phrase', '按题名短语重试') : '';
    const page = local ? recent.shown < recent.rows.length && action('recent', '查看更多近期题名')
      : !busy && !failure && more && action('more', '继续查找');
    const label = local ? '导出已显示的近期题录 ' + visible.length + ' 篇 '
      : rows[0]?.section === 'earlier' ? '导出往期题录 ' : rows[0]?.section === 'current' ? '导出近期题录 '
      : '导出已显示的 ' + rows.length + ' 条（不含署名） ';
    return '<section class="catalog history-search">' +
      '<form id="history-form"><div class="catalog-head"><strong>历史快搜 · ' +
      edition.size.toLocaleString('en-US') + ' 条题录</strong>' + action('classic', '综合检索 · 近期、摘要与作者') + '</div>' +
      '<div class="catalog-fields"><label>题名、产品名或文献编号<input type="search" id="catalog-query" name="query" maxlength="512" placeholder="如 D-泛醇、DOI、PMID、PMC" value="' + field('query') + '"></label>' +
      '<label>同时包含<input type="search" id="catalog-within" name="within" maxlength="512" placeholder="如 大肠杆菌" value="' + field('within') + '"></label>' +
      '<button class="button dark" type="submit">检索</button></div>' +
      '<div class="catalog-options"><label><input type="checkbox" name="titleOnly"' +
      (draft.titleOnly ? ' checked' : '') + '> 仅查题名</label></div>' +
      (classic.section || classic.author || classic.abstracts ? '<p class="history-criteria">' +
        [classic.section && '来源范围', classic.author && '作者', classic.abstracts && '仅看站内有摘要'].filter(Boolean).join('、') +
        '条件仅在综合检索中生效，切回后保留。</p>' : '') +
      '<details id="history-limits"' + (expanded ? ' open' : '') + '><summary>发表年份与期刊</summary><div class="catalog-fields">' +
      '<label>起始年份<input inputmode="numeric" name="fromYear" maxlength="4" value="' + field('fromYear') + '"></label>' +
      '<label>截止年份<input inputmode="numeric" name="toYear" maxlength="4" value="' + field('toYear') + '"></label>' +
      '<label>刊名或缩写<input type="search" name="journal" maxlength="125" value="' + field('journal') + '"></label></div></details>' +
      '<p>历史题录截至 ' + esc(edition.through) + ' · 近期题名单列 · 单个编号也查近期与往期 · 检索词留在本机</p>' +
      '<details class="history-help"><summary>检索范围和匹配方式</summary><p>按需下载索引和题录。匹配题名、编号及部分已核实的别名线索。多词同时匹配，英文双引号限定短语。' +
      '摘要、关键词或物质名中的命中会单独标明。两个词同时出现，不能证明菌株能生产该物质。</p></details></form>' +
      '<div class="catalog-head"><span id="history-status" role="' + (failure ? 'alert' : 'status') + '">' + esc(status) + '</span>' +
      switcher + controls +
      (visible.length ? '<span>' + label +
        action('ris', 'RIS') + ' ' + action('csv', 'CSV') + '</span>' : '') +
      '</div>' + (visible.length ? '<p class="history-criteria">当前结果 · ' +
        [filters.query, filters.within, filters.titleOnly && '仅查题名', filters.journal, filters.fromYear && filters.fromYear + ' 年起', filters.toYear && '至 ' + filters.toYear + ' 年'].filter(Boolean).map(esc).join(' · ') + '</p>' : '') +
      '<div id="catalog-cards" aria-busy="' + (busy && !local) + '">' + cards + '</div>' +
      (page ? '<div class="catalog-pager">' + page + '</div>' : '') + '</section>';
  }
  async function exportRows(format) {
    try {
      const visible = visibleRows();
      const section = visible[0]?.section;
      const { file, count } = await catalogFile(visible.slice(), { format });
      download(file, 'BioScope-' + (section === 'archive' ? 'history' : section) + '-' + count + '.' + format);
      notify(section === 'earlier' ? '已导出往期题录。' : section === 'current' ? '已导出近期题录。' : '已生成 ' + count + ' 条题录，不含署名。');
    } catch { notify('题录未能导出，请重新检索。'); }
  }
  return {
    prepare, enter, run, stop, markup, exportRows, showRecent,
    titlePhrase(input) {
      return phrase && input.query === filters.query ? retryTitle(input) : '';
    },
    draft(value, showLimits) { draft = { ...value }; expanded = showLimits; },
    get fields() { return { ...classic, ...draft, titleOnly: Boolean(draft.titleOnly) }; },
    retry() { return cursor || pendingEarlier ? run() : run(filters); },
  };
}
