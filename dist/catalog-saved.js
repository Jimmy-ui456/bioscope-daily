import { catalogSearch, catalogDefaults, catalogIndex } from './library-catalog.js?v=0.2.203';
import { snapshotTime } from './snapshot-coverage.js?v=0.2.203';

export const SEARCH_WATCH_LIMIT = 30;
const key = 'bioscope.v1.catalogSearches';
const sizes = { author: 100, journal: 160, fromYear: 4, toYear: 4, query: 512, within: 512 };
const named = value => value.normalize('NFKC').trim().toLowerCase();
const simple = (s, n) => typeof s === 'string' && s.length <= n && !/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(s);
const sections = { current: '近期', earlier: '往期', extra: '补充来源', archive: '历史题录' };
const record = v => v && typeof v === 'object' && !Array.isArray(v);
export const tracksArrivals = filters => ['', 'current', 'earlier'].includes(filters.section);

export function catalogFiltersLabel(f) {
  return [f.query, f.within, f.author && '作者 ' + f.author, f.journal && '期刊 ' + f.journal,
    (f.fromYear || f.toYear) && ((f.fromYear || '不限') + '–' + (f.toYear || '至今')),
    f.titleOnly && '仅题名', f.abstracts && '有站内摘要', sections[f.section]].filter(Boolean).join(' · ');
}

function checkedFilters(value) {
  if (!record(value) || Object.keys(value).length !== Object.keys(catalogDefaults).length) return null;
  const filters = {};
  for (const k of Object.keys(catalogDefaults)) {
    const v = value[k];
    if (k === 'section') {
      if (typeof v !== 'string' || (v && !Object.hasOwn(sections, v))) return null;
    } else if (k === 'titleOnly' || k === 'abstracts') {
      if (typeof v !== 'boolean') return null;
    } else if (!simple(v, sizes[k]) || v.trim() !== v) return null;
    filters[k] = v;
  }
  if (!catalogFiltersLabel(filters) || catalogSearch([], filters).error) return null;
  return filters;
}

function parseItems(raw) {
  if (raw === null) return [];
  if (typeof raw !== 'string' || raw.length > 120000) throw Error();
  const data = JSON.parse(raw);
  if (!record(data) || data.version !== 1 || Object.keys(data).length !== 2 ||
      !Array.isArray(data.items) || data.items.length > SEARCH_WATCH_LIMIT) throw Error();
  const used = new Set(), signatures = new Set();
  return data.items.map(item => {
    if (!record(item) || Object.keys(item).length !== 3) throw Error();
    const { name, checkedAt } = item;
    const filters = checkedFilters(item.filters);
    if (!filters || !simple(name, 60) || !name.trim() || name !== name.trim() ||
        (checkedAt !== null && (!tracksArrivals(filters) || !snapshotTime(checkedAt))) ||
        used.has(named(name)) || signatures.has(JSON.stringify(filters))) throw Error();
    used.add(named(name));
    signatures.add(JSON.stringify(filters));
    return { name, filters, checkedAt };
  });
}

