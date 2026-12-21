import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { bylineKey, catalogCitation, catalogIndex, catalogSearch, decodeBylines, decodeCatalog, needsBylines, unpackRow } from '../dist/library-catalog.js';
import pack from '../dist/catalog-pack.js';
import bylines from '../dist/catalog-authors.js';

const current = [
  { id: '1', title: 'Climate data', abstract: 'Testing', authors: 'Li J, García M.', journal: 'Metab Eng', publishedAt: '2023-12-31' },
  { id: '2', title: 'Climate data series', authors: 'Liu AJ; Marcel·lí', journal: 'Metab Eng Commun', publishedAt: '2024-03-12' },
  { id: '3', title: 'Photos', authors: 'Lee K; Li X', journal: 'Metabolic Engineering', publishedAt: '2024-01-01' },
  { id: '4', title: 'Statistics', authors: '作者信息未提供', journal: '期刊信息未提供' },
].map(row => ({ topics: [], abstract: '', ...row }));
const { records } = catalogIndex({ current });
const ids = filters => catalogSearch(records, filters).papers.map(r => r.paper.id).sort();

test('author and journal filters apply to one record, skip missing metadata and never contribute interest terms', () => {
  assert.deepEqual(ids({ author: 'LI' }), ['1', '3']);
  assert.deepEqual(ids({ author: 'J Garcia' }), []);
  assert.deepEqual(ids({ author: 'Garcia M', journal: 'Metabolic Engineering', query: 'test' }), ['1']);
  assert.deepEqual(ids({ author: '信息' }), []);
  assert.deepEqual(ids({ journal: '信息' }), []);
  assert.deepEqual(ids({ journal: 'Metab. Eng.' }), ['1', '3']);
  assert.deepEqual(ids({ journal: 'Metab Eng Commun' }), ['2']);
  assert.deepEqual(ids({ query: 'Garcia' }), []);
  assert.deepEqual(ids({ query: 'AUTH:Li AND 期刊："Metab Eng"', within: 'Photos' }), ['3']);
  assert.deepEqual(ids({ query: '作者：Garcia OR (AU:Liu AND JOURNAL:Commun)' }), ['1', '2']);
  assert.deepEqual(ids({ query: '"AUTH:Li"' }), []);
  assert.equal(catalogSearch(records, { query: 'AUTH:Li' }).evidence.size, 0);
  const hits = catalogSearch(records, { query: 'AUTH:Li AND Climate' });
  assert.deepEqual(hits.matchedTerms(hits.papers[0]), ['climate']);
  assert.deepEqual(ids({ query: 'TEST', author: 'Li', titleOnly: true }), []);
  assert.deepEqual(ids({ author: 'Li', abstracts: true }), ['1']);
});

test('four-digit publication ranges are inclusive, optional and checked before showing results', () => {
  assert.deepEqual(ids({ fromYear: 2023, toYear: '2024' }), ['1', '2', '3']);
  assert.deepEqual(ids({ fromYear: '2024', journal: 'Metab Eng' }), ['3']);
  assert.deepEqual(ids({ toYear: 2023 }), ['1']);
  assert.deepEqual(ids({ fromYear: 2023, toYear: 2023 }), ['1']);
  for (const options of [{ fromYear: '999' }, { toYear: 0 }, { fromYear: 2025, toYear: 2024 },
    { query: 'AUTH:' }, { query: '作者：""' }, { within: 'JOURNAL:"Name' }, { author: '.' }, { journal: 'a'.repeat(161) }]) {
    const result = catalogSearch(records, options);
    assert.ok(result.error, JSON.stringify(options));
    assert.deepEqual(result.papers, []);
  }
});

test('regular queries do not need the optional author file', () => {
  for (const f of [{}, { query: 'author' }, { query: '"AUTH:Li"' }, { within: 'JOURNAL:Cell' }, { journal: 'Nature' }]) {
    assert.equal(needsBylines(f), false);
  }
  for (const f of [{ author: 'Li' }, { query: 'A AND (作者：Li OR AU:Lee)' }, { within: 'Author: Díaz' }, { query: 'x+AUTH:Li' }]) {
    assert.equal(needsBylines(f), true);
  }
});

test('optional bylines bind to exact catalog IDs and fail closed on corrupt or stale input', async () => {
  const rows = [['First', '10.1234/1', '12345'], ['Second', '10.1234/2', '']];
  const encode = entries => gzipSync(JSON.stringify(entries)).toString('base64');
  const valid = rows.map((r, i) => [bylineKey(r), i ? 'García M.' : '']);
  assert.deepEqual(await decodeBylines(encode(valid), rows), ['', 'García M.']);
  for (const payload of ['bad', encode(valid.slice(1)), encode([...valid].reverse()), encode([valid[0], [valid[1][0], '<b>']]),
    encode([valid[0], [valid[1][0], 'abc@example.org']]), encode([valid[0], [valid[1][0], 'a'.repeat(6001)]])]) {
    await assert.rejects(decodeBylines(payload, rows));
  }
});

test('the released author pack covers all five sources and remains aligned after sorting and deduplication', async () => {
  const rows = await decodeCatalog(pack);
  const authors = await decodeBylines(bylines, rows);
  assert.ok(authors.filter(Boolean).length >= 45_000);
  assert.equal(new Set(rows.filter((row, i) => authors[i]).map(row => row[6])).size, 5);
  assert.equal(typeof [rows[0]].map(unpackRow)[0].authors, 'string');
  const group = rows.slice(0, 40);
  const { records: filtered } = catalogIndex({ current: [{ ...current[0], title: group[1][0] }], rows: group, bylines: authors });
  assert.equal(filtered.length, group.length);
  for (const row of filtered.filter(r => r.section === 'archive')) {
    assert.equal(row.paper.title, group[row.archivePosition][0]);
    assert.equal(catalogCitation(row.paper).authors, authors[row.archivePosition]);
  }
});
