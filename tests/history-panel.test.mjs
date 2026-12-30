import assert from 'node:assert/strict';
import test from 'node:test';
import { historyPanel } from '../dist/history-panel.js';

const row = title => ({ paper: { title, pmid: '123456', source: 'MED', sourceId: '123456', publishedAt: '2001-10-03',
  year: '2001', journal: 'Test journal', provider: 'europepmc' }, section: 'archive' });
function panel(open, download = () => {}, current = () => [], options = {}) {
  return historyPanel({ edition: { size: 1000, through: '2026-12-26', manifest: {} },
    open, download, current, esc: s => s.replaceAll('<', '&lt;'), render() {}, remote: () => false, notify() {},
    card: r => '<article>' + r.paper.title + '</article>', ...options });
}

const older = { ...row('Older article').paper, id: 'doi:10.1234/older', collection: 'Europe PMC',
  doi: '10.1234/older', pmcid: 'PMC5678', url: 'https://pubmed.ncbi.nlm.nih.gov/123456/',
  authors: 'García É, Lee R', abstract: 'Never exported' };
function emptyIndex(visit = () => {}, more = false) {
  return async () => ({ size: 1000, async search() {
    visit();
    return { async next() { return { results: [], more }; } };
  } });
}

test('主题空结果只为单个明确词组提供手动快搜，不自动读取索引', () => {
  let opened = 0;
  const view = panel(emptyIndex(() => opened++));
  const one = phrase => [{ phrases: [phrase] }];
  for (const query of ['D-泛醇', 'dexpanthenol', 'D-泛醇 大肠杆菌', 'gut microbiota']) {
    assert.deepEqual(view.topicLookup(one(query)), { query });
  }
  assert.deepEqual(view.topicLookup(one('肠道菌群 机器学习')), { query: '肠道菌群', within: '机器学习' });
  for (const topics of [[], [...one('D-泛醇'), ...one('泛醇')], [{ phrases: ['D-泛醇', '泛醇'] }],
    one('A OR B'), one('12345678'), one('PMID: 12345678'), one('10.1234/test'), one('不在词表里的词组')]) {
    assert.equal(view.topicLookup(topics), null);
  }
  assert.equal(opened, 0);
  assert.equal(view.fields.query, undefined);
});

test('主题快搜不替换未提交的快搜词、限定词与筛选条件', async () => {
  const view = panel(emptyIndex());
  const topics = [{ phrases: ['D-泛醇'] }];
  await view.enter({ query: 'gut microbiota' });
  assert.deepEqual(view.topicLookup(topics), { query: 'D-泛醇' });
  for (const change of [{ query: '' }, { within: 'study' }, { journal: 'Journal' },
    { fromYear: '2001' }, { toYear: '2019' }, { titleOnly: true }]) {
    view.draft({ query: 'gut microbiota', ...change }, true);
    const prior = view.fields;
    assert.equal(view.topicLookup(topics), null);
    assert.deepEqual(view.fields, prior);
  }
});

function freshPaper(n) {
  const pmid = String(810000 + n);
  return { ...older, pmid, sourceId: pmid, pmcid: '', id: 'epmc:MED:' + pmid, doi: '10.1234/item-' + n,
    url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/', title: 'Gut microbiota study ' + n };
}

const priorEdition = {
  size: 1000, through: '2026-12-26', manifest: { hash: '1'.repeat(64) },
  earlierFirst: { base: '1'.repeat(64), ids: ['123456', 'PMC5678', '10.1234/older'] },
};
function priorPanel(readEarlier, options = {}) {
  const events = [];
  const ui = panel(emptyIndex(() => events.push('archive')), undefined, undefined, {
    edition: priorEdition, readEarlier: async () => { events.push('prior'); return readEarlier(); },
    ...options,
  });
  return { ui, events };
}

test('earlier routing still needs the actual paper and preserves current priority, filters and notices', async () => {
  for (const query of priorEdition.earlierFirst.ids) {
    const { ui, events } = priorPanel(() => [older]);
    await ui.run({ query });
    assert.deepEqual(events, ['prior']);
    assert.match(ui.markup(), /Older article/);
    assert.match(ui.markup(), /往期库 · 编号精确匹配/);
    const current = priorPanel(() => [older], { current: () => [{ ...older, title: 'Newest article' }] });
    await current.ui.run({ query });
    assert.deepEqual(current.events, []);
    assert.match(current.ui.markup(), /Newest article/);
  }
  const hidden = priorPanel(() => [{ ...older, isRetraction: true }]);
  await hidden.ui.run({ query: '123456' });
  assert.match(hidden.ui.markup(), /撤稿标记/);
  assert.doesNotMatch(hidden.ui.markup(), /Older article/);
  for (const limits of [{ fromYear: '2002' }, { journal: 'Another journal' }]) {
    const { ui, events } = priorPanel(() => [older]);
    await ui.run({ query: '123456', ...limits });
    assert.doesNotMatch(ui.markup(), /Older article/);
    assert.deepEqual(events.slice(0, 2), ['prior', 'archive']);
  }
});

test('stale hints, absent or ambiguous earlier records, and private readers retain the normal search', async () => {
  for (const options of [
    { edition: { ...priorEdition, manifest: { hash: '2'.repeat(64) } } },
    { edition: { ...priorEdition, earlierFirst: undefined } },
    { currentStatus: () => 'local' }, { currentStatus: () => 'unavailable' },
  ]) {
    const { ui, events } = priorPanel(() => [older], options);
    await ui.run({ query: '123456' });
    assert.deepEqual(events, ['archive', 'prior']);
  }
  for (const earlier of [[], [older, { ...older, title: 'Another publication' }]]) {
    const { ui, events } = priorPanel(() => earlier);
    await ui.run({ query: '123456' });
    assert.deepEqual(events.slice(0, 2), ['prior', 'archive']);
    assert.doesNotMatch(ui.markup(), /Older article|Another publication/);
  }
  const other = priorPanel(() => [older]);
  await other.ui.run({ query: '123457' });
  assert.deepEqual(other.events, ['archive', 'prior']);
});

test('shared earlier lookups use one download, retain order, collapse aliases and retry after failure', async () => {
  let attempt = 0;
  const { ui, events } = priorPanel(() => ++attempt === 1 ? null : [older]);
  await ui.run({ query: 'PMC5678 123456 10.1234/older' }, true);
  assert.match(ui.markup(), /未完成，请重试/);
  assert.deepEqual(events, ['prior']);
  await ui.retry();
  assert.match(ui.markup(), /第 2 个同第 1 个，第 3 个同第 1 个/);
  assert.deepEqual(events, ['prior', 'prior']);
  assert.equal((ui.markup().match(/<article>/g) || []).length, 1);
});

test('an earlier-first answer cannot replace a later query, an edited form or a newly current paper', async () => {
  for (const action of ['replace', 'edit', 'current', 'stop']) {
    let release, now = [];
    const { ui, events } = priorPanel(() => new Promise(r => { release = r; }), { current: () => now });
    const pending = ui.run({ query: '123456' });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(events, ['prior']);
    if (action === 'replace') await ui.run({ query: 'another topic' });
    if (action === 'edit') ui.draft({ query: '123456', journal: 'New' });
    if (action === 'current') now = [{ ...older, title: 'Now available' }];
    if (action === 'stop') ui.stop();
    release([older]);
    await pending;
    assert.doesNotMatch(ui.markup(), /Older article/);
    if (action === 'current') assert.match(ui.markup(), /Now available/);
    if (action === 'edit') assert.match(ui.markup(), /检索条件已修改/);
  }
});

test('a failed earlier-first read permits a deliberate retry and data saver keeps the existing path', async t => {
  let attempt = 0;
  const { ui, events } = priorPanel(() => ++attempt === 1 ? null : [older]);
  await ui.run({ query: '123456' });
  assert.match(ui.markup(), /重试/);
  await ui.retry();
  assert.deepEqual(events, ['prior', 'prior']);
  assert.match(ui.markup(), /Older article/);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData: true } } });
  const data = priorPanel(() => [older]);
  await data.ui.run({ query: '123456' });
  assert.deepEqual(data.events, ['archive']);
  assert.match(data.ui.markup(), /核对往期编号/);
  await data.ui.run();
  assert.deepEqual(data.events, ['archive', 'prior']);
});

