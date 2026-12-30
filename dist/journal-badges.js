import facts from './journal-facts.js?v=0.2.205';
import { publicationKey, journalIssn, joinedIssns } from './journal-key.js?v=0.2.205';
import { publicationRole } from './catalog-names.js?v=0.2.205';
import { europePmcDateNote } from './core.js?v=0.2.205';
import { journalTemplate, maxTableBytes, parseJournals, readJournalTable } from './journal-import.js?v=0.2.205';

const keys = ['IF', 'JCR', '中科院'];
const chip = ['if', 'q', 'cas'];

function lookups(rows) {
  const byName = new Map(), byIssn = new Map();
  function register(map, k, row) {
    if (k) map.set(k, map.has(k) && map.get(k) !== row ? null : row);
  }
  for (const row of rows) {
    for (const v of row[3]) register(byIssn, v, row);
    for (const v of row[4]) register(byName, v, row);
  }
  return (name, raw) => {
    const named = byName.get(name);
    if (!raw.length) return named;
    const joined = raw.length === 1 && joinedIssns(raw[0]);
    if (joined && (joined.length !== 2 || !named)) return;
    const codes = joined || raw.map(journalIssn);
    if (!codes.every(Boolean)) return;
    const match = byIssn.get(codes[0]);
    if (!match || (named && named !== match) || codes.some(k => byIssn.get(k) !== match)) return;
    return match;
  };
}
const base = lookups(facts.rows);
export const publicJournalTotals = [facts.rows.length, ...keys.map((_, i) => facts.rows.filter(
  r => i === 0 ? r[5]?.[0] : i === 1 ? r[5]?.[1] : r[6]?.[0]).length)];

function publisher(row, index) {
  const data = index === 2 ? row?.[6] : row?.[5];
  const value = data?.[index === 1 ? 1 : 0];
  if (!value) return;
  const [source, year, url, note, checkedAt = facts.asOf] = facts.sources[data[2]];
  return { value, year, source, url, note, checkedAt, subject: data[index === 2 ? 1 : 3] };
}

export function journalLookup(table = []) {
  const personal = lookups(table);
  return paper => {
    if (!paper || paper.isPreprint || paper.publicationType === 'preprint' ||
        ['PPR', 'PAT', 'NBK'].includes(paper.source) || ['arxiv', 'biorxiv', 'medrxiv'].includes(paper.provider)) return;
    const name = publicationKey(paper.journal);
    const ids = [paper.issn, paper.journalIssn].flat().filter(Boolean);
    const pub = base(name, ids), own = personal(name, ids);
    if ((!own && !pub) || (pub && own && pub[0] !== own[0])) return;
    const row = own || pub;
    const entries = keys.map((_, i) => {
      const custom = own?.[5 + i];
      if (!custom) return publisher(pub, i);
      const [value, year, subject, source] = custom;
      return { value, year, subject, source, local: true };
    });
    return { code: row[0], title: row[2], issns: row[3], entries };
  };
}