// This opt-in store is independent of search interests, exports and older
// reader presets. No list of matches or paper text is persisted.
export function catalogWatchStore(storage) {
  let raw, problem, items, undo;
  function refresh() {
    try {
      raw = storage.getItem(key);
      items = parseItems(raw);
      problem = '';
    } catch {
      items = [];
      problem = '无法读取本机保存的检索，原记录已保留。';
    }
    undo = null;
  }
  refresh();
  function save(next, action) {
    if (problem) return problem;
    try {
      if (storage.getItem(key) !== raw) {
        problem = '其他窗口已修改保存的检索。请重新载入列表。';
        return problem;
      }
      const value = next.length ? JSON.stringify({ version: 1, items: next }) : null;
      const restored = parseItems(value);
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
      undo = action ? { items, action } : null;
      items = restored;
      raw = value;
      return '';
    } catch { return '未能保存，请检查浏览器存储权限和可用空间。'; }
  }
  return {
    get items() { return items; },
    get problem() { return problem; },
    get undoLabel() { return undo?.action || ''; },
    refresh,
    add(label, fields, time) {
      const filters = checkedFilters(fields);
      if (!filters) return '请先提交有效的检索条件。';
      const name = typeof label === 'string' ? label.trim() : '';
      if (!name || !simple(name, 60)) return '请使用 1 至 60 个字符的名称。';
      if (items.length >= SEARCH_WATCH_LIMIT) return '已保存 30 组检索，请先移除不再使用的条件。';
      if (items.some(p => named(p.name) === named(name))) return '这个名称已使用，请换个名称。';
      if (items.some(p => JSON.stringify(p.filters) === JSON.stringify(filters))) return '这组检索条件已经保存。';
      const checkedAt = tracksArrivals(filters) ? snapshotTime(time)?.toISOString() || null : null;
      return save([{ name, filters, checkedAt }, ...items]);
    },
    remove(name) {
      return items.some(item => item.name === name)
        ? save(items.filter(item => item.name !== name), '撤销删除') : '这组检索已不存在。';
    },
    acknowledge(name, time) {
      const item = items.find(item => item.name === name);
      const current = snapshotTime(time);
      if (!item || !tracksArrivals(item.filters) || !current ||
          (item.checkedAt && current.getTime() <= Date.parse(item.checkedAt))) return '当前没有更新的有效收录时间。';
      return save(items.map(p => p === item ? { ...p, checkedAt: current.toISOString() } : p), '撤销核对');
    },
    undo() { return undo ? save(undo.items) : '没有可撤销的更改。'; },
  };
}

// Publication date is not the date BioScope first collected a paper.
// Sources without a discovery timestamp cannot support this comparison.
export function prepareCatalogArrivals(records) {
  let dated;
  const windows = new Map();
  return (item, through) => {
    const end = snapshotTime(through), start = snapshotTime(item?.checkedAt);
    if (!end || !start || end < start || !tracksArrivals(item.filters)) return null;
    const key = start.getTime() + ':' + end.getTime();
    if (!windows.has(key)) {
      if (end.getTime() === start.getTime()) windows.set(key, []);
      else {
        // Saved queries often share one interval. Parse discovery timestamps
        // once and reuse the same candidates, without retaining them on disk.
        dated ||= records.filter(row => row.section === 'current' || row.section === 'earlier')
          .map(row => ({ row, time: snapshotTime(row.paper.discoveredAt)?.getTime() }));
        windows.set(key, dated.filter(e => e.time > start.getTime() && e.time <= end.getTime()).map(e => e.row));
      }
    }
    return catalogSearch(windows.get(key), item.filters);
  };
}

// The overview compares only the public recent snapshot. Overlapping searches
// share a result, but readers can still see which saved conditions matched it.
export function recentCatalogMatches({ current, translations, list, through, recordedAt, restored }) {
  const pending = list.filter(item => ['', 'current'].includes(item.filters.section) && item.checkedAt &&
    Date.parse(item.checkedAt) < Date.parse(through));
  if (!pending.length) return [];
  const { records } = catalogIndex({ current, translations });
  const arrivals = prepareCatalogArrivals(records);
  const matches = new Map();
  for (const item of pending) {
    for (const { paper } of arrivals(item, through)?.papers || []) {
      if (!matches.has(paper)) matches.set(paper, { paper, names: [] });
      matches.get(paper).names.push(item.name);
    }
  }
  const fresh = [...matches.values()].sort((a, b) => Date.parse(b.paper.discoveredAt) - Date.parse(a.paper.discoveredAt));
  const baseline = snapshotTime(recordedAt)?.getTime();
  if (!restored?.size || !(baseline < Date.parse(through))) return fresh;
  // A watch checked more recently than the checkpoint may already have
  // seen this abstract. Only show changes proven by the two snapshots.
  const candidates = records.filter(({ paper }) => restored.has(paper.id) && !matches.has(paper));
  if (!candidates.length) return fresh;
  const updates = new Map();
  for (const item of pending) {
    const checked = Date.parse(item.checkedAt);
    if (!item.filters.abstracts || checked > baseline) continue;
    const known = candidates.filter(({ paper }) => snapshotTime(paper.discoveredAt)?.getTime() <= checked);
    for (const { paper } of catalogSearch(known, item.filters).papers) {
      if (!updates.has(paper)) updates.set(paper, { paper, names: [], restored: true });
      updates.get(paper).names.push(item.name);
    }
  }
  return fresh.concat([...updates.values()]);
}