const pmcLookup = { query: 'PMC8420' };
const located = { ...row('Located citation'), mappedPmc: 'PMC8420', pmcDate: '2026-12-28' };
function mappedPanel(resolvePmc, options = {}, onSearch = () => {}) {
  return panel(async (manifest, settings) => {
    assert.equal(settings.pmcGuide.hash, 'guide');
    return { ...await emptyIndex(onSearch)(), resolvePmc };
  }, undefined, undefined, {
    edition: { size: 1000, through: '2026-12-26', manifest: {}, pmcGuide: { hash: 'guide' } },
    readEarlier: async () => [], ...options,
  });
}

test('a missed PMC ID consults the guide after the earlier list and works again with warm caches', async () => {
  const steps = [];
  let cached;
  const ui = mappedPanel(async plan => {
    assert.equal(plan.clauses[0].id.value, 'PMC8420');
    steps.push('guide');
    return located;
  }, { earlier: () => cached, readEarlier: async () => { steps.push('earlier'); return cached = []; } },
  () => steps.push('archive'));
  await ui.run(pmcLookup);
  assert.match(ui.markup(), /Located citation/);
  assert.match(ui.markup(), /NCBI/);
  await ui.run(pmcLookup);
  assert.match(ui.markup(), /Located citation/);
  assert.deepEqual(steps, ['archive', 'earlier', 'guide', 'archive', 'guide']);
  await ui.run({ query: '123456' });
  await ui.run({ query: '10.1234/xyz' });
  await ui.run({ query: 'gut' });
  await ui.run({ query: 'PMC8420', within: 'study' });
  assert.equal(steps.filter(s => s === 'guide').length, 2);
});

test('unavailable, private or ambiguous sources cannot establish a new PMC identity', async () => {
  for (const status of ['local', 'unavailable']) {
    let calls = 0;
    const ui = mappedPanel(async () => { calls++; return located; }, { currentStatus: () => status });
    await ui.run(pmcLookup);
    assert.match(ui.markup(), /未查公开主库|未能核对主库/);
    assert.doesNotMatch(ui.markup(), /Located citation|未找到匹配/);
    await ui.run({ query: 'PMC8420 123456' }, true);
    assert.doesNotMatch(ui.markup(), /Located citation/);
    assert.equal(calls, 0);
  }
  for (const papers of [
    [1, 2].map(n => ({ ...freshPaper(n), pmcid: 'PMC8420' })),
    [{ ...older, isRetraction: true }],
    [{ ...older, pmcid: 'PMC888' }],
  ]) {
    const ui = mappedPanel(async () => located, { earlier: () => papers });
    await ui.run(pmcLookup);
    assert.doesNotMatch(ui.markup(), /Located citation|未找到匹配/);
    await ui.run({ query: 'PMC8420 982435' }, true);
    assert.doesNotMatch(ui.markup(), /Located citation/);
  }
});

test('a failed PMC guide retries in isolation, and stale answers cannot replace the next query', async () => {
  let tries = 0, searches = 0, finish;
  const ui = mappedPanel(async () => {
    if (++tries === 1) throw Error('unavailable');
    if (tries === 2) return located;
    return new Promise(resolve => { finish = resolve; });
  }, {}, () => searches++);
  await ui.run(pmcLookup);
  assert.match(ui.markup(), /重试/);
  assert.doesNotMatch(ui.markup(), /Located citation|未找到匹配/);
  await ui.retry();
  assert.equal(searches, 1);
  assert.match(ui.markup(), /Located citation/);
  const slow = ui.run(pmcLookup);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof finish, 'function');
  await ui.run({ query: 'another' });
  finish(located);
  await slow;
  assert.doesNotMatch(ui.markup(), /Located citation|编号对照/);
});

test('PMC guide respects edits and only reloads a missing public list on explicit retry', async () => {
  let state = 'unavailable', reads = 0, finish;
  const ui = mappedPanel(async () => new Promise(resolve => { finish = resolve; }), {
    currentStatus: () => state, reloadCurrent: async () => { reads++; state = 'ready'; },
  });
  await ui.run(pmcLookup);
  assert.equal(reads, 0);
  assert.match(ui.markup(), /重试/);
  const pending = ui.retry();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads, 1);
  ui.draft({ ...pmcLookup, toYear: '1999' });
  finish(located);
  await pending;
  assert.doesNotMatch(ui.markup(), /Located citation/);
  assert.match(ui.markup(), /检索条件已修改/);
});

test('a mapped PMC number and its original PMID collapse to one cited source in either input order', async () => {
  const { mappedPmc, pmcDate, ...original } = located;
  const ui = mappedPanel(async () => located, {
    card: r => '<article>' + r.paper.title + ' ' + r.mappedPmc + '</article>',
    open: async () => ({ size: 1000, resolvePmc: async () => located, async search({ query }) {
      return { async next() { return { results: query === '123456' ? [original] : [], more: false }; } };
    } }),
  });
  for (const query of ['123456 PMC8420', 'PMC8420 123456']) {
    await ui.run({ query }, true);
    assert.match(ui.markup(), /同第 1 个/);
    assert.match(ui.markup(), /<article>Located citation PMC8420<\/article>/);
    assert.equal(ui.listedPapers().length, 0);
  }
});

test('data saver requests permission to consult the PMC guide even with a cached earlier list', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData: true } } });
  let reads = 0;
  const ui = mappedPanel(async () => { reads++; return located; }, { earlier: () => [] });
  await ui.run({ query: 'PMC8420 982435' }, true);
  assert.equal(reads, 0);
  assert.match(ui.markup(), /未查编号对照，请单查/);
  await ui.run(pmcLookup);
  assert.equal(reads, 0);
  assert.match(ui.markup(), /核对 PMC 编号/);
  await ui.run();
  assert.equal(reads, 1);
  assert.match(ui.markup(), /Located citation/);
});

test('a separate lookup is opt-in, bounded, and never changes ordinary filters or DOI punctuation', async () => {
  const requested = [];
  const ui = panel(async () => ({ size: 1000, async search({ query }) {
    requested.push(query);
    return { async next() { return { results: [] }; } };
  } }));
  const pair = 'PMID: 123456   https://doi.org/10.1234/old;2,x';
  ui.draft({ query: pair });
  assert.match(ui.markup(), /分开查 2 个编号/);
  assert.match(ui.identifierAction(), /id="history-separate"/);
  await ui.run({ query: pair }, true);
  assert.deepEqual(requested, ['PMID:123456', 'https://doi.org/10.1234/old;2,x']);
  const input = { query: '123456 810001' };
  await ui.run(input);
  assert.equal(requested.at(-1), input.query);
  assert.match(ui.markup(), /请点「分开查」/);
  for (const fields of [
    ...['123456', '2020 810001', '123456 810001 810002 810003', '123456,810001', '123456 AND 810001',
      '123456 810001 something', '"123456 810001"', '2020:123 810001', '123456 D-泛醇', '0 123456',
      '123456 https://elsewhere.invalid/12345/', '123456 10.1234/old 10.1234/' + 'x'.repeat(512),
      '123456 10.1234/old,10.1234/new'].map(query => ({ query })),
    ...['within', 'titleOnly', 'fromYear', 'toYear', 'journal'].map(k => ({ ...input, [k]: '2001' })),
  ]) {
    ui.draft(fields);
    assert.equal(ui.identifierAction(), '', JSON.stringify(fields));
    assert.doesNotMatch(ui.markup(), /id="history-separate"/);
  }
  ui.draft({ query: 'PMID:1\nPMC5678 10.1234/older' });
  assert.match(ui.identifierAction(), /分开查 3 个编号/);
});

