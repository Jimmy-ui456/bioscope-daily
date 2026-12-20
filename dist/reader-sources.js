export const SOURCE_LIMIT = 30;
const clean = (value, max) => typeof value === 'string' && value.trim() && value.length <= max && !/[\p{Cc}\p{Cf}]/u.test(value);
const normalize = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ');

// The snapshot has display names, not verified ISSN or abbreviation aliases.
// Match whole names so a parent title never absorbs a different journal.
export function journalIndex(papers) {
  const groups = new Map();
  for (const paper of papers) {
    const name = paper?.journal;
    if (paper?.isPreprint || !clean(name, 160) || name.trim() === '预印本平台') continue;
    const key = normalize(name);
    if (!groups.has(key)) groups.set(key, { name: name.trim(), rows: [] });
    groups.get(key).rows.push(paper);
  }
  return {
    names: [...groups.values()].map(group => group.name).sort((a, b) => a.localeCompare(b)),
    papersFor: name => groups.get(normalize(name))?.rows || [],
  };
}

export function readerSource(value) {
  if (!clean(value?.name, 160)) throw new Error('请填写期刊或网站名称，最多 160 字。');
  const name = value.name.trim();
  if (value.kind === 'journal') return { kind: 'journal', name };
  if (value.kind !== 'site' || !clean(value.url, 1500) || !/^https:\/\/[^/\\\s]/i.test(value.url.trim()) || /[\\\s]/.test(value.url.trim())) {
    throw new Error('请填写完整的 HTTPS 网址。');
  }
  const raw = value.url.trim();
  let url;
  try { url = new URL(raw); } catch { throw new Error('网址格式有误。'); }
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') || url.href.length > 1500) {
    throw new Error('请填写不含账号密码的 HTTPS 网站地址。');
  }
  return { kind: 'site', name, url: url.href };
}

export function appendReaderSource(items, value) {
  if (items.length >= SOURCE_LIMIT) throw new Error('我的信源最多保存 30 项。');
  const item = readerSource(value);
  if (items.some(row => row.kind === item.kind && (normalize(row.name) === normalize(item.name) ||
      (item.url && row.url === item.url)))) throw new Error('这个信源已添加。');
  return [...items, item];
}

// Keep the original value on malformed data, failed writes and stale tabs.
export function loadReaderSources(storage, key) {
  try {
    const raw = storage.getItem(key);
    const data = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(data) || data.length > SOURCE_LIMIT) throw new Error();
    return { items: data.reduce(appendReaderSource, []), raw, blocked: false };
  } catch { return { items: [], blocked: true }; }
}

export function saveReaderSources(storage, key, before, items) {
  if (before.blocked) throw new Error('本机信源暂时不可用，已保留原数据。');
  const checked = items.reduce(appendReaderSource, []);
  const raw = JSON.stringify(checked);
  try {
    if (storage.getItem(key) !== before.raw) throw new Error();
    storage.setItem(key, raw);
  } catch { throw new Error('信源未保存，请刷新页面并检查浏览器存储。'); }
  return { items: checked, raw, blocked: false };
}
