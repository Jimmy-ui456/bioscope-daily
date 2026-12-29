import test from 'node:test';
import assert from 'node:assert/strict';
import { canCompare, comparisonLink, comparisonBookmark, comparisonBookmarks, comparisonCitations, comparisonById, comparisonRows, toggleComparison, refreshComparison, openedComparison } from '../dist/compare-selection.js';
import { ONLINE_SAVE_LIMIT, onlineCitation } from '../dist/online-search.js';
import { comparisonReferences, createComparison, populationSentence, sharedBylines } from '../dist/comparison.js';
import { catalogFile } from '../dist/catalog-export.js';

test('shared name spellings are compared by pair, without transitive overlap or ambiguous duplicates', () => {
  const first = ['Park, Ina', 'Vale, Olivia', 'Bell, Ada'];
  const second = ['Grey, Cao', 'Fern, Julie', 'West, Jonas'];
  const lists = [first, first.toReversed().concat(second), second];
  const groups = sharedBylines(lists);
  assert.deepEqual(groups[0], [{ index: 1, names: first }]);
  assert.deepEqual(groups[1], [{ index: 0, names: first }, { index: 2, names: second }]);
  assert.deepEqual(groups[2], [{ index: 1, names: second }]);
  for (const diff of [[], first.slice(0, 2), [...first, first[0]], ['Park, Ian', ...first.slice(1)]]) {
    assert.deepEqual(sharedBylines([first, diff]), [[], []]);
  }
});

test('shared bylines require at least three names and one fifth of the shorter list', () => {
  const common = ['Ng, Joy', 'Evans, Jenna', 'Li, Aaron'];
  const names = (n, prefix) => common.concat(Array.from({ length: n - common.length }, (_, i) => prefix + ' ' + i));
  assert.deepEqual(sharedBylines([names(16, 'A'), names(16, 'B')]), [[], []]);
  const hit = sharedBylines([names(16, 'A'), names(15, 'B')]);
  assert.deepEqual(hit[0][0].names, common);
  assert.deepEqual(hit[1][0].names, common);
});

test('population cue preserves one original sentence and favors recruitment over context', () => {
  const self = 'Methods: We recruited 74 older adults from four towns (n = 74).';
  const s = 'The pilot followed 20 participants.  ' + self + '\nThe ages differed between groups.';
  assert.equal(populationSentence(s), self);
  assert.equal(populationSentence('Methods We used data from the UK Biobank cohort.'), 'Methods We used data from the UK Biobank cohort.');
  const twins = 'Our team recruited ten pairs of twins, including five pairs from Boston.';
  assert.equal(populationSentence(twins), twins);
  const location = 'We enrolled 40 participants with scores <5 & ages >35.';
  assert.equal(populationSentence(location), location);
});

test('population cue is optional and skips broad background, simulations and future samples', () => {
  for (const s of [
    'Abstract Seasonal changes affect over 2 million people each year.',
    'Methods We simulated a cohort of 60 adults using digital twins.',
    'A systematic review included 72 studies and 350 participants.',
    'Methods We plan to recruit 150 patients from two centers.',
    'Health outcomes among adults varied by location.',
    'These observations need to be validated in larger cohorts.',
    'The cohort will be expanded to include 60 children.',
    'Results Thirty patients improved and 19 patients recovered.',
    'Methods We collected data from ' + 'several sites '.repeat(55) + 'and 50 children.',
    'We enrolled 24 women. ' + 'x'.repeat(16000),
    null, {}, 123, '', '   '
  ]) assert.equal(populationSentence(s), '');
});

test('a count of chemical donors is not a participant count', () => {
  for (const text of [
    'The comparison included 20 potential electron donors.',
    'Methods We assessed 12 proton donors and measured the response.',
    'There were 13 hydrogen-bond donors in the list.',
    'The model considered 45 hydrogen bond donors.',
    'This comparison covered 28 hydrogen‑bond donors.',
    'Methods We studied 20 H-bond donors in the report.',
    'The set of H bond donors (n = 24) was evaluated.',
    'The set of H–bond donors (n = 24) was evaluated.',
  ]) assert.equal(populationSentence(text), '', text);
});

test('screening donor terms retains human evidence verbatim, including mixed sentences', () => {
  const human = 'We recruited 12 healthy blood donors from three towns.';
  const both = 'Our survey asked 17 students about electron donors.';
  assert.equal(populationSentence(human), human);
  assert.equal(populationSentence(both), both);
  const other = 'We compared 20 potential electron donors.';
  assert.equal(populationSentence(other + ' ' + human), human);
  assert.equal(populationSentence('The comparison included 16 electron donors, with no data from human donors.'), '');
});

