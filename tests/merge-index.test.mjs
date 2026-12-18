import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePapersWithIdMap } from '../dist/core.js';
import { sharedLibraryPapers } from '../dist/backup.js';

const paper = (id, doi, extra = {}) => ({
  id, doi, pmid: null, title: `Paper ${id}`, abstract: '', authors: 'Author', journal: 'Journal',
  url: `https://doi.org/${doi}`, publishedAt: '2026-01-02', discoveredAt: '2026-01-03T00:00:00Z',
  topics: ['synthetic'], type: '文献记录', status: '期刊记录', readingScope: '仅题录', ...extra,
});

test('桥接重复组后按活动记录顺序重排，并保留未连接记录映射', () => {
  const result = mergePapersWithIdMap([], [paper('A', '10.1234/d1'), paper('B', '10.1234/p1'), paper('A', '10.1234/d1'), paper('C', '10.1234/d1', { pmid: '7' })]);
  assert.deepEqual(result.papers.map(p => p.id), ['B', 'A']);
  assert.deepEqual([...result.idMap], [['B', 'B'], ['C', 'A'], ['A', 'A']]);
});

test('再次遇到 A 后，先遇到的活动组 B 通过 PMID 与 DOI 桥接保留主 ID', () => {
  const a = paper('A', '10.1234/d1');
  const b = paper('B', null, { pmid: '7', topics: ['metabolic'] });
  const c = paper('C', '10.1234/d1', { pmid: '7', topics: ['microbial'] });
  const result = mergePapersWithIdMap([a, b], [a, c]);
  assert.deepEqual(result.papers.map(p => p.id), ['B']);
  assert.deepEqual(result.papers[0].topics, ['metabolic', 'synthetic', 'microbial']);
  assert.deepEqual([...result.idMap], [['C', 'B'], ['B', 'B'], ['A', 'B']]);
});

test('被新 DOI 替换的旧 DOI 不再触发合并', () => {
  const result = mergePapersWithIdMap([], [paper('A', '10.1234/old'), paper('A', '10.1234/new'), paper('X', '10.1234/old')]);
  assert.deepEqual(result.papers.map(p => p.id), ['A', 'X']);
  assert.equal(result.papers.find(p => p.id === 'X').doi, '10.1234/old');
  assert.equal(result.idMap.get('X'), 'X');
});

test('已吸收记录后续获得不同 DOI 时可独立存活', () => {
  const result = mergePapersWithIdMap([], [paper('A', '10.1234/d1'), paper('B', '10.1234/d1'), paper('B', '10.1234/d3')]);
  assert.deepEqual(result.papers.map(p => p.id), ['A', 'B']);
  assert.equal(result.idMap.get('A'), 'A');
  assert.equal(result.idMap.get('B'), 'B');
  assert.equal(result.papers.find(p => p.id === 'B').doi, '10.1234/d3');
});

test('同日同题名排序稳定，合并保留全部映射，只有展示库截断至 500 条', () => {
  const rows = Array.from({ length: 502 }, (_, i) => paper(`ID${String(i).padStart(3, '0')}`, `10.1234/x${i}`, { title: 'Same title' }));
  const result = mergePapersWithIdMap([], rows);
  assert.equal(result.papers.length, 502);
  assert.equal(result.idMap.get('ID501'), 'ID501');
  assert.deepEqual(result.papers.map(p => p.id), rows.map(p => p.id));
  const visible = sharedLibraryPapers(null, rows);
  assert.equal(visible.length, 500);
  assert.deepEqual(visible.map(p => p.id), rows.slice(0, 500).map(p => p.id));
});

test('桥接保留撤稿标志、摘要与最早收录时间，并且不修改输入', () => {
  const first = paper('A', '10.1234/d1', { isRetraction: true, type: '撤稿相关', status: '撤稿相关', abstract: '保留摘要', discoveredAt: '2026-01-01T00:00:00Z' });
  const second = paper('B', null, { pmid: '9', discoveredAt: '2026-01-02T00:00:00Z' });
  const bridge = paper('C', '10.1234/d1', { pmid: '9', discoveredAt: '2026-01-03T00:00:00Z' });
  const inputs = structuredClone([first, second, bridge]);
  const result = mergePapersWithIdMap([], [first, second, bridge]);
  assert.equal(result.papers.length, 1);
  const merged = result.papers.find(p => p.id === 'A');
  assert.equal(merged.isRetraction, true);
  assert.equal(merged.abstract, '保留摘要');
  assert.equal(merged.readingScope, '仅摘要');
  assert.equal(merged.discoveredAt, '2026-01-01T00:00:00Z');
  assert.deepEqual([first, second, bridge], inputs);
});

test('同一输入同时命中三组时保持次序，旧 PMID 不再作为查找键', () => {
  const rows = [paper('A', '10.1234/one', { pmid: '1' }), paper('B', '10.1234/two'), paper('C', null, { pmid: '2' })];
  const incoming = [paper('B', '10.1234/ONE', { pmid: '2' }), paper('D', null, { pmid: '1' })];
  const result = mergePapersWithIdMap(rows, incoming);
  assert.deepEqual(result.papers.map(p => p.id), ['A', 'D']);
  assert.deepEqual([...result.idMap], [['B', 'A'], ['A', 'A'], ['C', 'A'], ['D', 'D']]);
});

test('长重复链不递归，所有来源的旧标识都可解析', () => {
  const many = Array.from({ length: 5000 }, (_, i) => paper('row-' + i, '10.1234/atlas'));
  const result = mergePapersWithIdMap([], many);
  assert.equal(result.papers.length, 1);
  assert.equal(result.idMap.size, many.length);
  assert.deepEqual([...result.idMap.keys()], many.map(p => p.id).reverse());
  assert.deepEqual([...new Set(result.idMap.values())], ['row-0']);
});
