import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogIndex, catalogSearch, journalNameKey, personalCatalogScope } from '../dist/library-catalog.js';
import { localTopicMatches, localTopicPredicate, localTopicTerms } from '../dist/local-topics.js';
import names from '../dist/catalog-journals.js';
import { journalAliases } from '../scripts/build-catalog-journals.mjs';

const entries = (...titles) => catalogIndex({
  rows: titles.map((title, i) => [title, '', String(100001 + i), '', '2025-07-01', 'Example', 0]),
}).records;
const titles = rows => rows.map(row => row.paper.title);

test('主题范围逐篇检查历史题录，不依赖个人库编号，也不改写字面词组', () => {
  const phrases = Array.from({ length: 11 }, (_, i) => 'x'.repeat(90) + i).concat('A OR "B"');
  const topic = { phrases, enabled: false };
  const rows = entries('A single example', 'B report', 'Notes on A OR "B" here', 'First ' + phrases[0]);
  assert.equal(rows.length, 4);
  assert.ok(rows.every(row => row.paper.id === undefined));
  assert.deepEqual(titles(personalCatalogScope(rows, { topic })), titles(rows.slice(2)));
  assert.deepEqual(personalCatalogScope(rows, {}), []);
  assert.equal(personalCatalogScope(rows, { topic: { phrases: [] } }).length, 0);
});

test('总库主题沿用整词、中英联查、原始短横线和仅查题名选项', () => {
  const topic = { name: '测试', phrases: ['AI', '机器学习'], wholeWords: true, bilingual: true };
  const rows = entries('AI review', 'Daily study', 'Machine learning report', 'Machine‐learning overview');
  assert.deepEqual(titles(personalCatalogScope(rows, { topic })), [rows[0].paper.title, rows[2].paper.title]);
  const dash = { phrases: ['Machine‐learning'] };
  assert.deepEqual(titles(personalCatalogScope(rows, { topic: dash })), [rows[3].paper.title]);
  assert.equal(personalCatalogScope(rows, { topic: { phrases: ['Machine-learning'] } }).length, 0);
  const match = localTopicPredicate(topic);
  assert.equal(match(['machine', 'learning', '', '']), false);
  assert.equal(match(['', '', '', '机器学习']), true);
  assert.equal(match(['', 'ai', '', '机器学习'], true), false);
  assert.equal(match(['', '', '机器学习', ''], true), true);
});

test('启用联查才加同义名称，英文不误匹配其他单词，近期与总库一致', () => {
  const names = ['大肠杆菌', '大肠埃希菌', '大肠埃希氏菌', 'Escherichia coli', 'E. coli', 'E.coli', 'E coli', 'Ecoli'];
  const rows = [...names, 'E. colitis', 'prefixEcoli', 'Ecoli2', 'e coli_test'].map((title, i) => ({
    paper: { id: String(i), title }, texts: [title.toLowerCase(), '', '', ''],
  }));
  for (const phrase of names) {
    const topic = { name: '名称', phrases: [phrase], bilingual: true };
    assert.equal(localTopicTerms(topic).length, names.length);
    assert.deepEqual(titles(personalCatalogScope(rows, { topic })), names);
    assert.equal(localTopicMatches(rows.map(r => r.paper), [topic]).size, names.length);
  }
  const literal = { phrases: ['大肠杆菌'] };
  assert.deepEqual(titles(personalCatalogScope(rows, { topic: literal })), ['大肠杆菌']);
});

test('本刊严格限定完整名称和已核实缩写，排除子刊、预印本和缺失刊名', () => {
  const rows = ['Nature communications', 'Nat. Commun.', 'Nature', 'Nature Communications Supplement',
    'Nat Commun', 'Nat Commun', 'Nat Commun', '预印本平台', '期刊信息未提供'].map((journal, i) => ({
    paper: { journal, title: 'Record ' + i }, texts: ['record ' + i, i === 0 ? 'review' : '', '', ''],
    section: i === 1 ? 'archive' : 'current',
  }));
  rows[4].paper.isPreprint = true;
  rows[5].paper.source = 'PPR';
  rows[6].paper.publicationType = 'preprint';
  for (const journal of ['NAT COMMUN', 'Nature Communications', 'Nat. Commun.']) {
    const result = personalCatalogScope(rows, { journal });
    assert.deepEqual(result, rows.slice(0, 2));
    assert.deepEqual(catalogSearch(result, { section: 'archive' }).papers, [rows[1]]);
    assert.deepEqual(personalCatalogScope(rows, { journal, term: 'review' }), [rows[0]]);
    assert.equal(personalCatalogScope(rows, { journal, term: 'review' }, true).length, 0);
  }
  assert.deepEqual(personalCatalogScope(rows, { journal: 'Nature' }), [rows[2]]);
  assert.deepEqual(catalogSearch(rows, { journal: 'Nature' }).papers, [rows[0], rows[2], rows[3]]);
  for (const journal of ['...', 'Nat', '预印本平台', '期刊信息未提供']) {
    assert.deepEqual(personalCatalogScope(rows, { journal }), []);
  }
});

test('保留经核实的出版方别名，完整刊名与缩写均可反查', () => {
  const rows = ['World J Microbiol Biotechnol', 'World Journal of Microbiology and Biotechnology',
    'World journal of microbiology & biotechnology'].map(journal => ({ paper: { journal } }));
  for (const row of rows) assert.deepEqual(personalCatalogScope(rows, { journal: row.paper.journal }), rows);
  const keys = new Set();
  assert.ok(names.length >= 1000);
  for (const [short, full, id] of names) {
    assert.match(id, /^[0-9A-Za-z]+$/u);
    for (const name of [short, full]) {
      const key = journalNameKey(name);
      assert.ok(key && !keys.has(key), name);
      keys.add(key);
    }
    const pair = [short, full].map(journal => ({ paper: { journal } }));
    assert.deepEqual(personalCatalogScope(pair, { journal: short }), pair);
    assert.deepEqual(personalCatalogScope(pair, { journal: full }), pair);
  }
});

test('期刊表生成拒绝歧义、ISSN 校验位异常、重复证据和不一致记录', () => {
  const block = ['-'.repeat(36), 'JournalTitle: Nature communications', 'MedAbbr: Nat Commun',
    'IsoAbbr: Nat. Commun.', 'ISSN (Online): 2041-1723', 'NlmId: 101528555', ''].join('\r\n');
  const items = ['100001', '100002'].map(id => ({
    nlmId: '101528555', source: 'MED', id, pmid: id, journalTitle: 'Nat Commun', journalIssn: '2041-1723',
  }));
  assert.deepEqual(journalAliases(block, items), [['Nat Commun', 'Nature communications', '101528555']]);
  assert.deepEqual(journalAliases(block + block.replace('101528555', '99999'), items), []);
  assert.deepEqual(journalAliases(block, [items[0], items[0]]), []);
  assert.deepEqual(journalAliases(block.replace('1723', '1724'),
    items.map(row => ({ ...row, journalIssn: '2041-1724' }))), []);
  for (const patch of [{ journalIssn: '2041-1723, 1096-7176' }, { source: 'PPR' },
    { journalTitle: 'Other journal' }, { pmid: '100004' }]) {
    assert.deepEqual(journalAliases(block, [...items, { ...items[0], ...patch }]), []);
  }
});