test('opening population cues never reveals or hides the separate export notice', t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const columns = { scrollTop: 123 };
  const message = { id: 'compare-export-status', className: 'compare-cue-note', hidden: true };
  const note = { id: 'compare-cue-note', className: 'compare-cue-note', hidden: true };
  const quote = { id: 'compare-cue-0', className: 'compare-cue', hidden: true };
  const dialog = {
    addEventListener(type, listen) { this[type] = listen; },
    querySelector(selector) { assert.equal(selector, '.compare-columns'); return columns; },
    querySelectorAll(selector) {
      const selectors = selector.split(',').map(key => key.trim());
      return [message, note, quote].filter(el => selectors.includes('#' + el.id) || selectors.includes('.' + el.className));
    },
  };
  globalThis.document = { getElementById: id => id === 'compare-dialog' ? dialog : { addEventListener() {} } };
  createComparison({});
  const button = { id: 'compare-hints', closest() { return this; }, hasAttribute: () => false,
    getAttribute(name) { return this[name]; }, setAttribute(name, value) { this[name] = value; } };
  dialog.click({ target: button });
  assert.deepEqual([message.hidden, note.hidden, quote.hidden], [true, false, false]);
  message.hidden = false;
  dialog.click({ target: button });
  assert.deepEqual([message.hidden, note.hidden, quote.hidden], [false, true, true]);
  assert.equal(columns.scrollTop, 123);
});

test('unsupported sentence segmentation leaves the abstract alone', () => {
  const segmenter = Intl.Segmenter;
  try {
    Intl.Segmenter = undefined;
    assert.equal(populationSentence('We included 38 participants from two sites.'), '');
    Intl.Segmenter = class { constructor() { throw new Error('unavailable'); } };
    assert.equal(populationSentence('We included 38 participants from two sites.'), '');
  } finally { Intl.Segmenter = segmenter; }
});

const p=(id, extra={})=>({id,title:`Paper ${id} synthetic biology`,abstract:`Abstract ${id}`,url:`https://doi.org/10.1234/${id}`,doi:`10.1234/${id}`,...extra});

const preview = n => p('epmc-preview:' + n, { catalogPreview: true, title: 'Public abstract number ' + n,
  source: 'MED', sourceId: String(100 + n), pmid: String(100 + n), doi: '10.1000/example.' + n,
  url: 'https://europepmc.org/article/MED/' + (100 + n) });

function readingPositions(t) {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const node = () => ({ addEventListener(type, fn) { this[type] = fn; }, focus() {} });
  const open = node(), columns = { scrollTop: 0 };
  const dialog = {
    ...node(), showModal() {}, close() {},
    set innerHTML(value) { columns.scrollTop = 0; },
    querySelectorAll() { return []; },
    querySelector(selector) {
      if (selector === '.compare-columns') return columns;
      if (selector === '#compare-export-status') return { replaceWith() {} };
      return node();
    },
  };
  globalThis.document = {
    getElementById: id => id === 'compare-dialog' ? dialog : id === 'compare-open' ? open : node(),
    body: { classList: { toggle() {} } }, querySelectorAll: () => [],
  };
  const papers = ['a', 'b', 'c'].map(id => p(id, { abstract: 'We recruited 32 students from three towns.' }));
  const controller = createComparison({ papers: () => papers, esc: String, source: () => 'Test',
    bookmark: () => ({}), reading: () => ({ translation: { titleZh: '标题', abstractZh: '摘要' } }) });
  for (const paper of papers) controller.select({ dataset: { compareId: paper.id } });
  open.click();
  const click = (id, attr, dataset) => dialog.click({ target: { id, dataset, closest() { return this; },
    hasAttribute: key => key === attr, getAttribute() { return 'false'; }, setAttribute() {} } });
  return { columns, switchLanguage: () => click('compare-language'), hints: () => click('compare-hints'),
    tab: i => click('', 'data-compare-tab', { compareTab: i }),
    remove: i => click('', 'data-compare-remove', { compareRemove: i }),
    reopen() { dialog.close(); open.click(); } };
}

