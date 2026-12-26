import { journalIssn, publicationKey } from './journal-key.js?v=0.2.148';

export const journalTemplate = '\uFEFFISSN,期刊名,年份,IF,JCR分区,中科院分区,学科,来源,IF年份,JCR年份,中科院年份,中科院学科\r\n';
export const maxTableBytes = 2_500_000;
const headings = {
  issn: 'issn', eissn: 'issn', 期刊名: 'name', 期刊名称: 'name', 刊名: 'name', journal: 'name', title: 'name',
  年份: 'year', year: 'year', if年份: 'ifYear', jcr年份: 'qYear', 中科院年份: 'casYear',
  if: 'score', jif: 'score', 影响因子: 'score', jcr: 'q', jcr分区: 'q', jcrquartile: 'q',
  中科院: 'cas', 中科院分区: 'cas', cas: 'cas', 学科: 'field', 学科分类: 'field', category: 'field',
  中科院学科: 'casField', 来源: 'source', source: 'source',
};
const validYear = year => /^(?:19|20)\d{2}$/.test(year) && +year <= new Date().getUTCFullYear();
const score = /^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/;
const quartile = /^Q[1-4]$/;
const division = /^[1-4]$/;
const shortText = v => typeof v === 'string' && v.length <= 640 && !/[\p{Cc}\p{Cf}]/u.test(v);

function splitTable(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxTableBytes) throw Error('请选择小于 2.5 MB 的 UTF-8 表格。');
  const data = value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const delimiter = data.split('\n', 1)[0].includes('\t') ? '\t' : ',';
  let row = [], cell = '', quoted = false, closed = false;
  const rows = [];
  for (let i = 0; i <= data.length; i++) {
    const c = data[i] ?? '\n';
    if (quoted) {
      if (c !== '"') cell += c;
      else if (data[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === delimiter || c === '\n') {
      if (!shortText(cell.trim()) || row.length > 64) throw Error('表格含控制字符、过长单元格或过多列。');
      row.push(cell.trim());
      cell = '';
      closed = false;
      if (c === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (rows.length > 30001) throw Error('一次最多核对 30,000 种期刊。');
      }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (closed || c === '"') throw Error('请检查表格中的引号。');
    else cell += c;
  }
  if (quoted || rows.length < 2) throw Error('表格需要表头和至少一行完整的期刊数据。');
  return rows;
}

function directoryKeys(journals) {
  const names = new Map(), numbers = new Map();
  function add(map, key, j) {
    if (key) map.set(key, map.has(key) && map.get(key) !== j ? null : j);
  }
  for (const j of journals) {
    for (const name of [j.name, j.short]) add(names, publicationKey(name), j);
    for (const n of j.issns) add(numbers, journalIssn(n), j);
  }
  return { names, numbers };
}

export function parseJournals(text, journals) {
  const [head, ...rows] = splitTable(text);
  const fields = head.map(key => {
    const k = publicationKey(key);
    return Object.hasOwn(headings, k) ? headings[k] : '';
  });
  const used = fields.filter(Boolean);
  if (new Set(used).size !== used.length) throw Error('有重复的列，请检查表头。');
  if (!fields.includes('issn') && !fields.includes('name')) throw Error('请提供 ISSN 或期刊名。');
  if (!['score', 'q', 'cas'].some(key => fields.includes(key))) throw Error('缺少 IF、JCR 分区或中科院分区列。');
  const { names, numbers } = directoryKeys(journals);
  const result = [], seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const fail = reason => { throw Error('第 ' + (i + 2) + ' 行' + reason + '。原表未改动。'); };
    if (rows[i].length !== head.length) fail('列数与表头不符');
    const f = Object.fromEntries(fields.map((k, n) => [k, rows[i][n]]));
    const number = journalIssn(f.issn);
    if (f.issn && !number) fail('的 ISSN 校验失败');
    const key = publicationKey(f.name);
    const j = number ? numbers.get(number) : names.get(key);
    if (!j) fail('无法唯一匹配 NLM 刊源，请核对 ISSN');
    if (f.name && names.has(key) && names.get(key) !== j && ![j.name, j.short].some(v => publicationKey(v) === key)) fail('刊名与 ISSN 不一致');
    if (seen.has(j.code)) fail('与前面的期刊重复，请每刊只保留一行');
    seen.add(j.code);
    const q = (f.q || '').toUpperCase().replace(/^([1-4])$/, 'Q$1');
    const cas = (f.cas || '').replace(/\s*区$/, '');
    if (!(f.score || q || cas)) fail('未填写指标');
    if ((f.score && !score.test(f.score)) || (q && !quartile.test(q)) || (cas && !division.test(cas))) fail('的指标格式不正确');
    function entry(value, year, subject) {
      if (!value) return null;
      const when = year || f.year;
      if (!validYear(when)) fail('需要填写有效的指标年份');
      return [value, when, subject || '', f.source || '个人期刊表'];
    }
    const keys = [...new Set([j.name, j.short].map(publicationKey).filter(k => names.get(k) === j))];
    result.push([j.code, j.short, j.name, j.issns.filter(journalIssn), keys,
      entry(f.score, f.ifYear, ''), entry(q, f.qYear, f.field), entry(cas, f.casYear, f.casField || f.field)]);
  }
  return result;
}

export function readJournalTable(raw) {
  if (raw === null) return [];
  if (typeof raw !== 'string' || raw.length > maxTableBytes) throw Error('期刊表大小异常');
  const data = JSON.parse(raw);
  const valid = (item, pattern) => item === null || (Array.isArray(item) && item.length === 4 && item.every(shortText) &&
    pattern.test(item[0]) && validYear(item[1]));
  const ids = new Set();
  if (!Array.isArray(data) || !data.length || data.length > 30000 || !data.every(row => {
    if (!Array.isArray(row) || row.length !== 8) return false;
    const [id, abbr, title, issns, keys, impact, q, cas] = row;
    if (typeof id !== 'string' || !/^[a-z0-9]{3,24}$/i.test(id) || ids.has(id)) return false;
    ids.add(id);
    return shortText(abbr) && shortText(title) && Array.isArray(issns) && issns.length && issns.every(v => v && v === journalIssn(v)) &&
      Array.isArray(keys) && keys.every(k => k && [abbr, title].some(v => publicationKey(v) === k)) &&
      (impact || q || cas) && valid(impact, score) && valid(q, quartile) && valid(cas, division);
  })) throw Error('本机期刊表无法识别');
  return data;
}
