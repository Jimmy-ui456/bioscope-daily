import { historyQuery, identifierList, listMatch, openHistory, openingCursor, openingKey, readOpening,
  compactCursor, compactEntry, bilingualPair, emptyReaderLookup, recentIdentifier, recentTitles, retryTitle } from './history-search.js?v=0.2.207';
import { catalogFile } from './catalog-export.js?v=0.2.207';
import { isRetracted, paperPmcid } from './core.js?v=0.2.207';

const recentBatch = 10;

export function historyPanel({ edition, esc, render, card, remote, download, notify,
  current = () => [], currentStatus = () => 'ready', reloadCurrent,
  earlier = () => null, readEarlier, historyByline, open = openHistory }) {
  let index, cursor, cursorJob, active, prepared, busy = false, message = '', failure = false, more = false;
  let fallback = null, pendingEarlier = null;
  let filters = {}, draft = {}, rows = [], expanded = false;
  let recent = null, earlierTitles = null;
  let phrase = '', separate = false, linkedGroup = false;
  let classic = {};
  const openIndex = async job => open(edition.manifest, { pmcGuide: edition.pmcGuide, remote: remote(), signal: job.signal });
  let opening;
  const loadOpening = job => readOpening(edition, { remote: remote(), signal: job.signal });
  // An explicit text link can start reading its public data before startup.
  // No query is sent and no results are displayed before loading the snapshot.
  function prepare(input) {
    if (input?.identifiers || active || prepared || globalThis.navigator?.connection?.saveData) return false;
    const { query, within } = input;
    let key;
    try {
      const plan = historyQuery(input);
      if (plan.clauses.some(c => c.id) || compactEntry(edition, plan, input)) return false;
      key = edition.opening && openingKey(plan, input);
    } catch { return false; }
    if (key ? opening : index) return false;
    const job = new AbortController();
    const pending = (key ? loadOpening(job) : openIndex(job)).catch(() => {
      // An unavailable prefix should fall through to the complete index once.
      if (!key && prepared?.job === job) prepared = null;
      return null;
    });
    prepared = { query, within, key, job, pending };
    return true;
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
    recent = earlierTitles = null;
    phrase = '';
    separate = linkedGroup = false;
    filters = draft = { ...input };
    expanded ||= Boolean(input.fromYear || input.toYear || input.journal);
    rows = [];
    more = failure = false;
    cursor = null;
    message = '';
  }
  function enter({ author = '', abstracts = false, section = '', ...shared }, byIdentifier = false) {
    classic = { author, abstracts };
    if (section) classic.section = section;
    if (!shared.query?.trim() && !shared.within?.trim()) {
      reset(shared);
      render();
      return;
    }
    const lookup = run(shared, byIdentifier, { fromLink: byIdentifier });
    if (!byIdentifier || !active) return lookup;
    // The shared archive can outlive the group. Release waiting readers on exit.
    const { signal } = active;
    const cancelled = new Promise(resolve => signal.addEventListener('abort', () => resolve(), { once: true }));
    return Promise.race([lookup, cancelled]);
  }
  let priorIds;
  // An edition-bound list of exact identifiers absent from the archive
  // can change the read order. Only today's real earlier papers can match.
  function tryEarlierFirst(plan) {
    const route = edition.earlierFirst;
    const id = plan.clauses.length === 1 && plan.clauses[0].id;
    if (!id || !readEarlier || !route?.base || route.base !== edition.manifest?.hash ||
        !Array.isArray(route.ids) || currentStatus() !== 'ready' || globalThis.navigator?.connection?.saveData) return false;
    priorIds ||= new Set(route.ids);
    return priorIds.has(id.value);
  }
  function exact(plan, papers, section = 'current') {
    const result = recentIdentifier(plan, papers, section);
    if (!result) return false;
    if (result.row) rows = [result.row];
    message = (section === 'earlier' ? '往期库' : '近期库') +
      (result.withdrawn ? '中该编号有撤稿标记，已收起历史副本。' : ' · 编号精确匹配 1 条');
    return true;
  }
  function sameCriteria(input = draft) {
    return ['query', 'within', 'fromYear', 'toYear', 'journal'].every(key => (input[key] || '') === (filters[key] || ''))
      && Boolean(input.titleOnly) === Boolean(filters.titleOnly);
  }
  function retryPair(input = draft) {
    if (!cursor || more || busy || failure || recent || separate || rows.length || filters.within ||
        !sameCriteria(input)) return null;
    return bilingualPair(filters.query);
  }
  function canCheckTitles() {
    return earlierTitles && cursor && !more && !busy && !failure;
  }
  function showEarlier() {
    if (!canCheckTitles()) return;
    if (!sameCriteria()) return notify('检索条件已修改，请重新检索。');
    pendingEarlier = earlierTitles;
    return run();
  }
  const canMapPmc = plan => edition.pmcGuide && plan?.clauses.length === 1 && plan.clauses[0].id?.kind === 'pmcid';
  async function checkPmc(plan, job, papers, fromLink, group) {
    if (!canMapPmc(plan)) return;
    const status = currentStatus();
    if (status === 'local') return { note: '未查公开主库' };
    if (status !== 'ready') return { note: '未能核对主库，请重试', incomplete: true };
    const conflict = { note: '编号关联无法确认，请核对 DOI 或 PMID' };
    const id = plan.clauses[0].id.value;
    const local = () => current(fromLink).concat(earlier() || papers);
    if (local().some(p => paperPmcid(p) === id)) return conflict;
    const row = await index.resolvePmc(plan, job.signal, group);
    job.signal.throwIfAborted();
    if (currentStatus() !== 'ready') return { note: '未能核对主库，请重试', incomplete: true };
    if (!row) return;
    // Do not infer that a different edition, a retraction, or a partial
    // local match is the paper the reader meant.
    const known = local();
    if (known.some(p => paperPmcid(p) === id) || listMatch(known.map(paper => ({ paper })), row)) return conflict;
    return { row };
  }
  async function checkEarlier(job, retry = false) {
    const titles = pendingEarlier === earlierTitles;
    message = titles ? '正在核对往期题名…' : '历史题录未命中，正在核对往期编号…';
    render();
    // Another view may have completed the shared request during this search.
    const papers = earlier() || await readEarlier();
    job.signal.throwIfAborted();
    if (!papers) {
      failure = true;
      message = '往期库暂时无法读取，请重试。';
      return;
    }
    if (titles) {
      if (!sameCriteria()) {
        message = '检索条件已修改，请重新检索。';
        pendingEarlier = null;
        return;
      }
      const matches = recentTitles(earlierTitles, current(), papers);
      if (matches.length) recent = { rows: matches, highlights: earlierTitles.highlights, earlier: true,
        shown: Math.min(matches.length, recentBatch), only: !rows.length };
      message = (rows.length ? '历史题录 ' + rows.length + ' 条' : '历史题录无匹配') +
        (matches.length ? '' : ' · 往期题名未找到匹配。可在综合检索中查摘要。');
      earlierTitles = null;
    } else {
      const plan = pendingEarlier;
      if (retry && canMapPmc(plan) && currentStatus() === 'unavailable' && reloadCurrent) {
        try { await reloadCurrent(); } catch { /* Keep the retry available. */ }
        job.signal.throwIfAborted();
      }
      if (!exact(plan, current()) && !exact(plan, papers, 'earlier')) {
        let answer;
        if (canMapPmc(plan) && sameCriteria()) {
          message = '正在核对 NCBI 编号对照表…';
          render();
          answer = await checkPmc(plan, job, papers);
          job.signal.throwIfAborted();
        }
        if (!sameCriteria()) message = '检索条件已修改，请重新检索。';
        else if (answer?.row) {
          rows = [answer.row];
          message = '通过 NCBI 编号对照表找到 1 条历史题录。';
        } else {
          message = answer?.note || '近期、往期和历史题录未找到匹配。请核对编号与筛选条件。';
          if (answer?.incomplete) { failure = true; return; }
        }
      }
    }
    pendingEarlier = null;
  }
  function identifierAction() {
    const size = identifierList(draft).length;
    return size ? '<button class="button small" type="submit" id="history-separate">分开查 ' + size + ' 个编号</button>' : '';
  }
  async function runList(job, fromLink, retry) {
    const parts = identifierList(filters);
    if (!parts.length) {
      message = '请只输入 2 或 3 个完整编号，用空格分隔，并清空其他筛选条件。';
      return;
    }
    const { signal } = job;
    let opening, previous, loadedEarlier, incomplete = false;
    const records = [], first = [], notes = [], group = new Map();
    async function loadPrevious() {
      previous ||= readEarlier();
      loadedEarlier = await previous;
      signal.throwIfAborted();
      if (!loadedEarlier) throw Error('earlier');
    }
    async function lookup(query) {
      const plan = historyQuery({ query });
      const localMatch = () => recentIdentifier(plan, current(fromLink)) ||
        recentIdentifier(plan, earlier() || loadedEarlier || [], 'earlier');
      const local = localMatch();
      if (local) return local;
      if (!earlier() && !loadedEarlier && tryEarlierFirst(plan)) {
        await loadPrevious();
        const preferred = localMatch();
        if (preferred) return preferred;
      }
      const loaded = index || await (opening ||= openIndex(job));
      signal.throwIfAborted();
      if (loaded?.size !== edition.size) throw Error('edition');
      index = loaded;
      const single = await index.search({ query }, signal, group);
      signal.throwIfAborted();
      const page = await single.next(2, 9);
      signal.throwIfAborted();
      if (page.error) throw page.error;
      if (page.more || page.results.length > 1) return { note: '候选未唯一确定，请单查' };
      if (page.results.length) return { row: page.results[0] };
      if (!earlier() && !loadedEarlier && readEarlier) {
        if (globalThis.navigator?.connection?.saveData) return { note: '未查往期，请单查' };
        await loadPrevious();
      }
      const match = localMatch();
      if (match) return match;
      const status = currentStatus();
      if (status === 'local') return { note: '未查公开主库' };
      if (status !== 'ready') {
        incomplete = true;
        return { note: '未能核对主库，请重试' };
      }
      if (canMapPmc(plan) && (earlier() || loadedEarlier)) {
        if (globalThis.navigator?.connection?.saveData) return { note: '未查编号对照，请单查' };
        const answer = await checkPmc(plan, job, earlier() || loadedEarlier, fromLink, group);
        if (answer?.incomplete) incomplete = true;
        if (answer) return answer;
      }
      return { note: '未找到' };
    }
    async function check(part) {
      signal.throwIfAborted();
      try { return await lookup(part); }
      catch { incomplete = true; return { note: '未完成，请重试' }; }
    }
    // At most three index or page requests and one shared journal table.
    // Retain input order regardless of response order or a partial failure.
    message = '正在分开核对 ' + parts.length + ' 个编号…';
    render();
    // A missing public snapshot is not evidence that an ID is absent.
    // Only a deliberate retry may refresh it, once for the whole list.
    if (retry && currentStatus() === 'unavailable' && reloadCurrent) {
      try { await reloadCurrent(); } catch { /* Keep checking the other sources. */ }
      signal.throwIfAborted();
    }
    const answers = [];
    if (globalThis.navigator?.connection?.saveData || globalThis.navigator?.deviceMemory <= 2) {
      for (const part of parts) answers.push(await check(part));
    } else answers.push(...await Promise.all(parts.map(check)));
    signal.throwIfAborted();
    if (!sameCriteria()) { message = '检索条件已修改，请重新检索。'; return; }
    const withdrawnRows = current(fromLink).concat(earlier() || loadedEarlier || []).filter(isRetracted).map(paper => ({ paper }));
    for (const [i, { row, withdrawn, note }] of answers.entries()) {
      if (withdrawn || (row && listMatch(withdrawnRows, row))) {
        notes.push('第 ' + (i + 1) + ' 个有撤稿标记，已收起');
        continue;
      }
      const hit = row && listMatch(records, row);
      let state = note;
      if (hit) {
        if (hit.same && row.mappedPmc) records[hit.previous] = row;
        state = hit.same ? '同第 ' + first[hit.previous] + ' 个' : '部分编号重叠，请单查';
      }
      else if (row) {
        first.push(i + 1);
        records.push(row);
        state = '对应第 ' + records.length + ' 条';
      }
      notes.push('第 ' + (i + 1) + ' 个' + state);
    }
    rows = records;
    failure = incomplete;
    message = parts.length + ' 个编号 · ' + rows.length + ' 条题录' +
      (parts.length === rows.length ? '，按输入顺序显示。' : '。' + notes.join('，') + '。');
  }
  async function run(input, byIdentifier = false, { fromLink = false, retry = false } = {}) {
    if (busy && !input) return;
    const early = prepared && input?.query === prepared.query && input?.within === prepared.within ? prepared : null;
    if (early) prepared = null;
    if (input) reset(input);
    // All pages of a cursor use the signal passed to search, including retries.
    const job = active = cursor ? cursorJob : early?.job || new AbortController();
    busy = true;
    failure = false;
    message = '正在查找匹配的题录…';
    try {
      if (byIdentifier) {
        separate = true;
        linkedGroup = fromLink;
        return await runList(job, fromLink, retry);
      }
      if (pendingEarlier) return await checkEarlier(job, retry);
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
        // An older article can share all search terms with a different work.
        // Keep the historical cards and offer the other scope only on request.
        else if (readEarlier && !plan.clauses.some(c => c.id)) earlierTitles = plan;
        if (plan.clauses.length === 1 && plan.clauses[0].id) {
          const cached = earlier();
          if (cached && exact(plan, cached, 'earlier')) return;
          if (!cached && tryEarlierFirst(plan)) {
            message = '正在核对往期编号…';
            render();
            const preferred = await readEarlier();
            job.signal.throwIfAborted();
            if (!sameCriteria()) { message = '检索条件已修改，请重新检索。'; return; }
            if (!preferred) {
              failure = true;
              message = '往期库暂时无法读取，请重试。';
              return;
            }
            if (exact(plan, current()) || exact(plan, preferred, 'earlier')) return;
          }
          if (cached ? canMapPmc(plan) : readEarlier) fallback = plan;
        }
        render();
        const criteria = filters;
        const full = async prefix => {
          const loaded = index || await (early && !early.key ? early.pending : openIndex(job));
          job.signal.throwIfAborted();
          if (loaded?.size !== edition.size) throw Error('edition');
          index = loaded;
          return index.search(criteria, job.signal, undefined, prefix);
        };
        let next;
        const key = edition.opening && openingKey(plan, criteria);
        if (key) {
          try {
            const data = opening || await (early?.key === key ? early.pending : loadOpening(job));
            job.signal.throwIfAborted();
            if (data) {
              next = openingCursor(data, key, plan, full);
              opening = data;
            }
          } catch {
            // Older offline readers may have only the original index cached.
            job.signal.throwIfAborted();
          }
        } else {
          const selected = compactEntry(edition, plan, criteria);
          if (selected) {
            try {
              next = await compactCursor(edition, selected, plan, { remote: remote(), signal: job.signal });
            } catch {
              // A missing or damaged copy cannot establish an empty result.
              job.signal.throwIfAborted();
            }
          }
        }
        next ||= await full();
        job.signal.throwIfAborted();
        cursor = next;
        cursorJob = job;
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
        message = canMapPmc(pendingEarlier) ? '历史题录未命中。可按需核对往期与 NCBI 编号。'
          : '历史题录未命中。省流量模式下，可按需读取往期库。';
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
    if (!enabled) {
      recent.previous = recent.shown;
      recent.shown = 0;
    } else {
      const count = recent.shown ? recent.shown + recentBatch : recent.previous || recentBatch;
      recent.shown = Math.min(count, recent.rows.length);
    }
    render();
  }
  function visibleRows() {
    return recent?.shown ? recent.rows.slice(0, recent.shown) : rows;
  }
  function listedPapers() {
    // Never turn a partial answer or a collapsed pair of aliases into a group.
    if (!separate || busy || failure || rows.length < 2 || !sameCriteria() ||
        rows.length !== identifierList(filters).length ||
        rows.some(r => r.section !== 'current' && r.section !== 'earlier')) return [];
    return rows.map(r => r.paper);
  }
  function exportView(visible = visibleRows()) {
    let archived = 0, verified = 0;
    const records = visible.map(row => {
      if (row.section !== 'archive') return row;
      archived++;
      const authors = historyByline?.(row.paper);
      if (!authors) return row;
      verified++;
      return { ...row, fromPreviewByline: true, paper: { ...row.paper, authors } };
    });
    const scope = recent?.earlier ? '往期' : '近期';
    const note = verified ? '（历史题录已核实署名 ' + verified + '/' + archived + '）'
      : archived ? '（历史题录不含署名）' : '';
    const label = separate || archived ? '导出已显示的 ' + visible.length + ' 条' + note
      : recent?.shown ? '导出已显示的' + scope + '题录 ' + visible.length + ' 篇'
      : visible[0]?.section === 'earlier' ? '导出往期题录' : '导出近期题录';
    return { records, verified, label };
  }
  function markup() {
    const pair = retryPair();
    const field = key => esc(draft[key] || '');
    const visible = visibleRows();
    const local = Boolean(recent?.shown);
    const cards = visible.map(row => card(row, local ? recent.highlights : cursor?.highlights || [])).join('');
    const action = (key, text) => '<button type="button" class="button small" data-action="history-' + key + '">' + text + '</button>';
    const scope = recent?.earlier ? '往期' : '近期';
    const status = !local ? message : recent.only ? '历史题录无匹配 · ' + scope + '题名 ' + recent.rows.length + ' 篇'
      : scope + '库 · 题名匹配 ' + recent.rows.length + ' 篇' + (failure ? ' · 历史检索未完成' : '');
    const hint = !separate && !busy && !failure && !visible.length && !more && message &&
      draft.query === filters.query && identifierList(filters).length && identifierList(draft).length
      ? ' 若要分别核对这些编号，请点「分开查」。' : '';
    const switcher = recent?.only ? '' : local ? action('archive', '返回历史检索')
      : recent ? action('recent', '查看' + scope + '题名 · ' + recent.rows.length + ' 篇') : '';
    const controls = busy ? action('cancel', local ? '停止历史检索' : '停止') : local ? ''
      : failure ? action('retry', '重试') : pendingEarlier ? action('more', canMapPmc(pendingEarlier) ? '核对 PMC 编号' : '核对往期编号')
      : canCheckTitles() ? action('earlier', '再查往期题名')
      : phrase && draft.query === filters.query ? action('phrase', '按题名短语重试') : '';
    const page = local ? recent.shown < recent.rows.length && action('recent', '查看更多' + scope + '题名')
      : !busy && !failure && more && action('more', '继续查找');
    return '<section class="catalog history-search">' +
      '<form id="history-form"><div class="catalog-head"><strong>历史快搜 · ' +
      edition.size.toLocaleString('en-US') + ' 条题录</strong>' + action('classic', '综合检索 · 近期、摘要与作者') + '</div>' +
      '<div class="catalog-fields"><label>题名、产品名或文献编号<input type="search" id="catalog-query" name="query" maxlength="512" placeholder="如 D-泛醇、DOI、PMID、PMC" value="' + field('query') + '"></label>' +
      '<label>同时包含<input type="search" id="catalog-within" name="within" maxlength="512" placeholder="如 大肠杆菌" value="' + field('within') + '"></label>' +
      '<button class="button dark" type="submit">检索</button></div>' +
      '<div class="catalog-options"><label><input type="checkbox" name="titleOnly"' +
      (draft.titleOnly ? ' checked' : '') + '> 仅查题名</label>' +
      '<span id="history-id-action" aria-live="polite">' + identifierAction() + '</span></div>' +
      (classic.section || classic.author || classic.abstracts ? '<p class="history-criteria">' +
        [classic.section && '来源范围', classic.author && '作者', classic.abstracts && '仅看站内有摘要'].filter(Boolean).join('、') +
        '条件仅在综合检索中生效，切回后保留。</p>' : '') +
      '<details id="history-limits"' + (expanded ? ' open' : '') + '><summary>发表年份与期刊</summary><div class="catalog-fields">' +
      '<label>起始年份<input inputmode="numeric" name="fromYear" maxlength="4" value="' + field('fromYear') + '"></label>' +
      '<label>截止年份<input inputmode="numeric" name="toYear" maxlength="4" value="' + field('toYear') + '"></label>' +
      '<label>刊名或缩写<input type="search" name="journal" maxlength="125" value="' + field('journal') + '"></label></div></details>' +
      '<p>历史题录截至 ' + esc(edition.through) + ' · 近期题名单列 · 编号也查近期与往期 · 检索词留在本机</p>' +
      '<details class="history-help"><summary>检索范围和匹配方式</summary><p>按需下载索引和题录。匹配题名、编号及部分已核实的别名线索。多词同时匹配，英文双引号限定短语。' +
      '历史检索完成且没有近期题名匹配时，可点「再查往期题名」，沿用检索条件，按需读取往期库。' +
      '点「在线摘要」后，快搜导出可带上本页核实的 Europe PMC 署名。未核实的历史署名留空，刷新后需重新核对。' +
      '要查不同文献，可用空格分隔 2 或 3 个 DOI、PMID 或 PMC 号，清空其他条件后点「分开查」。' +
      '摘要、关键词或物质名中的命中会单独标明。两个词同时出现，不能证明菌株能生产该物质。</p></details></form>' +
      '<div class="catalog-head"><span id="history-status" role="' + (failure ? 'alert' : 'status') + '">' + esc(status) + hint + '</span>' +
      (pair ? action('pair', '查中英文名 · ' + esc(pair.join(' + '))) : '') + switcher + controls +
      (separate && visible.length >= 2 ? '<button type="button" class="compare-pick" data-compare-opened data-compare-group aria-haspopup="dialog" hidden></button>' : '') +
      (visible.length ? '<span><span id="history-export-label" aria-live="polite">' + esc(exportView(visible).label) + '</span> ' +
        action('ris', 'RIS') + ' ' + action('csv', 'CSV') + '</span>' : '') +
      '</div>' + (visible.length ? '<p class="history-criteria">当前结果 · ' +
        [filters.query, filters.within, filters.titleOnly && '仅查题名', filters.journal, filters.fromYear && filters.fromYear + ' 年起', filters.toYear && '至 ' + filters.toYear + ' 年'].filter(Boolean).map(esc).join(' · ') + '</p>' : '') +
      '<div id="catalog-cards" aria-busy="' + (busy && !local) + '">' + cards + '</div>' +
      (page ? '<div class="catalog-pager">' + page + '</div>' : '') + '</section>';
  }
  async function exportRows(format) {
    try {
      const { records, verified } = exportView();
      const section = separate ? 'identifiers' : records[0]?.section;
      const { file, count } = await catalogFile(records, { format });
      download(file, 'BioScope-' + (section === 'archive' ? 'history' : section) + '-' + count + '.' + format);
      notify(verified ? '已导出 ' + count + ' 条题录，其中 ' + verified + ' 条历史题录带有本页核实的署名。'
        : section === 'identifiers' ? '已导出 ' + count + ' 条题录。'
        : section === 'earlier' ? '已导出往期题录。' : section === 'current' ? '已导出近期题录。' : '已生成 ' + count + ' 条题录，不含署名。');
    } catch { notify('题录未能导出，请重新检索。'); }
  }
  return {
    prepare, enter, run, stop, markup, exportRows, showRecent, showEarlier, identifierAction, listedPapers, retryPair,
    exportLabel: () => exportView().label,
    // A saved topic combines phrases with OR. Never turn that into an
    // intersection, interpret a number as a PMID, or replace an unsent edit.
    topicLookup(topics) {
      if (busy || !sameCriteria() || topics.length !== 1 || topics[0].phrases.length !== 1) return null;
      const lookup = emptyReaderLookup(topics[0].phrases[0]);
      if (!lookup) return null;
      try {
        return historyQuery(lookup).clauses.some(clause => clause.id) ? null : lookup;
      } catch { return null; }
    },
    titlePhrase(input) {
      return phrase && input.query === filters.query ? retryTitle(input) : '';
    },
    draft(value, showLimits) { draft = { ...value }; expanded = showLimits; },
    get fields() { return { ...classic, ...draft, titleOnly: Boolean(draft.titleOnly) }; },
    retry() {
      if (earlierTitles && pendingEarlier === earlierTitles && !sameCriteria()) return notify('检索条件已修改，请重新检索。');
      return cursor || pendingEarlier ? run(undefined, false, { retry: true })
        : run(filters, separate, { fromLink: linkedGroup, retry: true });
    },
  };
}