test('quick export rechecks only displayed history citations and counts only their verified bylines', async () => {
  const files = [], messages = [], older = row('Older example'), newer = freshPaper(2);
  let ready = false;
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [older], more: false }; } };
  } }), blob => files.push(blob), () => [newer], {
    historyByline(paper) {
      assert.equal(paper, older.paper);
      return ready ? 'Lee J, Taylor ABCDE.' : '';
    },
    notify: message => messages.push(message),
  });
  await ui.run({ query: '123456 810002' }, true);
  assert.match(ui.markup(), /历史题录不含署名/);
  await ui.exportRows('ris');
  assert.doesNotMatch(await files[0].text(), /Taylor/);
  ready = true;
  assert.match(ui.exportLabel(), /历史题录.*署名 1\/1/);
  assert.match(ui.markup(), /历史题录.*署名 1\/1/);
  await ui.exportRows('ris');
  await ui.exportRows('csv');
  const ris = await files[1].text();
  assert.match(ris, /AU  - Lee,J\r?\nAU  - Taylor,ABCDE\./);
  assert.match(ris, /AU  - García,É/);
  assert.match(await files[2].text(), /"Lee J, Taylor ABCDE\."/);
  assert.match(messages.at(-1), /1 条.*署名/);
  assert.equal(older.paper.authors, undefined);
  ready = false;
  assert.doesNotMatch(ui.exportLabel(), /1\/1/);
  await ui.exportRows('csv');
  assert.doesNotMatch(await files[3].text(), /Taylor/);
});

test('ordinary history exports keep missing names empty and never attach them to recent cards', async () => {
  const files = [], one = row('Older study'), two = row('Another study');
  Object.assign(two.paper, { sourceId: '987654', pmid: '987654' });
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [one, two], more: false }; } };
  } }), file => files.push(file), () => [freshPaper(1)], {
    historyByline: paper => paper.pmid === '123456' ? 'Taylor RT.' : '',
  });
  await ui.run({ query: 'study' });
  assert.match(ui.exportLabel(), /署名 1\/2/);
  await ui.exportRows('ris');
  assert.equal(((await files[0].text()).match(/AU  - Taylor/g) || []).length, 1);
  ui.showRecent(true);
  assert.doesNotMatch(ui.exportLabel(), /1\/2|历史题录/);
  await ui.exportRows('ris');
  assert.doesNotMatch(await files[1].text(), /Taylor/);
});

test('direct group entry checks each ID in order without preparing an unrelated phrase search', async () => {
  const [a, b, c] = [1, 2, 3].map(freshPaper);
  let requests = 0;
  const ui = panel(async () => { requests++; return emptyIndex()(); }, undefined, () => [a, b], { earlier: () => [c] });
  const query = '810003 810001 810002';
  assert.equal(ui.prepare({ query, within: '', identifiers: true, quick: true }), false);
  assert.equal(requests, 0);
  await ui.enter({ query, within: '' }, true);
  assert.equal(requests, 0);
  assert.deepEqual(ui.listedPapers(), [c, a, b]);
  assert.match(ui.markup(), /3 个编号 · 3 条题录/);
  await ui.enter({ query: '810001 999999 810003' }, true);
  assert.deepEqual(ui.listedPapers(), []);
  assert.match(ui.markup(), /3 个编号 · 2 条题录/);
  await ui.enter({ query, within: 'study' }, true);
  assert.deepEqual(ui.listedPapers(), []);
  assert.match(ui.markup(), /清空其他筛选条件/);
  await ui.enter({ query });
  assert.deepEqual(ui.listedPapers(), []);
});

test('the opening group settles after its last necessary lookup on success, failure or cancellation', async () => {
  for (const outcome of ['found', 'missing', 'cancelled']) {
    const started = Promise.withResolvers(), previous = Promise.withResolvers();
    const a = freshPaper(1), b = freshPaper(2);
    const ui = panel(emptyIndex(), undefined, () => [a], {
      readEarlier() { started.resolve(); return previous.promise; },
    });
    let finished = false;
    const task = ui.enter({ query: '810001 810002' }, true).then(() => { finished = true; });
    await started.promise;
    assert.equal(finished, false);
    assert.deepEqual(ui.listedPapers(), []);
    if (outcome === 'cancelled') {
      ui.stop();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(finished, true);
    }
    previous.resolve(outcome === 'missing' ? null : [b]);
    await task;
    assert.equal(finished, true);
    assert.deepEqual(ui.listedPapers(), outcome === 'found' ? [a, b] : []);
    if (outcome === 'missing') assert.match(ui.markup(), /未完成/);
    if (outcome === 'cancelled') assert.match(ui.markup(), /检索已停止/);
  }
});

test('a missing live snapshot leaves group misses unverified until a successful explicit retry', async () => {
  const [a, b, c] = [1, 2, 3].map(freshPaper);
  let ready = false, tries = 0;
  const ui = panel(emptyIndex(), undefined, () => ready ? [b] : [], {
    earlier: () => [a, c], currentStatus: () => ready ? 'ready' : 'unavailable',
    reloadCurrent: async () => { ready = ++tries === 2; },
  });
  await ui.enter({ query: '810001 810002 810003' }, true);
  assert.equal(tries, 0);
  assert.deepEqual(ui.listedPapers(), []);
  assert.match(ui.markup(), /<article>Gut microbiota study 1<\/article>[\s\S]*<article>Gut microbiota study 3<\/article>/);
  assert.match(ui.markup(), /第 2 个未能核对主库/);
  assert.doesNotMatch(ui.markup(), /未找到/);
  assert.match(ui.markup(), /data-compare-group[^>]* hidden/);
  assert.match(ui.markup(), /history-retry/);
  await ui.retry();
  assert.equal(tries, 1);
  assert.deepEqual(ui.listedPapers(), []);
  assert.match(ui.markup(), /<article>Gut microbiota study 1<\/article>[\s\S]*<article>Gut microbiota study 3<\/article>/);
  assert.match(ui.markup(), /未能核对主库/);
  await ui.retry();
  assert.equal(tries, 2);
  assert.deepEqual(ui.listedPapers(), [a, b, c]);
  assert.doesNotMatch(ui.markup(), /未能核对主库|history-retry/);
  await ui.run({ query: '810001 810002 810004' }, true);
  assert.match(ui.markup(), /第 3 个未找到/);
  assert.equal(tries, 2);
});

test('private or pinned local data is never refreshed from a public lookup', async () => {
  let reloads = 0;
  const ui = panel(emptyIndex(), undefined, () => [], {
    earlier: () => [], currentStatus: () => 'local', reloadCurrent: () => { reloads++; },
  });
  await ui.enter({ query: '810001 810002' }, true);
  assert.match(ui.markup(), /未查公开主库/);
  assert.doesNotMatch(ui.markup(), /未找到|history-retry/);
  await ui.retry();
  assert.equal(reloads, 0);
});

test('leaving while retrying the main snapshot cancels the pending group', async () => {
  let finish, calls = 0;
  const ui = panel(emptyIndex(() => calls++), undefined, () => [], {
    earlier: () => [], currentStatus: () => 'unavailable',
    reloadCurrent: () => new Promise(resolve => { finish = resolve; }),
  });
  await ui.run({ query: '810001 810002' }, true);
  const before = calls;
  const pending = ui.retry();
  await ui.enter({ query: '' });
  finish();
  await pending;
  assert.equal(calls, before);
  assert.doesNotMatch(ui.markup(), /个编号 ·|正在分开核对|未能核对主库/);
});

