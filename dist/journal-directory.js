import nlmInfo from './catalog-nlm-info.js?v=0.2.148';
import info from './catalog-directory-info.js?v=0.2.148';
import { publisherArticle, publisherFeed, publishers } from './journal-links.js?v=0.2.148';
import { readVolume } from './catalog-volumes.js?v=0.2.148';
import { productName, bilingualExpansion } from './search-terms.js?v=0.2.148';

const groups = { microbial: '微生物与生物技术', genome: '计算生物与组学', molecular: '生化与分子研究', food: '食品与营养', general: '其他生命科学' };
const pageSize = 6;
const text = value => value.normalize('NFKC').toLowerCase().trim();
const tidy = value => text(value).replace(/[^\p{L}\p{N}]+/gu, '');
export const catalogEdition = Number.isSafeInteger(info.issue?.total)
  ? info.issue.total.toLocaleString('en-US') + ' 篇 · ' + info.through : '';
const issueCounts = new Map((info.issue?.counts || []).map(([name, count]) => [text(name), count]));
export function journalCoverage(name) {
  const n = issueCounts.get(text(name));
  return Number.isSafeInteger(n) && n > 0 ? '总库 ' + n.toLocaleString('en-US') + ' 篇（' + info.through + '）' : '';
}

const choices = (items, selected) => Object.entries(items).map(([k, label]) =>
  '<option value="' + k + '"' + (selected === k ? ' selected' : '') + '>' + label + '</option>').join('');

export function directoryData(payload, expected = info) {
  if (!Array.isArray(payload) || payload[0] !== 1 || payload.length !== 2 || !Array.isArray(payload[1])
      || payload[1].length !== expected.count) throw Error('目录格式错误');
  const journals = [], articles = [];
  for (const row of payload[1]) {
    const { name, short, full, org, slug, code, articles: items, issns } = row;
    if (![name, short, full, org, slug, code].every(s => typeof s === 'string' && s.length <= 500)
      || !name || !Array.isArray(issns) || !issns.every(s => /^\d{4}-\d{3}[\dX]$/.test(s))
      || !Array.isArray(items) || (org && !publisherFeed(org, slug)) || (!org && items.length)) throw Error('刊名核对失败');
    const paperList = items.map(([title, id, date]) => {
      const url = publisherArticle(org, id);
      if (!url || typeof title !== 'string' || !title || title.length > 1250
        || typeof date !== 'string' || (date && !/^20\d\d-\d\d-\d\d$/.test(date))) throw Error('新文条目核对失败');
      return { journal: journals.length, title, url, date, words: text(title) };
    });
    articles.push(...paperList);
    journals.push({ ...row, id: journals.length, papers: paperList,
      keys: [name, short, full, ...issns, publishers[org], groups[row.group]].filter(Boolean).map(tidy) });
  }
  if (articles.length !== expected.titles || journals.filter(j => j.org).length !== expected.publishers) throw Error('订阅数核对失败');
  articles.sort((a, b) => b.date.localeCompare(a.date));
  return { journals, articles };
}

export function nlmJournals(payload, count = nlmInfo.count) {
  if (!Array.isArray(payload) || payload[0] !== 1 || !Array.isArray(payload[1]) || payload[1].length !== count) throw Error('刊源目录不完整');
  const seen = new Set();
  return payload[1].map(([code, name, short, issns], id) => {
    if (!/^[a-z0-9]{3,24}$/i.test(code || '') || seen.has(code)
      || typeof name !== 'string' || !name || name.length > 600 || typeof short !== 'string' || !short || short.length > 155
      || !Array.isArray(issns) || !issns.length || !issns.every(s => /^\d{4}-\d{3}[\dX]$/.test(s))) throw Error('刊源编号异常');
    seen.add(code);
    return { id, code, name, short, issns, keys: [code, name, short, ...issns].map(tidy) };
  });
}
export function pubmedVenue(code) {
  if (typeof code !== 'string' || !/^[a-z0-9]{3,24}$/i.test(code)) return null;
  return 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(code + '[jid]');
}

export function directorySearch({ journals, articles, nlm }, { term, provider, mode, selected }) {
  const accept = row => !provider || (provider === 'serial' ? row.serial : provider === 'crossref' ? row.crossref : row.org === provider);
  if (mode === 'nlm') {
    const name = tidy(term);
    const all = nlm || [];
    if (!name) return all;
    const exact = [], partial = [];
    for (const row of all) {
      if (row.keys.includes(name)) exact.push(row);
      else if (row.keys.some(k => k.includes(name))) partial.push(row);
    }
    return exact.concat(partial);
  }
  if (mode === 'journals') {
    const name = tidy(term);
    return journals.filter(row => accept(row) && (!name || row.keys.some(k => k.includes(name))));
  }
  const phrase = text(term);
  const product = productName(phrase);
  const alternatives = [phrase, ...(bilingualExpansion(phrase)?.terms || []).map(text)];
  const source = selected == null ? articles : journals[selected].papers;
  return source.filter(p => accept(journals[p.journal]) && (!phrase ||
    (product ? product.match.test(p.words) : alternatives.some(part => part && p.words.includes(part)))));
}