test('returning to a language restores its own scroll position for each paper', t => {
  const { columns, tab, switchLanguage } = readingPositions(t);
  columns.scrollTop = 357;
  tab(1);
  columns.scrollTop = 129;
  switchLanguage();
  assert.equal(columns.scrollTop, 0);
  columns.scrollTop = 73;
  tab(0);
  assert.equal(columns.scrollTop, 0);
  columns.scrollTop = 210;
  switchLanguage();
  assert.equal(columns.scrollTop, 357);
  tab(1);
  assert.equal(columns.scrollTop, 129);
  switchLanguage();
  assert.equal(columns.scrollTop, 73);
  tab(0);
  assert.equal(columns.scrollTop, 210);
});

test('temporary cues never replace original positions and changed selections start fresh', t => {
  const { columns, switchLanguage, hints, remove, reopen } = readingPositions(t);
  columns.scrollTop = 431;
  hints();
  columns.scrollTop = 54;
  switchLanguage();
  columns.scrollTop = 85;
  switchLanguage();
  assert.equal(columns.scrollTop, 431);
  remove(0);
  assert.equal(columns.scrollTop, 0);
  switchLanguage();
  assert.equal(columns.scrollTop, 0);
  columns.scrollTop = 119;
  reopen();
  assert.equal(columns.scrollTop, 0);
  switchLanguage();
  assert.equal(columns.scrollTop, 0);
});

