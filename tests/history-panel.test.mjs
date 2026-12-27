import assert from 'node:assert/strict';
import test from 'node:test';
import { historyPanel } from '../dist/history-panel.js';

const row = title => ({ paper: { title, pmid: '123456', source: 'MED', sourceId: '123456', publishedAt: '2001-10-03',
  year: '2001', journal: 'Test journal', provider: 'europepmc' }, section: 'archive' });
function panel(open, download = () => {}, current = () => []) {
  return historyPanel({ edition: { size: 1000, through: '2026-12-26', manifest: {} },
    open, download, current, esc: s => s.replaceAll('<', '&lt;'), render() {}, remote: () => false, notify() {},
    card: r => '<article>' + r.paper.title + '</article>' });
}

test('an exact current identifier works offline with original metadata and the same journal and year limits', async () => {
  const paper = { ...row('Fresh article').paper, id: 'epmc:MED:123456', collection: 'Europe PMC',
    doi: '10.1234/abc', pmcid: 'PMC987654', url: 'https://pubmed.ncbi.nlm.nih.gov/123456/',
    authors: 'Taylor B', abstract: 'Private export sentinel' };
  let calls = 0, current = [paper];
  const files = [];
  const ui = panel(async () => { calls++; throw Error('offline'); }, f => files.push(f), () => current);
  for (const query of ['PMID:123456', '123456', 'pmc987654', 'https://doi.org/10.1234/ABC']) {
    await ui.run({ query, fromYear: '2001', toYear: '2001', journal: 'test', titleOnly: true });
    assert.match(ui.markup(), /近期库/);
    assert.match(ui.markup(), /Fresh article/);
    assert.doesNotMatch(ui.markup(), /继续查找|不含署名/);
  }
  assert.equal(calls, 0);
  await ui.exportRows('ris');
  const ris = await files[0].text();
  assert.match(ris, /10\.1234\/abc/);
  assert.match(ris, /Taylor/);
  assert.doesNotMatch(ris, /Private export sentinel/);
  for (const extra of [{ fromYear: '2002' }, { toYear: '2000' }, { journal: 'Different' }, { within: 'unrelated' }]) {
    await ui.run({ query: '123456', ...extra });
    assert.doesNotMatch(ui.markup(), /Fresh article/);
  }
  assert.equal(calls, 4);
  current = [paper, { ...paper, pmid: '123457', sourceId: '123457', id: 'epmc:MED:123457' }];
  await ui.run({ query: '10.1234/abc' });
  assert.equal(calls, 5);
  assert.doesNotMatch(ui.markup(), /Fresh article/);
  current = [{ ...paper, sourceId: '654321' }];
  await ui.run({ query: 'PMID:123456' });
  assert.doesNotMatch(ui.markup(), /Fresh article/);
  assert.equal(calls, 6);
  current = [{ ...paper, isRetraction: true }];
  await ui.run({ query: '123456' });
  assert.doesNotMatch(ui.markup(), /Fresh article|history-ris/);
  assert.match(ui.markup(), /撤稿/);
  assert.equal(calls, 6);
});

test('switching catalogs keeps unsupported filters visible and clears stale results for blank input', async () => {
  const queries = [];
  const ui = panel(async () => ({ size: 1000, search: async input => {
    queries.push(input);
    return { next: async () => ({ results: [row('Earlier article')], more: true }) };
  } }));
  await ui.enter({ query: 'journal', author: 'Li', titleOnly: true, abstracts: true });
  assert.deepEqual(queries, [{ query: 'journal', titleOnly: true }]);
  assert.match(ui.markup(), /仅在综合检索中生效/);
  assert.match(ui.markup(), /name="titleOnly" checked/);
  assert.match(ui.markup(), /当前结果 · journal · 仅查题名/);
  ui.draft({ query: 'amended', within: '2017' }, false);
  assert.deepEqual(ui.fields, { query: 'amended', within: '2017', author: 'Li', titleOnly: false, abstracts: true });
  await ui.enter({ query: '', within: '', journal: 'Nature' });
  assert.equal(queries.length, 1);
  assert.doesNotMatch(ui.markup(), /Earlier article|继续查找|已显示|仅在综合检索中生效/);
  assert.match(ui.markup(), /value="Nature"/);
  assert.equal(ui.fields.author, '');
});

test('query validation happens before requesting any data and drafts stay local', async () => {
  let calls = 0;
  const ui = panel(async () => { calls++; throw Error('offline'); });
  ui.draft({ query: '<input>' }, true);
  assert.match(ui.markup(), /&lt;input>/);
  await ui.run({ query: 'AI OR DNA' });
  assert.match(ui.markup(), /复杂逻辑/);
  assert.equal(calls, 0);
  await ui.run({ query: 'DNA' });
  assert.equal(calls, 1);
  assert.match(ui.markup(), /重试/);
  await ui.retry();
  assert.equal(calls, 2);
});

test('one continuation can reach ten while data saver and later pages keep their previous limit', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  for (const saveData of [false, true]) {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData } } });
    const limits = [];
    const ui = panel(async () => ({ size: 1000, search: async () => ({
      async next(limit, budget) {
        limits.push(limit);
        assert.equal(budget, 9);
        return { results: Array.from({ length: limit }, (_, i) => row('Paper ' + limits.length + '-' + i)), more: true };
      },
    }) }));
    await ui.run({ query: 'survey' });
    assert.deepEqual(limits, [3]);
    await ui.run();
    assert.equal(ui.markup().split('<article>').length - 1, saveData ? 9 : 10);
    await ui.run();
    assert.deepEqual(limits, [3, saveData ? 6 : 7, 6]);
  }
});

test('keep verified results through a partial response and export displayed records only', async () => {
  const saved = [];
  let n = 0;
  const ui = panel(async () => ({ size: 1000, search: async () => ({
    async next(limit) {
      assert.equal(limit, n ? 6 : 3);
      return ++n === 1 ? { results: [row('Earlier article')], more: true, error: Error('failed') }
        : { results: [row('Second article')], more: false };
    },
  }) }), file => saved.push(file));
  await ui.run({ query: 'private phrase never exported' });
  assert.match(ui.markup(), /已保留 1 条/);
  assert.match(ui.markup(), /Earlier article/);
  await ui.exportRows('ris');
  assert.match(await saved[0].text(), /Earlier article/);
  assert.doesNotMatch(await saved[0].text(), /Second article|private phrase/);
  await ui.retry();
  assert.match(ui.markup(), /共找到 2 条/);
  assert.doesNotMatch(ui.markup(), /重试/);
  assert.equal(ui.markup().split('Earlier article').length, 2);
});

test('a superseded response cannot replace a newer search', async () => {
  const pending = Promise.withResolvers();
  const started = Promise.withResolvers();
  const ui = panel(async () => ({ size: 1000, search: async ({ query }) => ({
    async next() {
      if (query === 'first') { started.resolve(); await pending.promise; }
      return { results: [row(query)], more: false };
    },
  }) }));
  const one = ui.run({ query: 'first' });
  await started.promise;
  await ui.run({ query: 'second' });
  pending.resolve();
  await one;
  assert.match(ui.markup(), /<article>second/);
  assert.doesNotMatch(ui.markup(), /first/);
});
