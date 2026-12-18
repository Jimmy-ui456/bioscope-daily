import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverPubmedAbstracts } from '../backend/abstract-recovery.mjs';
import { verifiedAbstractPmid } from '../dist/core.js';

const basePaper = (overrides = {}) => ({
  id: 'paper-1', collection: 'PubMed', source: 'MED', sourceId: '123', pmid: '123',
  doi: '10.1234/a', title: 'Book design.', abstract: '', readingScope: '仅题录',
  discoveredAt: '2026-12-17T00:00:00.000Z', topic: 'library science', custom: { keep: true },
  ...overrides,
});

const responseFor = (rows = [{
  source: 'MED', id: '123', pmid: '123', doi: '10.1234/a', title: 'Book design.', abstractText: 'A new abstract.',
}]) => ({ ok: true, json: async () => ({ hitCount: rows.length, resultList: { result: rows } }) });

test('只为符合条件的 PubMed 题录恢复唯一且身份完全匹配的摘要', async () => {
  const paper = basePaper();
  const original = structuredClone(paper);
  let requestedUrl;
  const result = await recoverPubmedAbstracts([paper], {
    now: new Date('2026-12-18T00:00:00.000Z'),
    fetchImpl: async url => { requestedUrl = new URL(url); return responseFor(); },
  });
  assert.equal(requestedUrl.hostname, 'www.ebi.ac.uk');
  assert.equal(result.requested, 1);
  assert.equal(result.recovered, 1);
  assert.equal(result.failed, false);
  assert.equal(result.papers[0].abstract, 'A new abstract.');
  assert.equal(result.papers[0].readingScope, '仅摘要');
  assert.equal(result.papers[0].abstractSource.provider, 'Europe PMC');
  assert.equal(verifiedAbstractPmid(result.papers[0]), '123');
  for (const changed of [{ abstract: 'Changed.' }, { title: 'Changed.' }, { sourceId: '888' },
    { pmid: '888' }, { doi: '10.1234/new' }, { collection: 'Europe PMC' }]) {
    assert.equal(verifiedAbstractPmid({ ...result.papers[0], ...changed }), null);
  }
  assert.equal(result.papers[0].title, original.title);
  assert.equal(result.papers[0].discoveredAt, original.discoveredAt);
  assert.equal(result.papers[0].topic, original.topic);
  assert.deepEqual(result.papers[0].custom, original.custom);
  assert.deepEqual(paper, original);
});

test('冲突、歧义、撤稿与空身份字段均不填充摘要', async () => {
  const candidates = [
    basePaper({ id: 'wrong-id', sourceId: '999', pmid: '999' }),
    basePaper({ id: 'wrong-doi', doi: '10.9999/x' }),
    basePaper({ id: 'wrong-title', title: 'Different title.' }),
    basePaper({ id: 'retracted', retracted: true }),
    basePaper({ id: 'empty-doi', doi: '' }),
    basePaper({ id: 'empty-title', title: '' }),
  ];
  const rows = [
    { source: 'MED', id: '123', doi: '10.1234/a', title: 'Book design.', abstractText: 'A new abstract.' },
    { source: 'MED', id: '999', pmid: '998', doi: '10.1234/a', title: 'Book design.', abstractText: 'Wrong PMID.' },
    { source: 'MED', id: '123', doi: '10.9999/x', title: 'Book design.', abstractText: 'Wrong DOI.' },
    { source: 'MED', id: '123', doi: '10.1234/a', title: 'Different title.', abstractText: 'Wrong title.' },
    { source: 'MED', id: '123', doi: '10.1234/a', title: 'Book design.', abstractText: 'Retracted.', isRetracted: true },
  ];
  const result = await recoverPubmedAbstracts(candidates, { fetchImpl: async () => responseFor(rows) });
  assert.equal(result.recovered, 0);
  assert.ok(result.papers.every(p => !p.abstract));

  const ambiguous = await recoverPubmedAbstracts([basePaper()], {
    fetchImpl: async () => responseFor([
      { source: 'MED', id: '123', pmid: '123', doi: '10.1234/a', title: 'Book design.', abstractText: 'One.' },
      { source: 'MED', id: '123', pmid: '123', doi: '10.1234/a', title: 'Book design.', abstractText: 'Two.' },
    ]),
  });
  assert.equal(ambiguous.recovered, 0);
  assert.equal(ambiguous.papers[0].abstract, '');
});

test('逐一核对源记录的标识、撤稿和版本状态，仅容许排版空格差异', async () => {
  const row = { id: '123', pmid: '123', source: 'MED', doi: '10.1234/A', title: 'Book design .', abstractText: 'A <i>new</i> abstract.' };
  const check = async changes => recoverPubmedAbstracts([basePaper()], {
    fetchImpl: async () => responseFor([{ ...row, ...changes }]),
  });
  assert.equal((await check({})).papers[0].abstract, 'A new abstract.');
  for (const changes of [{ id: '321' }, { pmid: '321' }, { pmid: undefined }, { source: 'PMC' }, { doi: '10.1234/b' },
    { title: 'Book design?' }, { title: 'Other book design.' }, { isRetracted: 'Y' }, { isRetraction: true },
    { pubTypeList: { pubType: ['Retracted Publication'] } }, { pubTypeList: { pubType: ['Preprint'] } }, { abstractText: ' ' }]) {
    assert.equal((await check(changes)).recovered, 0, JSON.stringify(changes));
  }
});

test('既存摘要不会覆盖，且不符合来源/完整 DOI/题录状态的记录不请求', async () => {
  const papers = [
    basePaper({ abstract: 'Keep me.' }),
    basePaper({ id: 'other-collection', collection: 'Reading list' }),
    basePaper({ id: 'other-source', source: 'OTHER' }),
    basePaper({ id: 'no-doi', doi: '10.1234' }),
    basePaper({ id: 'retracted-input', retracted: true }),
  ];
  let calls = 0;
  const result = await recoverPubmedAbstracts(papers, { fetchImpl: async () => { calls++; return responseFor(); } });
  assert.equal(calls, 0);
  assert.equal(result.requested, 0);
  assert.equal(result.papers[0].abstract, 'Keep me.');
});

test('网络失败不抛出异常并计入 failed', async () => {
  const result = await recoverPubmedAbstracts([basePaper()], {
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(result.requested, 1);
  assert.equal(result.recovered, 0);
  assert.equal(result.failed, true);
  assert.equal(result.papers[0].abstract, '');
});

test('每次最多单批 40 个公开 PMID，不提交题名或个人数据，坏响应保留原数组', async () => {
  const papers = Array.from({ length: 48 }, (_, i) => basePaper({ id: 'id-' + i, pmid: String(100 + i), sourceId: String(100 + i) }));
  for (const response of [{ ok: false }, { ok: true, json: async () => ({ hitCount: 1, resultList: { result: [] } }) },
    { ok: true, json: async () => ({ errCode: 503, resultList: { result: [] } }) }]) {
    let calls = 0, target, options;
    const result = await recoverPubmedAbstracts(papers, { fetchImpl: async (url, opts) => {
      calls++;
      target = new URL(url);
      options = opts;
      return response;
    } });
    assert.equal(calls, 1);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(target.searchParams.get('query'), 'SRC:MED AND (' + papers.slice(0, 40).map(p => 'EXT_ID:' + p.pmid).join(' OR ') + ')');
    assert.equal(result.requested, 40);
    assert.equal(result.failed, true);
    assert.strictEqual(result.papers, papers);
  }
});