test('supplemental translations update a comparison in place and retain source notices', t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const node = () => ({ addEventListener(type, fn) { this[type] = fn; } });
  let toggle, paints = 0, catalog = [], notices = [];
  const open = node(), missing = {};
  const toolbar = { insertAdjacentHTML(where, html) {
    assert.equal(where, 'beforebegin');
    assert.match(html, /id="compare-language".*看辅助译文 · 1 篇/);
    assert(!toggle);
    toggle = {};
  } };
  const columns = [0, 1].map(i => ({
    querySelector(selector) {
      if (selector === '.source-note') return notices[i];
      if (selector === '.compare-abstract') return { insertAdjacentHTML(where, html) {
        assert.equal(where, 'beforebegin');
        assert(!notices[i]); notices[i] = html;
      } };
      if (selector === '[data-awaiting-translation]') return i ? missing : null;
      assert.fail(selector);
    },
  }));
  const dialog = { ...node(), showModal() { this.open = true; }, close() { this.open = false; },
    set innerHTML(value) { paints++; },
    querySelector(selector) {
      if (selector === '#compare-language') return toggle;
      if (selector === '[data-compare-link], .compare-export') return toolbar;
      return columns[Number(selector.match(/^#compare-item-(\d) \.compare-text$/)[1])];
    } };
  globalThis.document = {
    getElementById: id => id === 'compare-dialog' ? dialog : id === 'compare-open' ? open : node(),
    body: { classList: { toggle() {} } }, querySelectorAll: () => [],
  };
  let papers = [p('a'), p('b')];
  const ui = createComparison({ papers: () => papers, source: () => 'Test', bookmark: () => ({}),
    reading: paper => ({ translation: catalog[papers.indexOf(paper)] }), notify() {},
    esc: text => text.replaceAll('<', '&lt;') });
  for (const paper of papers) ui.select({ dataset: { compareId: paper.id } });
  open.click();
  assert.equal(paints, 1);
  ui.translationsReady();
  assert(!toggle);
  catalog = [{ abstractZh: '摘要', sourceNote: '<notice>' }];
  ui.translationsReady();
  assert.match(notices[0], /&lt;notice>/);
  assert(toggle);
  catalog.push({ abstractZh: '另一篇' });
  ui.translationsReady();
  assert.equal(toggle.textContent, '看辅助译文 · 2 篇');
  assert.match(missing.innerHTML, /data-compare-translate="1"/);
  assert.equal(paints, 1);
  papers = [{ ...papers[0], abstract: 'Changed since opening' }, papers[1]];
  ui.translationsReady();
  assert(!dialog.open);
  ui.translationsReady();
  assert.equal(paints, 1);
});

test('numbered comparison rechecks every displayed public version and never replaces a manual pick', t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const node = () => ({ addEventListener(type, fn) { this[type] = fn; }, focus() {} });
  const control = { ...node(), dataset: {}, isConnected: true, setAttribute() {},
    hasAttribute: name => name === 'data-compare-group' };
  const dialog = { ...node(), showModal() { this.open = true; } };
  const clear = node(), warnings = [];
  globalThis.document = {
    getElementById: id => id === 'compare-dialog' ? dialog : id === 'compare-clear' ? clear : node(),
    body: { classList: { toggle() {} } },
    querySelectorAll: selector => selector === '[data-compare-opened]' ? [control] : [],
  };
  const a = p('one'), b = p('two');
  let current = [a, b], listed = [b, a];
  const controller = createComparison({ listedPapers: () => listed, papers: () => current,
    exportRows: rows => comparisonRows(rows, { current }), reading: () => ({}), bookmark: () => ({}),
    esc: s => s, source: () => 'Public', notify: text => warnings.push(text) });
  controller.syncOpened();
  assert.equal(control.hidden, false);
  assert.equal(control.dataset.compareOpened, 'two one');
  current = [a, { ...b, abstract: 'A revised abstract' }];
  controller.openTogether(control);
  assert(!dialog.open);
  assert.equal(warnings.length, 1);
  assert(control.hidden);
  for (const changed of [{ abstract: '' }, { isRetraction: true }, { doi: a.doi }, { url: a.url }]) {
    const invalid = { ...b, ...changed };
    current = listed = [a, invalid];
    controller.syncOpened();
    assert(control.hidden);
  }
  current = [a, b];
  listed = [b, a];
  controller.syncOpened();
  controller.select({ dataset: { compareId: a.id } });
  assert(control.hidden);
  clear.click();
  assert(!control.hidden);
  controller.openTogether(control);
  assert(dialog.open);
  assert(dialog.innerHTML.indexOf(b.title) < dialog.innerHTML.indexOf(a.title));
  assert(control.hidden);
});

test('open verified abstracts as a group in page order, independent of response order', () => {
  const [a, b, c, d] = [1, 2, 3, 4].map(preview);
  const available = Object.freeze([d, c, b, a]);
  assert.deepEqual(openedComparison([a.id, b.id, c.id], available), [a, b, c]);
  assert.deepEqual(openedComparison([c.id, a.id], available), [c, a]);
  for (const ids of [[], [a.id], [a.id, b.id, c.id, d.id], [a.id, b.id, undefined], [a.id, 'stale']]) {
    assert.deepEqual(openedComparison(ids, available), []);
  }
});

test('one missing, withdrawn or mismatched preview cancels the entire proposal', () => {
  const [a, b, c] = [1, 2, 3].map(preview);
  const ids = [a.id, b.id, c.id];
  for (const patch of [{ catalogPreview: false }, { abstract: '' }, { isRetraction: true },
    { url: 'https://europepmc.org/article/MED/123' }, { pmid: '999' },
    { doi: '10.1186/s12934-022-01843-z', sourceId: '35718767', pmid: '35718767',
      url: 'https://europepmc.org/article/MED/35718767' }]) {
    assert.deepEqual(openedComparison(ids, [a, { ...b, ...patch }, c]), [], JSON.stringify(patch));
  }
  assert.deepEqual(openedComparison(ids, [a, { ...b, title: 'Another entry' }, b, c]), []);
  assert.deepEqual(openedComparison(ids, [a, c]), []);
});

test('the shortcut refuses overlaps instead of selecting a smaller group', () => {
  const [a, b, c] = [1, 2, 3].map(preview);
  assert.deepEqual(openedComparison([a.id, b.id, a.id], [a, b, c]), []);
  for (const patch of [{ doi: a.doi }, { sourceId: a.sourceId, pmid: a.pmid, url: a.url }, { pmcid: 'PMC789' }]) {
    assert.deepEqual(openedComparison([a.id, b.id, c.id], [{ ...a, pmcid: 'PMC789' }, b, { ...c, ...patch }]), []);
  }
});

test('a review link contains only public identifiers in the displayed order', () => {
  const a = p('one', { source: 'MED', pmid: '810001', sourceId: '810001', notes: 'personal' });
  const b = p('two', { source: 'PMC', pmcid: 'PMC90001', sourceId: 'PMC90001' });
  const c = p('three');
  const origin = 'https://example.org/reader/?q=local&paper=confidential#bookmarks';
  const rows = comparisonRows([b, c, a], { current: [c, a], earlier: [b] });
  assert.equal(comparisonLink(rows, origin), 'https://example.org/reader/#library/ids/PMC90001/10.1234%2Fthree/810001');
  assert.equal(comparisonLink([rows[0], { section: 'preview', paper: a }], origin),
    'https://example.org/reader/#library/ids/PMC90001/810001');
  assert.equal(comparisonLink(rows, 'file:///private/index.html'), null);
  assert.equal(comparisonLink(rows, 'https://someone:secret@example.org/reader/'), null);
  assert.equal(comparisonLink(rows, 'https://example.org/signed/private-key/index.html'), null);
  assert.equal(comparisonLink(rows, 'https://example.org/bioscope-daily/index.html?q=x#daily'),
    'https://example.org/bioscope-daily/index.html#library/ids/PMC90001/10.1234%2Fthree/810001');
});

test('review links omit the entire group when publication status or any identity is unsupported', () => {
  const a = p('one'), b = p('two');
  const first = { paper: a, section: 'current' };
  const last = { paper: b, section: 'earlier' };
  for (const rows of [null, [], [first], [first, null], [first, first],
    [first, { ...last, section: 'extra' }], [first, { ...last, section: 'imported' }],
    comparisonRows([a, b], { current: [a] })]) {
    assert.equal(comparisonLink(rows, 'https://example.org/'), null);
  }
  for (const change of [{ doi: '' }, { source: 'MED', sourceId: '810001', pmid: '810002' },
    { source: 'PMC', sourceId: 'PMC810001', pmcid: 'PMC810002' }, { isRetraction: true }]) {
    const rows = [first, { ...last, paper: { ...b, ...change } }];
    assert.equal(comparisonLink(rows, 'https://example.org/'), null);
  }
});

test('saving a comparison reports errors without changing individual buttons, then allows one retry', t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const node = () => ({ addEventListener(type, fn) { this[type] = fn; }, setAttribute(key, value) { this[key] = value; } });
  const open = node(), message = node(), buttons = [node(), node()];
  const dialog = {
    ...node(), showModal() { this.open = true; }, close() { this.open = false; },
    querySelector: selector => selector === '#compare-save-status' ? message : null,
    querySelectorAll: selector => selector === '[data-compare-save]' ? buttons : [],
  };
  globalThis.document = {
    getElementById: id => id === 'compare-dialog' ? dialog : id === 'compare-open' ? open : node(),
    body: { classList: { toggle() {} } }, querySelectorAll: () => [],
  };
  const current = [p('one'), p('two')];
  let attempts = 0;
  const ui = createComparison({
    papers: () => current, exportRows: picks => comparisonRows(picks, { current }),
    bookmark: () => ({ status: 'available' }),
    canSaveGroup(rows, picks) {
      assert(picks.every((paper, i) => paper === current[i] && rows[i].paper === paper));
      return true;
    },
    saveGroup(rows, picks) {
      assert(picks.every((paper, i) => paper === current[i]));
      assert.deepEqual(rows.map(r => r.paper), current);
      return ++attempts === 1 ? '未保存' : '';
    },
    esc: String, source: () => 'Public', reading: () => ({}),
  });
  for (const paper of current) ui.select({ dataset: { compareId: paper.id } });
  open.click();
  assert.match(dialog.innerHTML, /收藏这 2 篇/);
  assert.equal(attempts, 0);
  const target = { ...node(), isConnected: true, closest() { return this; },
    hasAttribute: key => key === 'data-compare-save-all', getAttribute(key) { return this[key]; } };
  dialog.click({ target });
  assert.equal(message.textContent, '未保存');
  assert(!message.hidden && buttons.every(button => !button.disabled));
  assert(!target['aria-disabled']);
  dialog.click({ target });
  assert(message.hidden);
  assert(buttons.every(button => button.disabled && button.textContent === '已收藏'));
  assert.equal(target['aria-disabled'], 'true');
  dialog.click({ target });
  assert.equal(attempts, 2);
});