test('a public group and its retry cannot substitute a personal import for an unavailable source', async () => {
  const [a, b] = [1, 2].map(freshPaper);
  const fields = { query: '810001 810002' };
  const ui = panel(async () => { throw Error('offline'); }, undefined, fromLink => fromLink ? [] : [a, b]);
  await ui.enter(fields, true);
  assert.deepEqual(ui.listedPapers(), []);
  assert.match(ui.markup(), /未完成/);
  await ui.retry();
  assert.deepEqual(ui.listedPapers(), []);
  assert.doesNotMatch(ui.markup(), /data-compare-group/);
  await ui.run(fields, true);
  assert.deepEqual(ui.listedPapers(), [a, b]);
});

test('only the full submitted list of current and earlier papers can start a group comparison', async () => {
  const [a, b, c] = [1, 2, 3].map(freshPaper);
  const ui = panel(emptyIndex(), undefined, () => [a, b], { earlier: () => [c] });
  const input = { query: '810003 810001 810002' };
  await ui.run(input, true);
  assert.deepEqual(ui.listedPapers(), [c, a, b]);
  assert.match(ui.markup(), /data-compare-group/);
  for (const changed of [{ query: '810003 810002' }, { titleOnly: true }, { within: 'study' }, { fromYear: '2001' }]) {
    ui.draft({ ...input, ...changed });
    assert.deepEqual(ui.listedPapers(), []);
  }
  ui.draft(input);
  assert.deepEqual(ui.listedPapers(), [c, a, b]);
  await ui.run({ query: '810002 810001' }, true);
  assert.deepEqual(ui.listedPapers(), [b, a]);
  for (const query of ['810003 810001 999999', '810003 810001 810001']) {
    await ui.run({ query }, true);
    assert.deepEqual(ui.listedPapers(), []);
  }
  await ui.run({ query: '810002 810001' });
  assert.deepEqual(ui.listedPapers(), []);
  const mix = panel(async () => ({ size: 1000, async search() {
    return { next: async () => ({ results: [row('Archive paper')] }) };
  } }), undefined, () => [a, b]);
  await mix.run({ query: '810001 810002 123456' }, true);
  assert.deepEqual(mix.listedPapers(), []);
});

test('an in-flight list cannot authorize comparison against a different draft or a replacement request', async () => {
  const [a, b, c] = [1, 2, 3].map(freshPaper);
  const input = { query: '810001 810003' };
  for (const mode of ['edited', 'restored', 'replaced']) {
    const ready = Promise.withResolvers(), gate = Promise.withResolvers();
    const ui = panel(emptyIndex(), undefined, () => [a, b], {
      readEarlier: async () => { ready.resolve(); return gate.promise; },
    });
    const pending = ui.run(input, true);
    await ready.promise;
    ui.draft({ query: '810002 810001' });
    if (mode === 'restored') ui.draft(input);
    assert.deepEqual(ui.listedPapers(), []);
    if (mode === 'replaced') await ui.run({ query: '810002 810001' }, true);
    gate.resolve([c]);
    await pending;
    assert.deepEqual(ui.listedPapers(), mode === 'edited' ? [] : mode === 'restored' ? [a, c] : [b, a]);
  }
});

test('numbered results preserve order, report aliases once, and export only displayed records', async () => {
  const files = [], searches = [];
  const paper = freshPaper(2);
  const ui = panel(async () => ({ size: 1000, async search({ query }) {
    searches.push(query);
    return { async next() { return { results: [row('Older article')] }; } };
  } }), (blob, file) => files.push({ blob, file }), () => [paper]);
  await ui.run({ query: '123456 810002 10.1234/item-2' }, true);
  assert.deepEqual(searches, ['123456']);
  assert.match(ui.markup(), /<article>Older article<\/article><article>Gut microbiota study 2<\/article>/);
  assert.match(ui.markup(), /3 个编号.*2 条题录/);
  assert.match(ui.markup(), /第 3 个.*同第 2 个/);
  assert.match(ui.markup(), /历史题录不含署名/);
  await ui.exportRows('ris');
  await ui.exportRows('csv');
  assert.equal(files.length, 2);
  for (const { blob, file } of files) {
    const value = await blob.text();
    assert.match(file, /identifiers-2/);
    assert.equal((value.match(/Older article/g) || []).length, 1);
    assert.equal((value.match(/Gut microbiota study 2/g) || []).length, 1);
    assert(value.indexOf('Older article') < value.indexOf('Gut microbiota study 2'));
  }
});

test('failure, ambiguous identifiers, and retractions stay distinct from an empty result', async () => {
  let online = false;
  const ui = panel(async () => ({ size: 1000, async search({ query }) {
    if (query === '123456' && !online) throw Error('offline');
    return { async next() { return { results: query === '123456' ? [row('Recovered')] : [], more: query === '333333' }; } };
  } }), undefined, () => [freshPaper(1), { ...freshPaper(2), isRetraction: true }]);
  await ui.run({ query: '123456 810001 810002' }, true);
  assert.match(ui.markup(), /第 1 个.*未完成.*第 2 个.*第 3 个.*撤稿/);
  assert.match(ui.markup(), /history-retry/);
  assert.match(ui.markup(), /<article>Gut microbiota study 1<\/article>/);
  assert.doesNotMatch(ui.markup(), /study 2<\/article>/);
  online = true;
  await ui.retry();
  assert.match(ui.markup(), /<article>Recovered<\/article>/);
  assert.doesNotMatch(ui.markup(), /history-retry/);
  await ui.run({ query: '333333 222222' }, true);
  assert.match(ui.markup(), /第 1 个.*请单查.*第 2 个.*未找到/);
  assert.doesNotMatch(ui.markup(), /history-ris/);
});

test('a withdrawn PMID cannot reappear as a historical DOI in the same list', async () => {
  const withdrawn = { ...older, doi: '', isRetraction: true };
  const copy = { ...older, doi: '10.1234/backfill' };
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [{ paper: copy, section: 'archive' }] }; } };
  } }), undefined, () => [withdrawn, freshPaper(3)]);
  await ui.run({ query: '123456 10.1234/backfill 810003' }, true);
  assert.match(ui.markup(), /第 1 个.*撤稿.*第 2 个.*撤稿/);
  assert.doesNotMatch(ui.markup(), /<article>Older article/);
  assert.match(ui.markup(), /<article>Gut microbiota study 3/);
});

test('one earlier load serves all misses, and overlapping metadata never counts as a second result', async () => {
  let loads = 0;
  const ui = panel(emptyIndex(), undefined, () => [freshPaper(1)], {
    readEarlier: async () => { loads++; return [older]; },
  });
  await ui.run({ query: 'PMC5678 PMID:123456 810001' }, true);
  assert.equal(loads, 1);
  assert.match(ui.markup(), /第 2 个同第 1 个/);
  assert.match(ui.markup(), /<article>Older article<\/article><article>Gut microbiota study 1<\/article>/);
  const conflict = panel(async () => ({ size: 1000, async search() {
    const paper = { ...older, title: 'Conflicting metadata', doi: '10.1234/other' };
    return { async next() { return { results: [{ paper, section: 'archive' }] }; } };
  } }), undefined, () => [older]);
  await conflict.run({ query: 'PMC5678 10.1234/other' }, true);
  assert.match(conflict.markup(), /部分编号重叠，请单查/);
  assert.doesNotMatch(conflict.markup(), /<article>Conflicting metadata/);
});