export function createJournalBrowser({ esc, saved, remote, openVenue, save, inCatalog }) {
  let nlmLoading = false, nlmError = false;
  let data, pending = false, failed = false, opened = false, page = 0;
  let term = '', provider = '', mode = 'journals', selected = null, previous = null;
  const find = selector => document.querySelector('#periodical-browser ' + selector);
  const outward = (url, label) => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + ' ↗</a>';
  const action = (name, label, n, disabled = false) =>
    '<button type="button" class="button small" data-action="periodical-' + name + '" data-number="' + n + '"' + (disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  function rowCard(row) {
    const { name, short, org, slug, issns, papers, id, crossref, serial, contributed } = row;
    const links = [org && publishers[org], serial && 'Europe PMC', crossref && 'Crossref'].filter(Boolean);
    const alias = short && tidy(short) !== tidy(name) ? short : '';
    const venue = short || name;
    const matched = saved(venue), count = journalCoverage(venue);
    return '<li><strong>' + esc(name) + '</strong><small>' +
      esc([alias, issns.length && 'ISSN ' + issns.join(' / '), links.join(' · ')].filter(Boolean).join('　')) + '</small>' +
      (count ? '<small>' + esc(count) + '</small>' : '') +
      '<div class="periodical-actions">' +
      (contributed ? action('find', '查本刊', id) : '') +
      (contributed && inCatalog() ? action('narrow', '用当前条件查本刊', id) : '') +
      (org ? action('recent', '订阅题名 ' + papers.length, id) : '') +
      action('save', matched ? '已加入我的信源' : '加入我的信源', id, matched) +
      (org ? outward(publisherFeed(org, slug), 'RSS') : '') +
      (crossref ? outward('https://api.crossref.org/journals/' + crossref, '期刊登记') : '') +
      '</div></li>';
  }
  function nlmCard({ id, name, short, code, issns }) {
    const matched = saved(short);
    return '<li><strong>' + esc(name) + '</strong><small>' + esc([short, 'ISSN ' + issns.join(' / '), 'NLM ' + code].join('　')) +
      '</small><div class="periodical-actions">' + outward(pubmedVenue(code), '在 PubMed 查本刊') +
      action('local', '在总库试查', id) + action('add', matched ? '已加入我的信源' : '加入我的信源', id, matched) + '</div></li>';
  }
  function results() {
    if (mode === 'nlm' && !data.nlm) return nlmError
      ? '<p role="alert">PubMed 刊源未载入。' + action('nlm', '重试', 0) + '</p>' : '<p role="status">正在载入 PubMed 完整刊源目录…</p>';
    const rows = directorySearch(data, { term, provider, mode, selected });
    const start = page * pageSize;
    const items = rows.slice(start, start + pageSize).map(row => mode === 'journals' ? rowCard(row) : mode === 'nlm' ? nlmCard(row)
      : '<li>' + outward(row.url, row.title) + '<small>' + esc([row.date, data.journals[row.journal].name].filter(Boolean).join(' · ')) + '</small></li>').join('');
    return '<div class="periodical-pager"><span role="status">' + rows.length.toLocaleString('en-US') + (mode === 'journals' ? ' 种期刊' : mode === 'nlm' ? ' 条刊源' : ' 条订阅题名') +
      (rows.length ? ' · 显示 ' + (start + 1) + '–' + Math.min(rows.length, start + pageSize) : '') + '</span>' +
      (rows.length > pageSize ? action('page', '上一页', page - 1, page === 0) + action('page', '下一页', page + 1, start + pageSize >= rows.length) : '') +
      '</div><ul>' + items + '</ul>' + (rows.length ? '' : '<p>没有匹配的条目。可清空筛选，或用文献总库检索更多年份。</p>');
  }
  function body() {
    if (failed) return '<p role="alert">目录未载入。已载入的文献仍可检索。' + action('retry', '重试', 0) + '</p>';
    if (!data) return '<p role="status">正在核对期刊目录…</p>';
    const current = selected != null && data.journals[selected];
    return (current ? '<div class="periodical-actions">' + action('back', '返回目录', 0) + '<strong>' + esc(current.name) + '</strong></div>' : '') +
      '<div class="periodical-fields">' +
      (current ? '' : '<select id="periodical-mode" aria-label="检索对象">' + choices({ journals: '已接入期刊', nlm: 'PubMed 刊源', articles: '查订阅题名' }, mode) + '</select>') +
      '<input type="search" id="periodical-term" maxlength="130" value="' + esc(term) + '" aria-label="筛选期刊或题名" placeholder="' +
      (mode === 'articles' ? '例如 fermentation' : mode === 'nlm' ? '刊名、缩写、ISSN 或 NLM 编号' : '刊名、缩写或 ISSN') + '">' +
      (current || mode === 'nlm' ? '' : '<select id="periodical-provider" aria-label="期刊来源">' +
        choices({ '': '全部来源', ...publishers, ...(mode === 'journals' ? { serial: 'Europe PMC', crossref: 'Crossref' } : {}) }, provider) + '</select>') +
      action('reset', '清空', 0) + '</div>' +
      '<p>' + (mode === 'nlm' ? '按 NLM 编号列出，包括曾用刊名和会议录。部分条目仅可在线查询。打开 PubMed 只传刊源编号。' : mode === 'journals' ? '同刊合并列出。可按期刊查看总库文献，或单独查阅出版方的最新订阅题名。' :
        '仅查出版方订阅快照，按原文题名匹配。与总库有重合，数量不相加。') +
      ' 核对日期 ' + info.through + '。</p><div id="periodical-results">' + results() + '</div>';
  }
  function paint(reset = false) {
    const target = find(reset ? '#periodical-body' : '#periodical-results');
    if (target) target.innerHTML = reset ? body() : results();
  }
  async function fetchData(retry = false) {
    if (data || pending) return;
    pending = true;
    failed = false;
    paint(true);
    try { data = directoryData(await readVolume(info, { retry, remote: remote() })); }
    catch { failed = true; }
    finally { pending = false; paint(true); }
  }
  async function fetchNlm(retry = false) {
    if (!data || data.nlm || nlmLoading) return;
    nlmLoading = true;
    nlmError = false;
    paint();
    try { data.nlm = nlmJournals(await readVolume(nlmInfo, { retry, remote: remote() })); }
    catch { nlmError = true; }
    finally { nlmLoading = false; if (mode === 'nlm') paint(); }
  }
  function select(value) { ({ term, mode, selected, page, provider } = value); }
  return {
    markup() {
      return '<details class="periodical-browser" id="periodical-browser"' + (opened ? ' open' : '') +
        '><summary>期刊目录 · ' + info.count + ' 种<span>' + info.publishers + ' 个期刊订阅源　' +
        info.titles.toLocaleString('en-US') + ' 条订阅题名　PubMed 刊源 ' + nlmInfo.count.toLocaleString('en-US') + ' 条</span></summary><div id="periodical-body">' + (opened ? body() : '') + '</div></details>';
    },
    toggle(el) {
      opened = el.open;
      if (opened) {
        paint(true);
        if (!failed) fetchData();
      }
    },
    input(el) {
      if (!data) return;
      if (el.id === 'periodical-term') { term = el.value; page = 0; paint(); }
      if (el.id === 'periodical-provider') { provider = el.value; page = 0; paint(); }
      if (el.id === 'periodical-mode') {
        mode = el.value;
        if (mode === 'nlm' || !publishers[provider]) provider = '';
        if (mode === 'nlm') fetchNlm();
        page = 0;
        paint(true);
        find('#periodical-term')?.focus();
      }
    },
    action(target) {
      const key = target.dataset.action.slice('periodical-'.length);
      if (key === 'retry') return fetchData(true);
      if (!data) return;
      const n = Number(target.dataset.number), row = data.journals[n];
      if (key === 'nlm') return fetchNlm(true);
      if (key === 'local' || key === 'add') {
        const journal = data.nlm?.[n];
        if (!journal) return;
        if (key === 'add') { save(journal.short); paint(); return; }
        opened = false;
        openVenue(journal.short, false);
        return;
      }
      if (key === 'find' || key === 'narrow') {
        if (!row?.contributed) return;
        opened = false;
        openVenue(row.short || row.name, key === 'narrow');
        return;
      }
      if (key === 'save' && row) { save(row.short || row.name); paint(); return; }
      if (key === 'recent' && row?.org) {
        previous = { term, mode, provider, selected, page };
        select({ term: '', provider: '', mode: 'articles', selected: n, page: 0 });
      }
      if (key === 'back' && previous) { select(previous); previous = null; }
      if (key === 'reset') { term = ''; provider = ''; page = 0; }
      if (key === 'page') {
        if (!Number.isInteger(n) || n < 0 || n * pageSize >= directorySearch(data, { term, provider, mode, selected }).length) return;
        page = n;
      }
      paint(key !== 'page');
      if (key === 'page') find('.periodical-pager')?.scrollIntoView({ block: 'nearest' });
      else find('#periodical-term')?.focus();
    },
  };
}