export function resumeCatalogArrivals(item, fields) {
  if (!item?.checkedAt || !tracksArrivals(item.filters)) return '';
  const next = { ...catalogDefaults, ...fields };
  return Object.keys(catalogDefaults).every(key => next[key] === item.filters[key]) ? item.name : '';
}

export function catalogSavedPanel({ store, summary, open, message, draft, esc, time, active, review = false }) {
  const button = (action, text, extra = '') => `<button type="button" class="button small" data-action="catalog-watch-${action}" ${extra}>${text}</button>`;
  const rows = summary.map(({ item, result, through }) => {
    const name = `data-name="${esc(item.name)}"`;
    const count = result?.papers.length || 0;
    const canStart = !item.checkedAt && through && tracksArrivals(item.filters);
    const status = !tracksArrivals(item.filters) ? '仅保存条件' : !item.checkedAt ? '待设核对时间'
      : (result ? (count ? '' : '暂无新增 · ') : '当前无法比较 · ') + '核对至 ' + time(item.checkedAt) + '（北京时间）';
    return `<li>
      <div><strong>${esc(item.name)}</strong><span>${esc(catalogFiltersLabel(item.filters))}</span>
        <small>${esc(status)}</small></div>
      <div class="catalog-watch-actions">
        ${count ? button('new', '查看新增 ' + count + ' 篇', name) : ''}
        ${canStart ? button('mark', '从现在开始核对', name + ' data-through="' + esc(through) + '"') : ''}
        ${button('apply', '应用', name)}
        ${button('delete', '删除', name + ' aria-label="删除检索 ' + esc(item.name) + '"')}
      </div>
    </li>`;
  }).join('');
  const changed = summary.filter(entry => entry.result?.papers.length).length;
  const title = store.items.length || review ? '已保存 ' + store.items.length + ' 组检索' : '保存这次检索';
  return `<details id="catalog-saved" ${open ? 'open' : ''} ${review && !active ? 'data-review' : ''}>
    <summary>${title}${changed ? `<strong>${changed} 组有新增</strong>` : ''}</summary>
    ${store.problem ? `<p role="alert">${esc(store.problem)} ${button('reload', '重新载入列表')}</p>` : review ? '' : `
    <form id="catalog-save-form">
      <label>检索名称<input id="catalog-save-name" autocomplete="off" maxlength="60" placeholder="不填则使用当前检索条件" value="${esc(draft)}"></label>
      <button class="button small" type="submit">保存到本机</button>
    </form>`}
    <p>${review ? '只核对近期和往期的新增，查看论文不会自动标记。点“应用”或“查看全部命中”再载入综合检索。'
      : '只保存在当前浏览器。自动核对近期、往期的收录时间，补充来源和历史题录仅保存条件。打开结果不会标为已核对。'}</p>
    <div id="catalog-save-status" role="status">${esc(message)} ${store.undoLabel ? button('undo', store.undoLabel) : ''}</div>
    ${rows ? `<ul class="catalog-watch-list">${rows}</ul>` : ''}
  </details>${active ? `<div id="catalog-arrivals" tabindex="-1">
    <strong>${esc(active.item.name)} · 仅看新收录</strong>
    <p>${esc(time(active.item.checkedAt))} 之后至 ${esc(time(active.through))}（北京时间），按收录时间核对。从历史快搜切回时，条件不变就能继续核对。更改条件或在此重新提交会返回普通检索。</p>
    ${button('apply', '查看全部命中', 'data-name="' + esc(active.item.name) + '"')}
    ${active.result?.papers.length && !store.problem ? button('mark', '标为已核对', 'data-name="' + esc(active.item.name) + '" data-through="' + esc(active.through) + '"') : ''}
  </div>` : ''}`;
}
