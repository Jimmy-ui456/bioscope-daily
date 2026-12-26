import assert from 'node:assert/strict';
import test from 'node:test';
import { historyPanel } from '../dist/history-panel.js';

const row = title => ({ paper: { title, pmid: '123456', source: 'MED', sourceId: '123456', publishedAt: '2001-10-03',
  year: '2001', journal: 'Test journal', provider: 'europepmc' }, section: 'archive' });
function panel(open, download = () => {}) {
  return historyPanel({ edition: { size: 1000, through: '2026-12-26', manifest: {} },
    open, download, esc: s => s.replaceAll('<', '&lt;'), render() {}, remote: () => false, notify() {},
    card: r => '<article>' + r.paper.title + '</article>' });
}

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