function onlineGroup() {
  const picks = [preview(1), preview(2), preview(3)];
  const citations = new Map(picks.map(paper => [paper, onlineCitation(paper)]));
  const lookup = paper => ({ status: 'available', citation: citations.get(paper) });
  const rows = comparisonRows(picks, { preview: paper => ({
    section: 'preview', paper: { ...citations.get(paper), provider: 'europepmc', pmid: paper.pmid },
  }) });
  return { picks, rows, lookup };
}

test('an online comparison never crosses shelf keys or partly appends at the limit', () => {
  const { picks, rows, lookup } = onlineGroup();
  const online = Object.freeze(Array.from({ length: ONLINE_SAVE_LIMIT - 2 }, (_, i) => onlineCitation(preview(10 + i))));
  const pair = comparisonCitations(rows.slice(0, 2), picks.slice(0, 2), { online, lookup });
  assert.equal(pair.length, ONLINE_SAVE_LIMIT);
  assert.equal(comparisonCitations(rows, picks, { online, lookup }), null);
  assert.equal(online.length, ONLINE_SAVE_LIMIT - 2);
  const ctx = { online: [], lookup };
  for (const group of [null, [], rows.slice(0, 1), [...rows, rows[0]]]) {
    assert.equal(comparisonCitations(group, picks, ctx), null);
  }
  for (const other of ['current', 'earlier', 'extra']) {
    const mixed = [rows[0], { ...rows[1], section: other }, rows[2]];
    assert.equal(comparisonCitations(mixed, picks, ctx), null);
    assert.equal(comparisonBookmarks(mixed, { bookmarks: [], lookup }), null);
  }
  assert.equal(comparisonCitations(rows, picks.slice(1), ctx), null);
  assert.equal(comparisonCitations([rows[1], rows[1]], [picks[1], picks[1]], ctx), null);
  assert.equal(comparisonCitations(rows, picks, { online: [lookup(picks[2]).citation], lookup }), null);
  assert.deepEqual(ctx.online, []);
});