test('a delayed group cannot replace a later single result or change its export type', async () => {
  const opening = Promise.withResolvers(), started = Promise.withResolvers();
  const ui = panel(() => { started.resolve(); return opening.promise; }, undefined, () => [freshPaper(2)]);
  const old = ui.run({ query: '123456 810001' }, true);
  await started.promise;
  await ui.run({ query: '810002' });
  const newest = ui.markup();
  opening.resolve({ size: 1000, search() { assert.fail('cancelled before lookup'); } });
  await old;
  assert.equal(ui.markup(), newest);
  assert.match(newest, /导出近期题录/);
  assert.doesNotMatch(newest, /分开查 2 个编号|history-retry/);
});

test('recent titles follow the submitted phrases, journal and years, without widening identifiers', async () => {
  const paper = freshPaper(1);
  const current = [paper, { ...paper }, { ...freshPaper(2), publishedAt: '2001-02-29' },
    { ...freshPaper(3), isRetraction: true }, { ...freshPaper(4), title: 'Other study', abstract: paper.title }];
  const ui = panel(emptyIndex(undefined, true), undefined, () => current);
  const fields = { query: '肠道菌群', within: '"study 1"', fromYear: '2001', toYear: '2001', journal: 'Test', titleOnly: true };
  await ui.run(fields);
  assert.match(ui.markup(), /history-recent">.*1 篇/);
  assert.doesNotMatch(ui.markup(), /<article>|history-ris/);
  ui.showRecent(true);
  assert.match(ui.markup(), /<article>Gut microbiota study 1<\/article>/);
  ui.showRecent(false);
  assert.doesNotMatch(ui.markup(), /<article>|history-ris/);
  await ui.run({ query: '"gut microbiota"' });
  assert.match(ui.markup(), /history-recent">.*1 篇/);
  for (const change of [{ within: 'no-match' }, { journal: 'Other' }, { fromYear: '2002', toYear: '' },
    { fromYear: '', toYear: '2000' }, { query: 'Gut OR study' }, { query: 'PMID:810001' }]) {
    await ui.run({ ...fields, ...change });
    assert.doesNotMatch(ui.markup(), /history-recent|history-archive|<article>/);
  }
  await ui.run({ query: '810001' });
  assert.doesNotMatch(ui.markup(), /编号精确匹配|history-recent/);
  current.splice(1, 1); // A single identifier must not silently choose a duplicate.
  await ui.run({ query: '810001' });
  assert.match(ui.markup(), /编号精确匹配/);
  assert.doesNotMatch(ui.markup(), /history-recent/);
});

test('recent title filtering uses the same visible representative and retraction block as the catalog', async () => {
  const work = freshPaper(1);
  const other = { ...work, title: 'Unrelated title' };
  const withoutJournal = { ...freshPaper(2), journal: undefined };
  const current = [other, work, withoutJournal];
  let calls = 0;
  const ui = panel(emptyIndex(() => calls++), undefined, () => current);
  await ui.run({ query: 'study', journal: 'Test' });
  assert.equal(calls, 1);
  assert.doesNotMatch(ui.markup(), /history-recent|history-retry|<article>/);
  current.splice(0, 2, work, other);
  await ui.run({ query: 'study', journal: 'Test' });
  ui.showRecent(true);
  assert.match(ui.markup(), /<article>Gut microbiota study 1/);
  assert.doesNotMatch(ui.markup(), /Unrelated title|study 2/);
  current[1] = { ...other, isRetraction: true };
  await ui.run({ query: 'study', journal: 'Test' });
  assert.equal(calls, 3);
  assert.doesNotMatch(ui.markup(), /history-recent|history-retry|<article>/);
});

test('recent and historical pages retain independent counts, cursor and visible export scope', async () => {
  const current = Array.from({ length: 12 }, (_, i) => freshPaper(i));
  const files = [];
  let pages = 0;
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [row('Old record ' + (++pages))], more: pages === 1 }; } };
  } }), (file, name) => files.push({ file, name }), () => current);
  await ui.run({ query: 'study' });
  assert.match(ui.markup(), /Old record 1/);
  ui.showRecent(true);
  assert.equal(ui.markup().match(/<article>/g).length, 10);
  assert.doesNotMatch(ui.markup(), /Old record|不含署名|history-more"/);
  await ui.exportRows('ris');
  assert.match(files[0].name, /current-10\.ris/);
  const data = await files[0].file.text();
  assert.equal(data.match(/^TY  -/gm).length, 10);
  assert.match(data, /García|Lee/);
  assert.doesNotMatch(data, /Old record|study 11|Never exported/);
  ui.showRecent(true);
  assert.equal(ui.markup().match(/<article>/g).length, 12);
  await ui.exportRows('csv');
  assert.match(files[1].name, /current-12\.csv/);
  ui.showRecent(false);
  assert.equal(pages, 1);
  assert.match(ui.markup(), /Old record 1/);
  assert.doesNotMatch(ui.markup(), /Gut microbiota/);
  await ui.run();
  assert.equal(pages, 2);
  assert.match(ui.markup(), /Old record 2/);
  await ui.exportRows('csv');
  assert.match(files[2].name, /history-2\.csv/);
  assert.doesNotMatch(await files[2].file.text(), /Gut microbiota/);
});

test('only a complete historical miss reveals the separately labelled recent titles by default', async () => {
  let pages = 0;
  const current = Array.from({ length: 12 }, (_, i) => freshPaper(i));
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [], more: ++pages === 1 }; } };
  } }), undefined, () => current);
  await ui.run({ query: 'study' });
  assert.match(ui.markup(), /后面还有候选/);
  assert.match(ui.markup(), /history-recent/);
  assert.doesNotMatch(ui.markup(), /<article>|history-ris|历史题录无匹配/);
  await ui.run();
  assert.match(ui.markup(), /历史题录无匹配 · 近期题名 12 篇/);
  ui.showRecent(false); // A return click queued before the last empty page arrived.
  assert.match(ui.markup(), /导出已显示的近期题录 10 篇/);
  assert.doesNotMatch(ui.markup(), /history-archive|history-more|不含署名/);
  assert.equal(ui.markup().match(/<article>/g).length, 10);
  ui.showRecent(true);
  assert.equal(ui.markup().match(/<article>/g).length, 12);
  await ui.run({ query: 'unmatched' });
  assert.match(ui.markup(), /没有找到匹配的历史题录/);
  assert.doesNotMatch(ui.markup(), /<article>|history-recent|history-archive|history-ris/);
});

test('pending, failed and stopped archives leave current titles usable until a new submission', async () => {
  let reject;
  const ui = panel(() => new Promise((_, fail) => { reject = fail; }), undefined, () => [freshPaper(1)]);
  const task = ui.run({ query: 'study' });
  assert.match(ui.markup(), /history-recent/);
  ui.showRecent(true);
  assert.match(ui.markup(), /<article>Gut microbiota study 1/);
  ui.draft({ query: 'edited' });
  reject(Error('offline'));
  await task;
  assert.match(ui.markup(), /<article>Gut microbiota study 1/);
  assert.match(ui.markup(), /当前结果 · study/);
  assert.equal(ui.fields.query, 'edited');
  ui.showRecent(false);
  assert.match(ui.markup(), /history-retry/);
  const retry = ui.retry();
  ui.stop();
  reject(Error('aborted'));
  await retry;
  assert.match(ui.markup(), /history-recent/);
  await ui.run({ query: '' });
  assert.doesNotMatch(ui.markup(), /history-recent|history-archive|<article>/);
});

