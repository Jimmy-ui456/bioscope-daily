import test from 'node:test';
import assert from 'node:assert/strict';
import { collectPubmedCitations } from '../backend/pubmed.mjs';
import { isValidPaper, reportCollectionLabel, TOPICS } from '../dist/core.js';

test('PubMed 补采按北京时间读取近期题录并保留可核对的实际来源', async () => {
  const requests = [];
  const row = { uid: '21', epubdate: '2026 Dec 10', pubdate: '2027 Jan', title: 'Fermentation study',
    fulljournalname: 'Example journal', authors: [{ name: 'J Doe' }], pubtype: ['Journal Article'], articleids: [] };
  const data = [
    { esearchresult: { count: '5', idlist: ['21', '22'] } },
    { result: { uids: ['21', '22'], 21: row, 22: { ...row, uid: '22', epubdate: '', pubdate: '2026 Dec' } } },
  ];
  const result = await collectPubmedCitations(TOPICS[1], {
    at: new Date('2026-12-11T06:00:00Z'), limit: 2, wait: async () => {},
    fetchImpl: async address => {
      requests.push(new URL(address));
      return { ok: true, json: async () => data[requests.length - 1] };
    },
  });
  assert.match(requests[0].searchParams.get('term'), /"metabolic engineering"\[Title\/Abstract\]/);
  assert.match(result.query, /2026\/12\/10.*2026\/12\/11/);
  assert.equal(requests[1].searchParams.get('id'), '21,22');
  assert.equal(result.hitCount, 5);
  assert.equal(result.truncated, true);
  assert.equal(result.papers.length, 1);
  assert.equal(result.papers[0].url, 'https://pubmed.ncbi.nlm.nih.gov/21/');
  assert.equal(result.papers[0].readingScope, '仅题录');
  assert.equal(isValidPaper(result.papers[0]), true);
  assert.equal(reportCollectionLabel({ origin: 'live', papers: result.papers }), 'PubMed');
});