test('group saving rechecks every available preview and its source binding', () => {
  const { picks, rows, lookup } = onlineGroup();
  const changes = [{ status: 'unavailable' }, { status: 'conflict' }, { status: 'saved' }, { citation: null },
    ...['id', 'title', 'source', 'sourceId', 'url', 'doi'].map(key => ({
      citation: { ...lookup(picks[1]).citation, [key]: 'other' },
    }))];
  for (const patch of changes) {
    const changed = paper => paper === picks[1] ? { ...lookup(paper), ...patch } : lookup(paper);
    assert.equal(comparisonCitations(rows, picks, { online: [], lookup: changed }), null);
  }
  for (const patch of [{ catalogPreview: false }, { isPreprint: true }, { version: 2 }]) {
    const other = [picks[0], { ...picks[1], ...patch }, picks[2]];
    assert.equal(comparisonCitations(rows, other, {
      online: [], lookup: paper => lookup(picks[other.indexOf(paper)]),
    }), null);
  }
});

test('a public comparison can append all bookmarks in one update without replacing existing references', () => {
  const a = p('one'), b = p('two'), c = p('three');
  const sources = { current: [a, c], earlier: [b] };
  const bookmarks = Object.freeze(['older']);
  const context = { bookmarks, resolve: id => id, lookup: () => ({ status: 'available' }) };
  assert.deepEqual(comparisonBookmarks(comparisonRows([b, a], sources), context), ['older', 'two', 'one']);
  assert.deepEqual(comparisonBookmarks(comparisonRows([a, c, b], sources), context), ['older', 'one', 'three', 'two']);
  assert.deepEqual(bookmarks, ['older']);
});

test('one unavailable item, conflicting ID or second storage key rules out saving the group', () => {
  const a = p('one'), b = p('two'), c = p('three');
  const sources = { current: [a, b, c] };
  const rows = comparisonRows([a, b, c], sources);
  const context = { bookmarks: Object.freeze(['older']), resolve: id => id, lookup: () => ({ status: 'available' }) };
  for (const status of ['unavailable', 'conflict', 'saved']) {
    const lookup = item => ({ status: item === b ? status : 'available' });
    assert.equal(comparisonBookmarks(rows, { ...context, lookup }), null);
  }
  for (const target of [null, 'one', 'older', 'other']) {
    const resolve = id => id === 'two' ? target : id;
    assert.equal(comparisonBookmarks(rows, { ...context, resolve }), null);
  }
  for (const section of ['preview', 'extra', 'other']) {
    assert.equal(comparisonBookmarks([rows[0], { paper: b, section }], context), null);
  }
  for (const papers of [[a], [a, a], [a, { ...b }], [a, c, b, a]]) {
    assert.equal(comparisonBookmarks(comparisonRows(papers, sources), context), null);
  }
  assert.deepEqual(context.bookmarks, ['older']);
});

test('export just the public comparison in selection order without abstracts or other papers', async () => {
  const a = p('one', { notes: 'private-note' }), b = p('two'), c = p('three');
  const sources = { current: [p('unselected'), a], earlier: [b], extras: [c] };
  const rows = comparisonRows([c, b, a], sources);
  assert.deepEqual(rows.map(r => r.section), ['extra', 'earlier', 'current']);
  for (const format of ['ris', 'csv']) {
    const { file, count } = await catalogFile(rows, { format });
    const text = await file.text();
    assert.equal(count, 3);
    assert.deepEqual(text.match(/Paper \w+/gu), ['Paper three', 'Paper two', 'Paper one']);
    assert.doesNotMatch(text, /Abstract |private-note|unselected/);
  }
  assert.deepEqual(comparisonRows([b, a], sources).map(r => r.paper), [b, a]);
});