test('earlier title lookup waits for the last historical page and explicit consent', async () => {
  let reads = 0, pages = 0;
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [], more: ++pages === 1 }; } };
  } }), undefined, undefined, { readEarlier: async () => { reads++; return [older]; } });
  await ui.run({ query: 'older' });
  assert.doesNotMatch(ui.markup(), /history-earlier/);
  await ui.showEarlier();
  assert.equal(reads, 0);
  await ui.run();
  assert.match(ui.markup(), /history-earlier/);
  assert.equal(reads, 0);
  await ui.showEarlier();
  assert.match(ui.markup(), /历史题录无匹配 · 往期题名 1 篇/);
  assert.match(ui.markup(), /<article>Older article/);
  assert.doesNotMatch(ui.markup(), /history-earlier|history-archive|不含署名/);
  assert.equal(reads, 1);
  assert.equal(pages, 2);
});

test('similar historical and earlier titles retain their own cards and export scope', async () => {
  const earlier = Array.from({ length: 12 }, (_, i) => freshPaper(i));
  const files = [];
  const ui = panel(async () => ({ size: 1000, async search() {
    return { async next() { return { results: [row('Other gut microbiota study')], more: false }; } };
  } }), (file, name) => files.push({ file, name }), undefined, {
    earlier: () => earlier, readEarlier: async () => assert.fail('already loaded'),
  });
  await ui.run({ query: 'Gut microbiota study' });
  assert.match(ui.markup(), /Other gut microbiota study/);
  await ui.showEarlier();
  assert.match(ui.markup(), /往期库 · 题名匹配 12 篇/);
  assert.match(ui.markup(), /导出已显示的往期题录 10 篇/);
  assert.doesNotMatch(ui.markup(), /Other gut|study 10</);
  await ui.exportRows('ris');
  assert.match(files[0].name, /earlier-10\.ris$/);
  const ris = await files[0].file.text();
  assert.equal((ris.match(/^TY  -/gm) || []).length, 10);
  assert.match(ris, /AU  - García,É/);
  assert.doesNotMatch(ris, /Other gut|study 10|Never exported/);
  ui.showRecent(true);
  assert.match(ui.markup(), /study 11</);
  ui.showRecent(false);
  assert.match(ui.markup(), /查看往期题名 · 12 篇/);
  assert.match(ui.markup(), /Other gut/);
  await ui.exportRows('csv');
  assert.match(files[1].name, /history-1\.csv$/);
  assert.doesNotMatch(await files[1].file.text(), /García|item-1/);
  ui.showRecent(true);
  assert.match(ui.markup(), /study 11</);
});

test('earlier titles honor both fields, quoted order, journal, date, visible versions and retractions', async () => {
  const papers = [freshPaper(1), { ...freshPaper(2), publishedAt: '2001-02-29' },
    { ...freshPaper(3), title: 'Other work', abstract: 'Gut microbiota study' },
    { ...freshPaper(4), isRetraction: true }, { ...freshPaper(5), title: 'Microbiota gut study' },
    { ...freshPaper(6), journal: undefined }];
  const live = [];
  const ui = panel(emptyIndex(), undefined, () => live, { readEarlier: async () => papers });
  const fields = { query: '"gut microbiota"', within: 'study', journal: 'Test', fromYear: '2001', toYear: '2001', titleOnly: true };
  await ui.run(fields);
  await ui.showEarlier();
  assert.match(ui.markup(), /往期题名 1 篇/);
  assert.match(ui.markup(), /study 1</);
  for (const change of [{ within: 'Absent' }, { journal: 'Other' }, { fromYear: '2002', toYear: '' },
    { fromYear: '', toYear: '2000' }]) {
    await ui.run({ ...fields, ...change });
    await ui.showEarlier();
    assert.match(ui.markup(), /往期.*未找到/);
    assert.doesNotMatch(ui.markup(), /<article>|history-ris/);
  }
  for (const withdrawn of [false, true]) {
    live[0] = { ...papers[0], title: 'Unrelated paper', isRetraction: withdrawn };
    await ui.run(fields);
    await ui.showEarlier();
    assert.doesNotMatch(ui.markup(), /<article>|history-ris/);
  }
});

test('earlier titles do not replace current matches, failed searches, identifiers or edited criteria', async () => {
  let reads = 0;
  const options = { readEarlier: async () => { reads++; return [older]; } };
  const ui = panel(emptyIndex(), undefined, () => [freshPaper(1)], options);
  for (const query of ['Gut microbiota', 'PMID:810001', 'Gut OR microbiota']) {
    await ui.run({ query });
    assert.doesNotMatch(ui.markup(), /history-earlier/);
    await ui.showEarlier();
  }
  await ui.run({ query: 'older' });
  ui.draft({ query: 'older', journal: 'different' });
  await ui.showEarlier();
  const failed = panel(async () => { throw Error('offline'); }, undefined, undefined, options);
  await failed.run({ query: 'older' });
  assert.doesNotMatch(failed.markup(), /history-earlier/);
  await failed.showEarlier();
  assert.equal(reads, 0);
});

test('a failed or delayed earlier title read can retry without repeating history and never replaces a new result', async () => {
  let searches = 0, reads = 0, release;
  const ui = panel(emptyIndex(() => searches++), undefined, () => [freshPaper(1)], { readEarlier: async () => {
    if (++reads === 1) return null;
    if (reads === 2) return [older];
    return new Promise(resolve => { release = resolve; });
  } });
  await ui.run({ query: 'older' });
  await ui.showEarlier();
  assert.match(ui.markup(), /往期.*重试/);
  ui.draft({ query: 'new input' });
  await ui.retry();
  assert.equal(reads, 1);
  ui.draft({ query: 'older' });
  await ui.retry();
  assert.match(ui.markup(), /Older article/);
  assert.equal(searches, 1);
  await ui.run({ query: 'older' });
  const pending = ui.showEarlier();
  ui.stop();
  await ui.run({ query: '810001' });
  release([older]);
  await pending;
  assert.match(ui.markup(), /study 1</);
  assert.doesNotMatch(ui.markup(), /Older article/);
  await ui.run({ query: 'older' });
  const edited = ui.showEarlier();
  ui.draft({ query: 'new input' });
  release([older]);
  await edited;
  assert.doesNotMatch(ui.markup(), /Older article|history-ris/);
});

test('only an exhausted single identifier lookup loads earlier metadata, then reuses its original card', async () => {
  let cached = null, reads = 0, searches = 0;
  const files = [];
  const ui = panel(emptyIndex(() => searches++), (file, name) => files.push({ file, name }), undefined, {
    earlier: () => cached, readEarlier: async () => { reads++; return cached = [older]; },
  });
  await ui.run({ query: 'ecology' });
  await ui.run({ query: 'PMID:123456', within: 'ecology' });
  assert.equal(reads, 0);
  for (const query of ['PMID:123456', 'pmc5678', 'https://doi.org/10.1234/OLDER']) {
    await ui.run({ query, fromYear: '2001', toYear: '2001', journal: 'test' });
    assert.match(ui.markup(), /往期库 · 编号精确匹配 1 条/);
    assert.match(ui.markup(), /Older article/);
    assert.doesNotMatch(ui.markup(), /不含署名|继续查找/);
  }
  assert.equal(reads, 1);
  assert.equal(searches, 3);
  await ui.exportRows('ris');
  assert.match(files[0].name, /earlier-1\.ris/);
  assert.match(await files[0].file.text(), /AU  - García,É/);
  for (const other of [{ fromYear: '2002' }, { journal: 'another' }]) {
    await ui.run({ query: '123456', ...other });
    assert.doesNotMatch(ui.markup(), /Older article/);
  }
  cached = [older, { ...older, id: 'duplicate' }];
  await ui.run({ query: '123456' });
  assert.doesNotMatch(ui.markup(), /Older article/);
  cached = [{ ...older, isRetraction: true }];
  await ui.run({ query: '123456' });
  assert.match(ui.markup(), /撤稿/);
  assert.doesNotMatch(ui.markup(), /Older article|history-ris/);
});