function metricLabel(index, value) {
  return keys[index] + ' ' + value + (index === 2 ? '区' : '');
}
function metricDetail(entry) {
  return [entry.year ? entry.year + ' 年' : '发布页未注明统计年', entry.subject, entry.note,
    entry.local ? '本机导入' : ''].filter(Boolean).join(' · ');
}
const external = ' target="_blank" rel="noopener noreferrer"';
export function journalLine(paper, origin, esc, lookup) {
  const match = lookup(paper);
  const entries = match?.entries || [];
  const date = paper.publishedAt || paper.year || '';
  const dateNote = europePmcDateNote(paper);
  const med = paper.sourceId;
  const checkDate = dateNote && typeof med === 'string' && /^[1-9]\d{0,11}$/.test(med) && (!paper.pmid || paper.pmid === med)
    ? ' <a href="https://pubmed.ncbi.nlm.nih.gov/' + med + '/"' + external + '>在 PubMed 核对日期 ↗</a>' : '';
  const venue = paper.journal || match?.title || '';
  const doi = String(paper.doi || '').replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '');
  const doiLink = /^10\.\d{4,9}\/[^\s]+$/i.test(doi) && doi.length <= 500
    ? '<a href="https://doi.org/' + esc(doi.split('/').map(encodeURIComponent).join('/')) + '"' + external + '>DOI ' + esc(doi) + ' ↗</a>' : '';
  const role = publicationRole(paper.pmid);
  const tags = entries.map((v, i) => v ? '<span class="metric-chip metric-' + chip[i] + '" title="' +
    esc([metricDetail(v), v.source].join(' · ')) + '">' + esc(metricLabel(i, v.value)) + (v.local ? ' · 本机' : '') + '</span>' : '').join('');
  const evidence = entries.map((v, i) => {
    if (!v) return '';
    const ref = v.local ? esc(v.source) : '<a href="' + esc(v.url) + '"' + external + '>' + esc(v.source) +
      ' ↗</a> · 公开资料核对日期 ' + esc(v.checkedAt);
    return '<div><strong>' + esc(metricLabel(i, v.value)) + '</strong>　' + esc(metricDetail(v)) + ' · ' + ref + '</div>';
  }).join('');
  const missing = keys.filter((_, i) => !entries[i]);
  const serial = match ? '<div>' + esc(match.title) + ' · ISSN ' + esc(match.issns.join(' / ')) +
    ' · <a href="https://www.ncbi.nlm.nih.gov/nlmcatalog/?term=' + encodeURIComponent(match.code + '[nlmid]') + '"' + external + '>NLM 刊源 ↗</a></div>' : '';
  const printing = paper.isPreprint || paper.publicationType === 'preprint' || ['arxiv','biorxiv','medrxiv'].includes(paper.provider) || paper.source === 'PPR';
  const hint = printing ? '预印本不标期刊指标。'
    : !venue && !match ? '未提供可匹配的期刊。'
    : missing.length ? '未核实的指标已折叠（' + missing.join('、') + '）。' : '';
  return '<details class="journal-line"><summary title="展开查看期刊指标年份、学科与出处">' +
    (venue ? '<span class="metric-venue">' + esc(venue) + '</span>' : '') +
    (date ? '<span class="metric-date">' + esc(String(date).slice(0, 4)) + '</span>' : '') +
    (origin ? '<span class="metric-chip metric-source">' + esc(origin) + '</span>' : '') + tags +
    (role ? '<span class="metric-chip metric-role">' + esc(role) + '</span>' : '') +
    '<span class="metric-caret" aria-hidden="true">⌄</span><span class="metric-sr">展开期刊与出处</span></summary>' +
    '<div class="metric-detail">' + serial + evidence +
    (evidence ? '<div>指标反映期刊整体表现。统计年可能与发文年份不同。</div>' : '') +
    (hint ? '<div>' + esc(hint) + '</div>' : '') +
    '<div>' + (date ? (dateNote ? '来源日期 ' : '发表 ') + esc(date) + '　' : '') + doiLink + '</div>' +
    (dateNote ? '<div>' + esc(dateNote) + checkDate + '</div>' : '') +
    (printing ? '' : '<button type="button" class="paper-action" data-action="metrics-settings">管理本机期刊表</button>') +
    '</div></details>';
}