test('the entire comparison is withheld for stale, duplicate, conflicting or unavailable records', () => {
  const a = p('one'), b = p('two'), c = p('three');
  const sources = { current: [a, b, c] };
  for (const list of [[], [a], [a, b, c, a], [a, a], [a, { ...b }], [a, p('private')]]) {
    assert.equal(comparisonRows(list, sources), null);
  }
  for (const patch of [{ doi: a.doi }, { isRetraction: true }, { doi: 'bad' }, { title: '' },
    { source: 'MED', sourceId: '12345', pmid: '54321' }, { url: b.url + '?private=1' },
    { catalogPreview: true }]) {
    const other = { ...b, ...patch };
    assert.equal(comparisonRows([a, other], { current: [a, other] }), null);
  }
});
test('qualification and safe URL allowlist',()=>{assert.equal(canCompare(p('a')),true); for(const url of ['http://doi.org/x','https://evil.org/x','https://doi.org.evil/x','javascript:alert(1)']) assert.equal(canCompare(p('x',{url})),false); assert.equal(canCompare(p('x',{abstract:''})),false); assert.equal(canCompare(p('x',{isRetraction:true})),false);});
test('toggle states, limit, and overlap',()=>{let picks=[]; for(const id of ['a','b','c']) {const r=toggleComparison(picks,p(id)); assert.equal(r.status,'added'); picks=r.picks;} assert.equal(toggleComparison(picks,p('d')).status,'full'); assert.equal(toggleComparison(picks,p('a')).status,'removed'); assert.equal(toggleComparison([p('a')],p('x',{doi:'10.1234/a'})).status,'duplicate'); assert.equal(toggleComparison([],{}).status,'invalid');});
test('comparison keeps the exact source first, with direct DOI and PMC links only for matching records', () => {
  const record = 'https://europepmc.org/article/MED/12345678';
  const doi = 'https://doi.org/10.1234/a';
  const full = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC88000/';
  const article = p('a', { source: 'MED', sourceId: '12345678', pmid: '12345678', pmcid: 'PMC88000',
    url: record, catalogPreview: true });
  const links = paper => Array.from(comparisonReferences(paper, String).matchAll(/href="([^"]+)"/g), m => m[1]);
  const html = comparisonReferences(article, String);
  assert.match(html, /来源题录/);
  assert.deepEqual(links(article), [record, doi, full]);
  assert.equal((html.match(/target="_blank" rel="noopener noreferrer"/g) || []).length, 3);
  assert.deepEqual(links({ ...article, pmcid:null }), [record, doi]);
  assert.deepEqual(links({ ...article, doi:null }), [record, full]);
  const local = { ...article, catalogPreview:false, collection:'Europe PMC', url:doi };
  const correction = p('notice', { source:'MED', sourceId:'43170028', pmid:'43170028',
    doi:'10.3389/fpls.2026.2044500', url:'https://doi.org/10.3389/fpls.2026.2044500' });
  assert.match(comparisonReferences(correction, String), /核对公告/);
  assert.deepEqual(links(local), [doi, full]);
  assert.deepEqual(links({ ...local, collection:'PubMed' }), [doi, full]);
  assert.deepEqual(links({ ...local, collection:'Import' }), [doi]);
  const pmc = { ...article, source:'PMC', sourceId:article.pmcid, url:'https://europepmc.org/article/PMC/PMC88000' };
  assert.deepEqual(links(pmc), [pmc.url, doi, full]);
  assert.deepEqual(links({ ...pmc, pmcid:'PMC999' }), [pmc.url]);
  for (const edit of [{ pmid:'456' }, { sourceId:'1234' }, { source:'PPR' }, { publishedDoi:'10.1234/b' },
    { pmcid: 'PMC1234/extra' }, { version: 2 }, { isPreprint:true }, { publicationType:'preprint' },
    { doi:'10.1234/a?track=1' }, { doi:'10.1234/a/../b' }, { doi:'10.1234/b#c' }, { doi:'10.1234/%2e%2e' }]) {
    assert.deepEqual(links({ ...article, ...edit }), [record]);
  }
  for (const url of [record + '?tracking=1','https://europepmc.org/article/MED/765','https://doi.org/10.1234/b']) {
    assert.deepEqual(links({ ...article, url }), [url]);
  }
});