test('an earlier failure can retry without another archive query and a stopped read never replaces a new query', async () => {
  let searches = 0, reads = 0, release;
  const ui = panel(emptyIndex(() => searches++), undefined, undefined, { readEarlier: async () => {
    if (++reads === 1) return null;
    if (reads === 2) return [older];
    return new Promise(resolve => { release = resolve; });
  } });
  await ui.run({ query: '123456' });
  assert.match(ui.markup(), /往期.*重试/);
  await ui.retry();
  assert.match(ui.markup(), /Older article/);
  assert.equal(searches, 1);
  const previous = ui.run({ query: '123456' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof release, 'function');
  ui.stop();
  await ui.run({ query: 'ecology' });
  release([older]);
  await previous;
  assert.doesNotMatch(ui.markup(), /Older article|history-ris/);
  assert.equal(ui.fields.query, 'ecology');
});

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

test('a saved source scope survives quick search without filtering the historical index', async () => {
  const sent = [];
  const ui = panel(async () => ({ size: 1000, search: async input => {
    sent.push(input);
    return { next: async () => ({ results: [], more: false }) };
  } }));
  for (const section of ['current', 'earlier', 'extra', 'archive']) {
    await ui.enter({ query: 'journal', section });
    assert.deepEqual(sent.at(-1), { query: 'journal' });
    assert.match(ui.markup(), /来源范围.*仅在综合检索中生效/);
    ui.draft({ query: 'edited' }, false);
    assert.equal(ui.fields.section, section);
  }
  await ui.enter({ query: '' });
  assert.ok(!ui.fields.section);
  assert.doesNotMatch(ui.markup(), /来源范围/);
});

test('only the confirmed PMC shell and article pair can resolve to one earlier abstract', async () => {
  const article = { ...older, type: '期刊论文' };
  const shell = { ...article, source: 'PMC', sourceId: 'PMC5678', id: 'epmc:PMC:PMC5678',
    pmid: null, doi: null, abstract: '', title: 'Older article.' };
  let cached = [shell, article];
  const ui = panel(emptyIndex(), undefined, undefined, { earlier: () => cached });
  await ui.run({ query: 'PMC5678' });
  assert.match(ui.markup(), /<article>Older article<\/article>/);
  for (const change of [{ journal: 'Different' }, { isRetraction: true }, { abstract: 'Other abstract' }, { title: 'Comment' }]) {
    cached = [{ ...shell, ...change }, article];
    await ui.run({ query: 'PMC5678' });
    assert.doesNotMatch(ui.markup(), /<article>|history-ris/);
  }
});

test('retry and continuation must finish before falling back to earlier metadata', async () => {
  let visits = 0, reads = 0;
  const ui = panel(async () => ({ size: 1000, search: async () => ({
    async next() {
      visits++;
      if (visits === 1) return { results: [], more: true, error: Error('interrupted') };
      return { results: [], more: visits === 2 };
    },
  }) }), undefined, undefined, { readEarlier: async () => { reads++; return [older]; } });
  await ui.run({ query: '123456' });
  await ui.retry();
  assert.equal(reads, 0);
  await ui.run();
  assert.equal(reads, 1);
  assert.match(ui.markup(), /Older article/);
});

test('an archive hit avoids an earlier download, and data saver requires an explicit check after a miss', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData: true } } });
  let reads = 0;
  const ui = panel(async () => ({ size: 1000, search: async filters => ({
    async next() { return { results: filters.query === '123456' ? [] : [row('Archive article')], more: false }; },
  }) }), undefined, undefined, { readEarlier: async () => { reads++; return [older]; } });
  await ui.run({ query: '765432' });
  assert.match(ui.markup(), /Archive article/);
  assert.doesNotMatch(ui.markup(), /核对往期编号/);
  await ui.run({ query: '123456' });
  assert.equal(reads, 0);
  assert.match(ui.markup(), /核对往期编号/);
  await ui.run();
  assert.equal(reads, 1);
  assert.match(ui.markup(), /Older article/);
});