export function createJournalBadges({ storage, key, esc, fetchDirectory, download, notify }) {
  let raw, table = [], candidate, message = '', loading = false, blocked = false;
  try {
    raw = storage.getItem(key);
    table = readJournalTable(raw);
  } catch {
    blocked = true;
    message = '本机期刊表无法读取，原数据已保留。';
  }
  let lookup = journalLookup(table);
  function panel(open = false) {
    const [all, impact, rank, cas] = publicJournalTotals;
    const prompt = candidate === null ? '确认清除本机期刊表' : '确认使用新表';
    const button = (type, text) => '<button type="button" class="button small" data-action="metrics-' + type + '">' + text + '</button>';
    return '<details class="settings-panel metrics-settings" id="journal-metrics"' + (open ? ' open' : '') +
      '><summary>期刊指标与个人期刊表 <span>公开 ' + all + ' 种 · 本机 ' + table.length + ' 种</span></summary>' +
      '<p>已查到出版方披露的 IF ' + impact + ' 种、JCR 分区 ' + rank + ' 种、中科院分区 ' + cas +
      ' 种。各项分别核对，缺项留空。点击文献的期刊行查看出处与统计年。</p>' +
      '<p>你可导入有权使用的 UTF-8 CSV 或 TSV，每刊一行。填写 ISSN 或唯一刊名、指标年份，以及至少一项指标。IF 填数字，JCR 填 Q1 至 Q4，中科院填 1 至 4 区。年份不同可分列填写。按 NLM 目录核对刊源，导入时仅下载公共目录。</p>' +
      '<p>新表会替换这台设备上此浏览器中的个人期刊表。同项优先显示本机值并明确标注。表格不上传，不随收藏导出。</p>' +
      '<div class="settings-buttons">' + button('template', '下载空白模板') +
      (blocked || loading ? '' : candidate !== undefined ? button('apply', prompt) + button('cancel', '取消')
        : '<label class="button small">选择期刊表<input id="metrics-file" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"></label>' +
          (table.length ? button('remove', '清除本机表') : '')) +
      '</div><p role="status">' + esc(message) + '</p></details>';
  }
  const paint = () => {
    const node = document.getElementById('journal-metrics');
    if (node) node.outerHTML = panel(true);
    else if (message) notify(message);
  };
  async function select(file) {
    if (!file || blocked || loading || candidate !== undefined) return;
    loading = true;
    message = '正在本机核对期刊与 ISSN…';
    paint();
    try {
      if (file.size > maxTableBytes) throw Error('期刊表文件不能超过 2.5 MB。');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      const parsed = parseJournals(text, await fetchDirectory());
      const value = JSON.stringify(parsed);
      if (value.length > maxTableBytes) throw Error('期刊表超出本机容量，请缩小选刊范围。');
      readJournalTable(value);
      candidate = parsed;
      message = '已核对 ' + parsed.length + ' 种期刊（' + parsed.slice(0, 3).map(r => r[1]).join('、') +
        '）。确认后替换本机原有的 ' + table.length + ' 种。';
    } catch (error) {
      message = error instanceof TypeError ? '文件编码或目录载入失败，请检查 UTF-8 编码和网络后重试。' : error.message || '未能导入，原表保留。';
    } finally { loading = false; paint(); }
  }
  function action(type) {
    if (type === 'template') return download(journalTemplate, 'BioScope-期刊指标.csv', 'text/csv;charset=utf-8');
    if (blocked || loading) return;
    if (type === 'remove' && table.length) { candidate = null; message = '将清除本机期刊表，收藏和其他数据不受影响。'; }
    else if (type === 'cancel') { candidate = undefined; message = '已取消。'; }
    else if (type === 'apply' && candidate !== undefined) {
      try {
        if (storage.getItem(key) !== raw) throw Error('stale');
        const next = candidate ? JSON.stringify(candidate) : null;
        if (next === null) storage.removeItem(key);
        else storage.setItem(key, next);
        raw = next;
        table = candidate || [];
        lookup = journalLookup(table);
        message = table.length ? '已保存至此浏览器，返回文献即可查看。' : '已清除本机期刊表。';
        candidate = undefined;
      } catch (error) {
        message = error.message === 'stale' ? '其他页面已修改期刊表，请刷新后重试。' : '本机存储不足或不可用，未能修改期刊表。';
      }
    }
    paint();
  }
  return { panel, select, action, line: (p, source) => journalLine(p, source, esc, lookup) };
}