test('only the exact source version can remain selected', () => {
  const a = p('a'), b = p('b',{version:1}), c = p('c');
  for (const edit of [{id:'copy'}, {version:2}, {abstract:'changed'}, {title:'changed'}, {isRetraction:true},
    {url:'https://doi.org/new'}, {doi:'10.9999/changed'}, {pmid:'1'}]) {
    assert.deepEqual(refreshComparison([b],[{...b,...edit}]),[]);
  }
  assert.deepEqual(refreshComparison([a,b,c],[{...c},{...a}]),[a,c]);
  assert.equal(canCompare(p('x',{url:'https://doi.org:8443/x'})),false);
});

test('refresh never replaces metadata under an open comparison with a different citation', () => {
  const item = p('kept', { collection: 'Europe PMC', source: 'MED', sourceId: '518013', pmid: '518013',
    publishedAt: '2021-01-04', authors: 'Reader R.', journal: 'A journal' });
  for (const edit of [{ provider: 'crossref' }, { source: 'other' }, { sourceId: '518014' },
    { authors: 'Wrong Author' }, { collection: 'PubMed' }, { journal: 'Changed journal' },
    { year: 2022 }, { publishedAt: '2021-02-01' }, { publicationType: 'preprint' }, { isPreprint: true },
    { publishedDoi: '10.1234/another' }, { type: '预印本' }]) {
    const revised = { ...item, ...edit };
    assert.deepEqual(refreshComparison([item], [revised]), []);
    assert.equal(comparisonById([item, revised], item.id), undefined);
  }
  assert.equal(refreshComparison([item], [{ ...item, views: 99 }]).length, 1);
});

test('mismatched identifiers and landing pages block the entire export', () => {
  const a = p('a');
  for (const edit of [{ url: 'https://doi.org/10.1234/not-b' }, { pmid: 'bad' }, { pmcid: '1234' },
    { source: 'PMC', sourceId: 'PMC12345', pmcid: 'PMC65432' }, { url: 'https://pubmed.ncbi.nlm.nih.gov/567/', pmid: '123' },
    { source: 'MED', sourceId: '22', url: 'https://europepmc.org/article/MED/23' }]) {
    const b = p('b', edit);
    assert.equal(comparisonRows([a, b], { current: [a, b] }), null);
  }
});

test('short titles sharing a PMC identifier or a single archive record count as one paper', () => {
  for (const extra of [{ pmcid: 'PMC3124' }, { source: 'PPR', sourceId: 'PPR3124' }]) {
    const a = p('a', { title: 'Brief report', ...extra });
    const b = p('b', { title: 'Another title', ...extra });
    assert.equal(toggleComparison([a], b).status, 'duplicate');
  }
});
test('an ambiguous selection never silently switches between a preview and a local record', () => {
  const a = p('same-id'), b = { ...a, catalogPreview: true, abstract: 'Online abstract' };
  assert.equal(comparisonById([a, b], a.id), undefined);
  assert.deepEqual(refreshComparison([b], [a, b]), []);
  assert.equal(comparisonById([a, { ...a }], a.id), a);
  assert.equal(comparisonById([b], b.id), b);
});

test('comparison saves use public records, distinguish earlier bookmarks and refuse conflicting versions', () => {
  const preview = { ...p('epmc-preview:9'), catalogPreview: true, title: 'A verified article',
    source: 'MED', sourceId: '12345', pmid: '12345', doi: '10.1000/checked' };
  const citation = { id: 'doi:10.1000/checked', title: preview.title, doi: preview.doi, source: 'MED', sourceId: '12345' };
  const shelf = { bookmarks: [], online: [] };
  const action = (extra = {}) => comparisonBookmark(preview, { ...shelf, citation, ...extra });
  assert.equal(action().status, 'available');
  assert.equal(action({citation:null}).status, 'unavailable');
  assert.equal(action({bookmarks:['pmid:12345']}).status, 'saved');
  const earlier = { ...citation, id: 'local-older', pmid: '12345' };
  assert.equal(action({local:[earlier]}).status, 'saved');
  assert.equal(action({local:[{ ...earlier, title:'Different title' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, id: 'other', source: undefined, pmid: '12345' }]}).status, 'saved');
  assert.equal(action({online:[{ ...citation, title:'Contradictory record' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, sourceId:'999' }]}).status, 'conflict');
  assert.equal(action({online:[{ ...citation, sourceId:'999', id:'other', doi:'10.1000/other' }]}).status, 'available');
  assert.equal(comparisonBookmark(p('other'), { ...shelf, bound: new Set(['other']) }).status, 'saved');
  assert.equal(comparisonBookmark(p('other'), shelf).status, 'available');
});