test('an empty title search can be retried in two fields without changing a draft or dropping limits', async () => {
  const input = { query: '肠道菌群 益生菌', within: '', journal: 'Journal', titleOnly: 'on', fromYear: '2016', toYear: '2023' };
  const requests = [];
  const ui = panel(async () => ({ size: 1000, async search(fields) {
    requests.push({ ...fields });
    return { async next() { return { results: [], more: false }; } };
  } }), undefined, undefined, { readEarlier: async () => [] });
  ui.draft(input);
  assert.equal(ui.retryPair(), null);
  await ui.run(input);
  assert.match(ui.markup(), /data-action="history-pair"/);
  assert.match(ui.markup(), /history-earlier/);
  assert.deepEqual(ui.retryPair(), ['肠道菌群', '益生菌']);
  assert.deepEqual(requests, [input]);
  for (const change of [{ query: '乳酸菌 益生菌' }, { within: '乳酸菌' }, { journal: '' }, { titleOnly: false },
    { fromYear: '' }, { toYear: '2024' }]) {
    const draft = { ...input, ...change };
    assert.equal(ui.retryPair(draft), null);
    ui.draft(draft);
    assert.doesNotMatch(ui.markup(), /history-pair"/);
    ui.draft(input);
  }
  await ui.showEarlier();
  const [query, within] = ui.retryPair();
  await ui.run({ ...input, query, within });
  assert.deepEqual(requests, [input, { ...input, query, within }]);
  assert.equal(ui.retryPair(), null);
  await ui.run({ ...input, within: 'immune' });
  assert.equal(ui.retryPair(), null);
});

test('a pending, partial, failed or successful search never offers to split two names', async () => {
  const input = { query: '肠道菌群 益生菌' };
  for (const page of [{ results: [], more: true }, { results: [], error: Error('offline') },
    { results: [row('肠道菌群 益生菌')], more: false }]) {
    const ui = panel(async () => ({ size: 1000, search: async () => ({ next: async () => page }) }));
    const running = ui.run(input);
    assert.equal(ui.retryPair(), null);
    await running;
    assert.equal(ui.retryPair(), null);
    assert.doesNotMatch(ui.markup(), /history-pair"/);
  }
  const ui = panel(emptyIndex(), undefined, () => [{ ...freshPaper(1), title: '肠道菌群 益生菌 中文题名' }]);
  await ui.run(input);
  assert.equal(ui.retryPair(), null);
  assert.match(ui.markup(), /中文题名/);
});

test('a rejected pasted title can be quoted explicitly, without submitting stale text or dropping filters', async () => {
  const title = 'Forest diversity across four regions: a climate survey';
  const input = { query: title, within: 'climate', journal: 'Ecology', toYear: '2024', titleOnly: 'on' };
  const requests = [];
  const ui = panel(async () => ({ size: 1000, async search(fields) {
    requests.push(fields);
    return { async next() { return { results: [row(title)], more: false }; } };
  } }));
  await ui.run(input);
  assert.match(ui.markup(), /data-action="history-phrase"/);
  assert.equal(requests.length, 0);
  assert.equal(ui.titlePhrase({ ...input, query: 'new search' }), '');
  assert.equal(ui.titlePhrase({ ...input, within: 'title:grass' }), '');
  ui.draft({ ...input, query: 'new search' });
  assert.doesNotMatch(ui.markup(), /history-phrase/);
  const quoted = ui.titlePhrase(input);
  assert.equal(quoted, '"' + title + '"');
  await ui.run({ ...input, query: quoted });
  assert.deepEqual(requests, [{ ...input, query: quoted }]);
  assert.doesNotMatch(ui.markup(), /history-phrase/);
  assert.equal(ui.titlePhrase(input), '');
  await ui.run({ query: 'title: a long title with explicit field syntax' });
  assert.doesNotMatch(ui.markup(), /history-phrase/);
  assert.equal(requests.length, 1);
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

test('unavailable compact data falls back once, but cancellation cannot trigger a second lookup', async t => {
  const entry = { hash: 'd'.repeat(64), bytes: 8, groups: { '@d-panthenol': 12 } };
  const edition = { size: 1000, through: '2026-12-26', manifest: {}, compact: [entry] };
  const ready = Promise.withResolvers(), finish = Promise.withResolvers();
  let calls = 0, full = 0, lookups = 0, signal;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.search, '');
    assert(url.pathname.endsWith(entry.hash + '.bin'));
    if (++calls === 2) {
      signal = init.signal;
      ready.resolve();
      await finish.promise;
    }
    return new Response('bad data');
  });
  const input = { query: 'D-泛醇', within: 'review', fromYear: '2020' };
  const ui = panel(async () => {
    full++;
    return { size: 1000, async search(fields) {
      lookups++;
      assert.deepEqual(fields, input);
      return { next: async () => ({ results: [row('Original matches')] }) };
    } };
  }, undefined, undefined, { edition });
  assert.equal(ui.prepare(input), false);
  assert.equal(full, 0);
  await ui.run(input);
  assert.equal(calls, 1);
  assert.equal(full, 1);
  assert.equal(lookups, 1);
  assert.match(ui.markup(), /Original matches/);
  const pending = ui.run(input);
  await ready.promise;
  ui.stop();
  assert(signal.aborted);
  finish.resolve();
  await pending;
  assert.equal(calls, 2);
  assert.equal(full, 1);
  assert.equal(lookups, 1);
  assert.match(ui.markup(), /检索已停止/);
  assert.doesNotMatch(ui.markup(), /没有找到|Original matches/);
});

test('a corrupt opening falls back to the full index and a late read cannot replace a newer query', async t => {
  const opening = { hash: 'c'.repeat(64), bytes: 8 };
  const edition = { size: 1000, through: '2026-12-26', manifest: {}, opening };
  let full = 0, savedSignal, delay = false;
  const waiting = Promise.withResolvers(), finish = Promise.withResolvers();
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push([url, init]);
    if (delay) {
      savedSignal = init.signal;
      waiting.resolve();
      await finish.promise;
    }
    return new Response('bad data');
  });
  const ui = panel(async () => ({ size: 1000, async search({ query }) {
    full++;
    return { next: async () => ({ results: [row('Read ' + query)] }) };
  } }), undefined, undefined, { edition });
  assert.equal(ui.prepare({ query: '肠道菌群' }), true);
  await new Promise(resolve => setImmediate(resolve));
  await ui.run({ query: '肠道菌群' });
  assert.equal(calls.length, 1);
  const [url, init] = calls[0];
  assert.equal(init.credentials, 'omit');
  assert.equal(init.referrerPolicy, 'no-referrer');
  assert.equal(url.search, '');
  assert(url.pathname.endsWith(opening.hash + '.bin'));
  assert.equal(full, 1);
  assert.match(ui.markup(), /Read 肠道菌群/);
  delay = true;
  const pending = ui.run({ query: 'D-泛醇' });
  await waiting.promise;
  await ui.run({ query: 'soil microbiome' });
  assert(savedSignal.aborted);
  finish.resolve();
  await pending;
  assert.equal(full, 2);
  assert.match(ui.markup(), /Read soil microbiome/);
  assert.doesNotMatch(ui.markup(), /Read D-泛醇/);
});

test('stop or a new query aborts the pending continuation on the original cursor', async () => {
  for (const replace of [false, true]) {
    let started, resume, firstSignal;
    const waiting = new Promise(resolve => { started = resolve; });
    const gate = new Promise(resolve => { resume = resolve; });
    const ui = panel(async () => ({ size: 1000, async search({ query }, signal) {
      if (query === 'later') return { next: async () => ({ results: [row('Replacement')] }) };
      firstSignal = signal;
      let page = 0;
      return { async next() {
        if (!page++) return { results: [row('Already verified')], more: true };
        started();
        await gate;
        signal.throwIfAborted();
        return { results: [row('Stale result')] };
      } };
    } }));
    await ui.run({ query: 'first' });
    const next = ui.run();
    await waiting;
    if (replace) await ui.run({ query: 'later' });
    else ui.stop();
    resume();
    await next;
    assert.equal(firstSignal.aborted, true);
    assert.match(ui.markup(), replace ? /Replacement/ : /Already verified/);
    assert.doesNotMatch(ui.markup(), /Stale result/);
  }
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

test('an old manifest that resolves after cancellation cannot replace the current index', async () => {
  const late = Promise.withResolvers(), used = [];
  let opens = 0;
  const ui = panel(() => ++opens === 1 ? late.promise : emptyIndex(() => used.push('current'))());
  const first = ui.run({ query: 'old' });
  await ui.run({ query: 'new' });
  late.resolve(await emptyIndex(() => used.push('obsolete'))());
  await first;
  await ui.run({ query: 'next' });
  assert.deepEqual(used, ['current', 'current']);
});

test('a requested text search can overlap the manifest with startup without searching or painting early', async () => {
  let opens = 0, paints = 0, searches = 0;
  const input = { query: 'D-panthenol', within: 'E. coli' };
  const ready = Promise.withResolvers();
  const ui = panel(() => { opens++; return ready.promise; }, undefined, undefined, { render() { paints++; } });
  assert.equal(ui.prepare(input), true);
  assert.equal(ui.prepare(input), false);
  assert.equal(opens, 1);
  assert.equal(paints, 0);
  const task = ui.enter(input);
  ready.resolve(await emptyIndex(() => searches++)());
  await task;
  assert.equal(opens, 1);
  assert.equal(searches, 1);
  assert.match(ui.markup(), /没有找到匹配/);
});

test('invalid terms, identifiers, data savers and local exact matches need no early volume', async t => {
  let reads = 0;
  const ui = panel(async () => { reads++; throw Error('unexpected'); }, undefined, () => [older]);
  for (const query of [' ', 'a OR b', '123456', 'PMC5678', '10.1234/older', '123456 AND ecology']) {
    assert.equal(ui.prepare({ query }), false);
    ui.stop();
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData: true } } });
  assert.equal(ui.prepare({ query: 'ecology' }), false);
  await ui.enter({ query: '123456' });
  assert.equal(reads, 0);
  assert.match(ui.markup(), /近期库/);
});

test('a cancelled startup is discarded and failed preparation leaves a visible retry', async () => {
  const signals = [];
  const ui = panel(async (_, { signal }) => {
    signals.push(signal);
    if (signals.length <= 2) throw Error('offline');
    return emptyIndex()();
  });
  ui.prepare({ query: 'first' });
  ui.stop();
  assert.equal(signals[0].aborted, true);
  const fields = { query: 'new' };
  ui.prepare(fields);
  await ui.enter(fields);
  assert.equal(signals.length, 2);
  assert.match(ui.markup(), /history-retry/);
  await ui.retry();
  assert.equal(signals.length, 3);
  assert.match(ui.markup(), /没有找到匹配/);
});

test('a failure completed before startup does not block the first search after reconnection', async () => {
  let opens = 0;
  const ui = panel(async () => {
    if (++opens === 1) throw Error('early failure');
    return emptyIndex()();
  });
  const input = { query: 'ecology' };
  ui.prepare(input);
  await new Promise(resolve => setImmediate(resolve));
  await ui.enter(input);
  assert.equal(opens, 2);
  assert.doesNotMatch(ui.markup(), /history-retry/);
});
