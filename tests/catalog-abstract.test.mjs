import test from 'node:test';
import assert from 'node:assert/strict';
import { abstractQuery, canReopenAbstract, createAbstractReader, requestCatalogAbstract, verifyCatalogAbstract } from '../dist/catalog-abstract.js';
import { canCompare, comparisonBookmark, comparisonCitations, comparisonRows, refreshComparison, toggleComparison } from '../dist/compare-selection.js';
import { catalogCitation } from '../dist/library-catalog.js';
import { onlineCitation } from '../dist/online-search.js';

const item = { id: 'doi:10.4444/item', title: 'A verified article — with two parts.', pmid: '123456', doi: '10.4444/item',
  source: 'MED', sourceId: '123456', pmcid: 'PMC123456', url: 'https://example.invalid/' };
const origin = { id: item.pmid, source: 'MED', pmid: item.pmid, title: 'A verified article-with two parts',
  authorString: 'A. Reader', pmcid: item.pmcid, doi: item.doi, abstractText: '<p>One &amp; two.</p>' };
const response = (...rows) => ({ hitCount: rows.length, resultList: { result: rows } });
const json = (...rows) => Response.json(response(...rows));
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const open = (reader, citation = item) => reader.activate(citation, 'open');

test('only an original Europe PMC MED or PMC bookmark can reopen from the shelf', () => {
  const med = { ...item, url: 'https://europepmc.org/article/MED/123456' };
  const pmc = { ...med, pmid: null, source: 'PMC', sourceId: med.pmcid, url: 'https://europepmc.org/article/PMC/PMC123456' };
  assert.equal(canReopenAbstract(med), true);
  assert.equal(canReopenAbstract(pmc), true);
  assert.equal(canReopenAbstract({ ...med, doi: null, id: 'epmc:MED:123456' }), true);
  for (const value of [undefined, {}, item, { ...pmc, pmcid: 'PMC800' }, ...[
    { title: '' }, { source: 'PPR' }, { sourceId: '154' }, { sourceId: '123456&extra' },
    { pmid: '678' }, { id: 'doi:10.4444/other' }, { url: med.url + '?extra' },
    { doi: 'malformed' }, { provider: 'pubmed' }, { version: 2 }, { isPreprint: true },
    { publicationType: 'preprint' }, { abstract: 'Already available' }, { isRetraction: true }
  ].map(edit => ({ ...med, ...edit }))]) assert.equal(canReopenAbstract(value), false);
});

test('removing a saved paper cancels just its pending request and does not retain the late result', async () => {
  const waits = [], signals = [];
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async (url, { signal }) => {
    signals.push(signal);
    return new Promise(resolve => waits.push(resolve));
  } });
  const other = { ...item, id:'doi:10.4444/other', doi:'10.4444/other', pmid:'54321', sourceId:'54321', title:'Other' };
  const first = open(reader), second = open(reader, other);
  reader.stop(item);
  assert.deepEqual(signals.map(signal => signal.aborted), [true,false]);
  waits[0](json(origin));
  waits[1](json({ ...origin, doi:other.doi, pmid:other.pmid, id:other.pmid, title:other.title }));
  await Promise.all([first,second]);
  assert.deepEqual(reader.comparable().map(p => p.pmid), [other.pmid]);
  assert.doesNotMatch(reader.markup(item), /original-abstract|展开在线摘要/);
  assert.match(reader.markup(other), /original-abstract/);
});

test('an explicit online preview sends only validated identifiers, with no reader or account information', async () => {
  assert.equal(abstractQuery(item), 'SRC:MED AND EXT_ID:123456');
  assert.equal(abstractQuery({ doi: item.doi }), 'DOI:"10.4444/item"');
  assert.equal(abstractQuery({ source: 'PPR', sourceId: 'PPR999' }), 'SRC:PPR AND EXT_ID:PPR999');
  assert.equal(abstractQuery({ pmid: item.pmid }), 'SRC:MED AND EXT_ID:123456');
  for (const bad of [{ ...item, sourceId: '654321' }, { ...item, source: 'OTHER' }, { doi: '10.4444/quote"OR' },
    { pmid: 'ABC' }, { pmid: '123 OR 456' }, { url: item.url }, { ...item, isRetraction: true }]) {
    assert.equal(abstractQuery(bad), null);
    assert.equal((await requestCatalogAbstract(bad, { fetchImpl: () => assert.fail() })).status, 'unverified');
  }
  let call;
  const result = await requestCatalogAbstract(item, { fetchImpl: async (url, options) => {
    call = { url: new URL(url), options };
    return json(origin);
  } });
  assert.equal(call.url.origin, 'https://www.ebi.ac.uk');
  assert.equal(call.url.pathname, '/europepmc/webservices/rest/search');
  assert.deepEqual(Object.fromEntries(call.url.searchParams), { query: 'SRC:MED AND EXT_ID:123456', format: 'json', resultType: 'core', pageSize: '3' });
  assert.equal(call.options.credentials, 'omit');
  assert.equal(call.options.referrerPolicy, 'no-referrer');
  assert.equal(call.options.redirect, 'error');
  assert.equal(call.options.cache, 'no-store');
  assert.equal(result.status, 'ready');
  assert.equal(result.abstract, 'One & two.');
  assert.equal(result.url, 'https://europepmc.org/article/MED/123456');
  assert.equal(result.authors, 'A. Reader');
  assert.equal(item.abstract, undefined);
});

test('the same DOI never overrides conflicting authoring records, preprint IDs, titles or withdrawal flags', () => {
  for (const change of [{ id: '7' }, { pmid: '1234567' }, { doi: '10.4444/different' }, { pmcid: 'PMC321' },
    { source: 'PPR' }, { title: 'A verified article with a different title.' }, { abstractText: 'x'.repeat(100001) }]) {
    assert.equal(verifyCatalogAbstract(item, response({ ...origin, ...change })).status, 'unverified');
  }
  for (const change of [{ isRetracted: 'Y' }, { retracted: true }, { isRetraction: true }, { title: 'Retraction: old paper' },
    { pubTypeList: { pubType: ['Retracted Publication'] } }, { pubTypeList: { pubType: ['Published Erratum'] } }]) {
    assert.equal(verifyCatalogAbstract(item, response({ ...origin, ...change })).status, 'warning');
  }
  assert.equal(verifyCatalogAbstract(item, response(origin, origin)).status, 'unverified');
  assert.equal(verifyCatalogAbstract(item, { ...response(origin), hitCount: 2 }).status, 'unverified');
  assert.equal(verifyCatalogAbstract(item, response({ ...origin, abstractText: ' ' })).status, 'missing');
  assert.equal(verifyCatalogAbstract(item, response()).status, 'missing');
  assert.equal(verifyCatalogAbstract({ doi: item.doi, title: item.title }, response(origin)).status, 'ready');
});

test('network faults, oversized content, malformed JSON and rate limits cannot become preview text', async () => {
  for (const bad of [new Response('false', { status: 502 }), new Response('{"'), new Response(' '.repeat(2_000_001)),
    new Response('invalid', { headers: { 'content-length': '2500000' } })]) {
    assert.equal((await requestCatalogAbstract(item, { fetchImpl: async () => bad })).status, 'failed');
  }
  const limited = await requestCatalogAbstract(item, { fetchImpl: async () => new Response('blocked', { status: 429 }) });
  assert.equal(limited.status, 'limited');
});

test('no preview on render, successful reads stay in memory, titles are part of the key and retry is explicit', async () => {
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () =>
    ++calls === 1 ? new Response('', { status: 503 }) : json(origin) });
  assert.match(reader.markup(item), /在线摘要/);
  assert.equal(calls, 0);
  await open(reader);
  assert.match(reader.markup(item), /重试/);
  await reader.activate(item, 'retry');
  assert.match(reader.markup(item), /One &amp; two/);
  reader.reset();
  assert.doesNotMatch(reader.markup(item), /One &amp; two/);
  await open(reader);
  assert.equal(calls, 2);
  const changed = { ...item, title: 'Other title' };
  assert.doesNotMatch(reader.markup(changed), /One &amp; two/);
  await open(reader, changed);
  assert.equal(calls, 3);
  assert.doesNotMatch(reader.markup(changed), /One &amp; two/);
});

test('an old response after cancel or a search change cannot replace a new result', async () => {
  const requests = [];
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: (_, { signal }) =>
    new Promise(resolve => requests.push({ signal, resolve })) });
  const p1 = open(reader);
  await open(reader);
  assert.equal(requests.length, 1);
  await reader.activate(item, 'close');
  assert.equal(requests[0].signal.aborted, true);
  const p2 = open(reader);
  requests[1].resolve(json(origin)); await p2;
  requests[0].resolve(json({ ...origin, abstractText: 'Stale content.' })); await p1;
  assert.match(reader.markup(item), /One &amp; two/);
  assert.doesNotMatch(reader.markup(item), /Stale/);
  const p3 = open(reader, { ...item, title: 'Unrelated' });
  reader.reset();
  assert.ok(requests[2].signal.aborted);
  requests[2].resolve(json(origin)); await p3;
  assert.doesNotMatch(reader.markup(item), /One &amp; two/);
});

test('a contradictory source number cannot enter a preview through a DOI match', () => {
  const doiOnly = { doi: item.doi, title: item.title };
  for (const edit of [{ pmid: '7777' }, { source: 'PMC', id: 'PMC999' }]) {
    assert.equal(verifyCatalogAbstract(doiOnly, response({ ...origin, ...edit })).status, 'unverified');
  }
});

test('only verified previews can be selected across searches without storing the text on the citation', async () => {
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, compare: p => 'pick-' + p.id,
    fetchImpl: async () => { calls++; return json(origin); } });
  assert.doesNotMatch(reader.markup(item), /pick-/);
  const citation = { ...item, publishedAt: '1990', privateNote: 'do not copy' };
  await open(reader, citation);
  const [preview] = reader.comparable();
  assert.match(reader.markup(citation), /pick-/);
  assert.doesNotMatch(reader.markup({ ...citation, publishedAt: '2019' }), /pick-/);
  assert.doesNotMatch(reader.markup({ ...citation, isPreprint: true }), /pick-/);
  assert.ok(canCompare(preview));
  assert.notEqual(preview.id, item.id);
  assert.equal(preview.url, 'https://europepmc.org/article/MED/123456');
  assert.equal(preview.abstract, 'One & two.');
  assert.equal(preview.publishedAt, '1990');
  assert.equal(preview.privateNote, undefined);
  assert.equal(citation.abstract, undefined);
  reader.reset();
  assert.doesNotMatch(reader.markup(citation), /pick-/);
  assert.deepEqual(refreshComparison([preview], reader.comparable()), [preview]);
  assert.deepEqual(refreshComparison([preview], [{ ...preview, sourceId: '7777' }]), []);
  await open(reader, citation);
  assert.equal(calls, 1);
  assert.equal(toggleComparison([preview], { ...item, abstract: 'Local abstract', url: 'https://doi.org/10.4444/item' }).status, 'duplicate');
});

test('mismatched, missing, flagged and corrected records cannot enter the comparison', async () => {
  for (const edit of [{ title: 'Different title' }, { abstractText: '' }, { isRetracted: true },
    { commentCorrectionList: { commentCorrection: [{ type: 'ErratumIn', source: 'MED', id: '123457' }] } }]) {
    const reader = createAbstractReader({ esc, repaint() {}, notify() {}, compare: () => 'pick-me',
      fetchImpl: async () => json({ ...origin, ...edit }) });
    await open(reader);
    assert.deepEqual(reader.comparable(), []);
    assert.doesNotMatch(reader.markup(item), /pick-me/);
  }
});

test('a verified preview can be saved from a later search only as its original public citation', async () => {
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => json(origin) });
  await open(reader, { ...item, privateNote: 'local only' });
  const [paper] = reader.comparable();
  reader.reset();
  const citation = reader.citationFor(paper);
  assert.equal(citation.id, item.id);
  assert.equal(citation.title, item.title);
  assert.equal(citation.sourceId, item.sourceId);
  assert.equal(citation.url, 'https://europepmc.org/article/MED/123456');
  assert.equal(citation.abstract, undefined);
  assert.equal(citation.privateNote, undefined);
  assert.equal(reader.citationFor({ ...paper, title: 'Another paper' }), undefined);
  assert.equal(reader.citationFor(undefined), undefined);
});

test('saving two or three verified abstracts keeps the original citations, not the export overlay', async () => {
  const source = [1, 2, 3].map(n => ({
    ...origin, id: String(111 + n), pmid: String(111 + n), pmcid: 'PMC' + (211 + n), doi: '10.1234/paper-' + n,
    title: 'Separate record ' + n, authorString: 'Van Dyke ABCDE.',
    authorList: { author: [{ fullName: 'Van Dyke ABCDE', lastName: 'Van Dyke', initials: 'ABCDE' }] },
  }));
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => json(source[calls++]) });
  for (const record of source) {
    await open(reader, { ...catalogCitation({ ...record, sourceId: record.id, authorString: '', publishedAt: '2020-03-16' }),
      privateNote: 'do not keep' });
  }
  const existing = Object.freeze([onlineCitation(item)]);
  const lookup = paper => comparisonBookmark(paper, { citation: reader.citationFor(paper), bookmarks: [], online: existing });
  const chosen = reader.comparable().toReversed();
  assert.equal(chosen.length, 3);
  for (const picks of [chosen.slice(0, 2), chosen]) {
    const rows = comparisonRows(picks, { preview: reader.comparisonRow });
    assert(rows.every(row => row.paper.authors && row.paper.pmid && row.paper.pmcid));
    const next = comparisonCitations(rows, picks, { online: existing, lookup });
    assert.deepEqual(next, [...existing, ...picks.map(reader.citationFor)]);
    for (const [i, saved] of next.slice(1).entries()) {
      assert.equal(saved, reader.citationFor(picks[i]));
      assert.equal(saved.authors, '');
      assert.equal(saved.publishedAt, '2020-03-16');
      assert(!saved.pmid && !saved.pmcid && !saved.abstract && !saved.privateNote && !saved.provider);
    }
    assert.equal(comparisonCitations(rows, picks.map(p => ({ ...p })), { online: existing, lookup }), null);
    assert.equal(comparisonCitations(rows, picks.toReversed(), { online: existing, lookup }), null);
  }
  assert.equal(existing.length, 1);
  assert.equal(calls, 3);
});

test('five initials require a matching structured source and stay in the current comparison session', async () => {
  const authorString = 'Lane RT, Van Dyke ABCDE, Wong M.';
  const author = [{ fullName: 'Lane RT', lastName: 'Lane', initials: 'RT' },
    { fullName: 'Van Dyke ABCDE', lastName: 'Van Dyke', initials: 'ABCDE' },
    { fullName: 'Wong M', lastName: 'Wong', initials: 'M' }];
  const create = people => createAbstractReader({ esc, repaint() {}, notify() {},
    fetchImpl: async () => json({ ...origin, authorString, authorList: { author: people } }) });
  const reader = create(author);
  await open(reader);
  assert.equal(reader.exportByline(item, item), authorString);
  assert.equal(reader.forBookmark(item), item);
  const saved = reader.citationFor(reader.comparable()[0]);
  assert.ok(saved && !saved.authors);
  const preview = reader.comparable()[0];
  const row = reader.comparisonRow(preview);
  assert.equal(row.section, 'preview');
  assert.equal(row.paper.authors, authorString);
  assert.equal(row.fromPreviewByline, true);
  assert.equal(row.paper.pmid, item.pmid);
  assert.equal(row.paper.pmcid, item.pmcid);
  assert.equal(row.paper.doi, item.doi);
  assert.ok(!row.paper.abstract && !row.paper.catalogPreview);
  assert.equal(reader.comparisonRow({ ...preview }), null);
  assert.equal(reader.comparisonRow(null), null);
  const conflicting = create(author);
  await open(conflicting, { ...item, authors: 'Other AU.' });
  assert.equal(conflicting.comparisonRow(conflicting.comparable()[0]), null);
  const versioned = create(author);
  await open(versioned, { ...item, version: 2 });
  const dated = versioned.comparisonRow(versioned.comparable()[0]);
  assert.equal(dated.paper.version, 2);
  assert.equal(dated.paper.authors, '');
  assert.equal(dated.fromPreviewByline, false);
  assert.equal(reader.exportByline(saved, item), authorString);
  assert.equal(reader.exportByline({ ...saved, title: 'Unrelated paper' }, item), '');
  assert.equal(reader.exportByline(saved, { ...item, pmcid: 'PMC3355' }), '');
  assert.equal(create(author).exportByline(saved, item), '');
  for (const people of [undefined, author.slice().reverse(), [author[0], { ...author[1], initials: 'ABCDEZ' }, author[2]]]) {
    const changed = create(people);
    await open(changed);
    assert.equal(changed.exportByline(item, item), '');
    const unverified = changed.comparisonRow(changed.comparable()[0]);
    assert.equal(unverified.fromPreviewByline, false);
    assert.equal(unverified.paper.authors, '');
  }
});

test('do not infer a longer byline through two different saved citation matches', async () => {
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => {
    const initials = ++calls === 1 ? 'ABCDE' : 'AB';
    const fullName = 'Watson ' + initials;
    return json({ ...origin, authorString: fullName + '.', authorList: { author: [{ fullName, lastName: 'Watson', initials }] } });
  } });
  await open(reader);
  const saved = reader.citationFor(reader.comparable()[0]);
  await open(reader, { ...item, pmcid: null });
  assert.equal(calls, 2);
  assert.equal(reader.exportByline(saved, item), '');
});

test('full name spellings are available only for live verified previews, never citations or exports', async () => {
  const author = [
    { lastName: 'Nguyễn', firstName: 'Huy', initials: 'H', fullName: 'Nguyễn H' },
    { lastName: 'O’Brien', firstName: 'Tracy M', initials: 'TM', fullName: 'O’Brien TM' },
    { lastName: 'Gray', firstName: 'Elaine', initials: 'E', fullName: 'Gray E' },
  ];
  const row = { ...origin, authorString: 'Nguyễn H, O’Brien TM, Gray E.', authorList: { author } };
  const create = () => createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => json(row) });
  const reader = create();
  await open(reader);
  const [paper] = reader.comparable();
  const names = reader.comparisonNames(paper);
  assert.deepEqual(names, ['Nguyễn, Huy', 'O’Brien, Tracy M', 'Gray, Elaine']);
  assert(Object.isFrozen(names));
  assert.deepEqual(reader.comparisonNames({ ...paper }), []);
  assert.deepEqual(create().comparisonNames(paper), []);
  for (const data of [paper, reader.comparisonRow(paper), reader.citationFor(paper), reader.forBookmark(item),
    verifyCatalogAbstract(item, response(row))]) {
    assert(data);
    assert.doesNotMatch(JSON.stringify(data), /Huy|Tracy|Elaine/);
  }
  assert.equal(reader.forBookmark(item).authors, row.authorString);
  const other = { ...item, authors: 'Other XX.' };
  const different = create();
  await open(different, other);
  assert.deepEqual(different.comparisonNames(different.comparable()[0]), []);
});

test('unaccounted middle initials cannot turn different bylines into matching names', async () => {
  for (const [initials, firstName, accepted] of [
    ['JM', 'John', false], ['JR', 'John', false], ['JM', 'John R', false],
    ['J', 'John M', false], ['JM', 'John M.', true], ['JP', 'Jean-Paul', true],
  ]) {
    const person = { lastName: 'Smith', firstName, initials, fullName: 'Smith ' + initials };
    const row = { ...origin, authorString: person.fullName + '.', authorList: { author: [person] } };
    const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => json(row) });
    await open(reader);
    const [preview] = reader.comparable();
    assert.equal(reader.forBookmark(item).authors, row.authorString);
    assert.deepEqual(reader.comparisonNames(preview), accepted ? ['Smith, ' + firstName] : [], row.authorString);
  }
});

test('initials, ambiguous, incomplete and disallowed author lists do not support name comparisons', async () => {
  const author = { fullName: 'Gray E', lastName: 'Gray', firstName: 'Elaine', initials: 'E' };
  const row = { ...origin, authorString: 'Gray E.', authorList: { author: [author] } };
  const cases = [ { pubTypeList: { pubType: ['Preprint'] } }, { authorString: 'Other E.' }, { pmcid: undefined },
    { authorList: { author: [{ ...author, lastName: ['Gray'] }] } },
    { authorList: { author: [{ ...author, initials: ['E'] }] } },
    { authorString: 'Gray E, Gray E.', authorList: { author: [author, author] } },
    ...[undefined, 'E', 'E.', 'EL', 'Martha', 'Elaine<script>', 'E' + 'x'.repeat(200)].map(firstName =>
      ({ authorList: { author: [{ ...author, firstName }] } })) ];
  for (const change of cases) {
    const reader = createAbstractReader({ esc, repaint() {}, notify() {},
      fetchImpl: async () => json({ ...row, ...change }) });
    await open(reader);
    assert.equal(reader.comparable().length, 1);
    assert.deepEqual(reader.comparisonNames(reader.comparable()[0]), []);
  }
});

test('direct history exports require the exact MED preview and leave the citation untouched', async () => {
  const paper = { ...item, publishedAt: '2001-01-02', provider: 'europepmc', authors: '' };
  const names = [{ fullName: 'Lee J', lastName: 'Lee', initials: 'J' },
    { fullName: 'Taylor ABCDE', lastName: 'Taylor', initials: 'ABCDE' }];
  const authorString = 'Lee J, Taylor ABCDE.';
  let requests = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {},
    fetchImpl: async () => { requests++; return json({ ...origin, authorString, authorList: { author: names } }); } });
  assert.equal(reader.historyByline(paper), '');
  const citation = catalogCitation(paper);
  await open(reader, citation);
  assert.equal(reader.historyByline(paper), authorString);
  await reader.activate(citation, 'close');
  reader.reset();
  assert.equal(reader.historyByline(paper), authorString);
  for (const change of [{ title: 'Different title' }, { pmid: '54321' }, { pmcid: 'PMC987654' },
    { pmcid: null }, { doi: '10.1234/other' }, { doi: null }, { publishedAt: '2000-02-02' }, { authors: 'Other AB.' },
    { sourceId: '98765' }, { source: 'PMC' }, { provider: 'pubmed' }, { isPreprint: true },
    { publicationType: 'preprint' }, { version: 2 }, { isRetraction: true }]) {
    assert.equal(reader.historyByline({ ...paper, ...change }), '', JSON.stringify(change));
  }
  assert.equal(requests, 1);
  assert.equal(paper.authors, '');
  assert.equal(citation.authors, '');
});

test('closed previews stop contributing to history exports when their cache entry expires', async () => {
  const paper = { ...item, provider: 'europepmc', doi: null, pmcid: null };
  const person = { fullName: 'Lee J', lastName: 'Lee', initials: 'J' };
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async url => {
    const id = new URL(url).searchParams.get('query').split(':').at(-1);
    return json({ ...origin, pmid: id, id, pmcid: null, doi: null,
      authorString: 'Lee J.', authorList: { author: [person] } });
  } });
  for (let i = 0; i <= 40; i++) {
    const pmid = String(Number(paper.pmid) + i);
    const next = { ...paper, pmid, sourceId: pmid };
    assert.equal(reader.historyByline(next), '');
    const citation = catalogCitation(next);
    await open(reader, citation);
    await reader.activate(citation, 'close');
    assert.equal(reader.historyByline(next), 'Lee J.');
  }
  assert.equal(reader.historyByline(paper), '');
});

test('a visible abstract alone or an inconsistent list cannot supply a history byline', async () => {
  const paper = { ...item, provider: 'europepmc' };
  const person = { fullName: 'Lee J', lastName: 'Lee', initials: 'J' };
  for (const change of [{ authorList: undefined }, { authorString: 'Lee J, et al.' },
    { authorList: { author: [{ ...person, initials: 'C' }] } }, { isRetracted: 'Y' },
    { pubTypeList: { pubType: ['preprint'] } }, { abstractText: '' }, { pmcid: 'PMC99999' }]) {
    const reader = createAbstractReader({ esc, repaint() {}, notify() {},
      fetchImpl: async () => json({ ...origin, authorString: 'Lee J.', authorList: { author: [person] }, ...change }) });
    await open(reader, catalogCitation(paper));
    assert.equal(reader.historyByline(paper), '');
  }
});

test('only an intact MED author list can fill an empty bookmark from the exact verified preview', async () => {
  const authorString = 'Nguyễn H, O’Brien TM.';
  const author = [{ fullName: 'Nguyễn H', lastName: 'Nguyễn', initials: 'H' },
    { fullName: 'O’Brien TM', lastName: 'O’Brien', initials: 'TM' }];
  const reader = createAbstractReader({ esc, repaint() {}, notify() {},
    fetchImpl: async () => json({ ...origin, authorString, authorList: { author } }) });
  assert.equal(reader.forBookmark(item), item);
  await open(reader);
  const [paper] = reader.comparable();
  const direct = reader.forBookmark(item);
  assert.equal(direct.authors, authorString);
  assert.equal(reader.exportByline(item, item), authorString);
  for (const change of [{ pmid: '123' }, { doi: '10.4444/other' }, { pmcid: 'PMC999' }]) {
    assert.equal(reader.exportByline(item, { ...item, ...change }), '');
  }
  assert.equal(reader.exportByline({ ...item, title: 'Other' }, item), '');
  assert.equal(item.authors, undefined);
  assert.equal(direct.abstract, undefined);
  assert.equal(direct.authorList, undefined);
  assert.equal(reader.forBookmark({ ...item, authors: 'Already A.' }).authors, 'Already A.');
  for (const changes of [{ title: 'Other' }, { sourceId: '100' }, { pmcid: 'PMC99' }, { version: 2 },
    { isPreprint: true }, { provider: 'pubmed' }]) {
    const other = { ...item, ...changes };
    assert.equal(reader.forBookmark(other), other);
  }
  reader.reset();
  assert.equal(reader.citationFor(paper).authors, authorString);
  assert.equal(reader.citationFor(paper).abstract, undefined);
});

test('do not reconstruct, shorten or reorder an ambiguous byline to fit the saved fields', async () => {
  const author = { fullName: 'Taylor RT', lastName: 'Taylor', initials: 'RT' };
  const by = { ...origin, authorString: 'Taylor RT.', authorList: { author: [author] } };
  for (const changes of [{ authorList: undefined }, { authorString: 'Taylor RT, et al.' },
    { authorList: { author: [author, author] } }, { authorList: { author: [{ ...author, initials: 'T' }] } },
    { pubTypeList: { pubType: ['Preprint'] } }, { pmcid: undefined },
    { authorString: 'Taylor RT, '.repeat(200) + 'Taylor RT.', authorList: { author: Array(201).fill(author) } }]) {
    const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () => json({ ...by, ...changes }) });
    await open(reader);
    assert.equal(reader.forBookmark(item), item);
    assert.equal(reader.citationFor(reader.comparable()[0])?.authors || '', '');
  }
  const authorString = Array(82).fill('Taylor RT').join(', ') + '.';
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () =>
    json({ ...by, authorString, authorList: { author: Array(82).fill(author) } }) });
  await open(reader);
  assert.equal(reader.forBookmark(item).authors, authorString);
  assert.match(reader.markup(item), /…/);
});

const record = { ...item, provider: 'europepmc', publishedAt: '2008-03-02', year: '2008', journal: 'Journal' };
const archived = catalogCitation(record);
const restored = onlineCitation(archived);
const structured = { ...origin, authorString: 'Lee J.',
  authorList: { author: [{ fullName: 'Lee J', lastName: 'Lee', initials: 'J' }] } };

test('a verified MED preview crosses between restored bookmarks and history only on explicit open', async () => {
  for (const [first, second] of [[archived, restored], [restored, archived]]) {
    let calls = 0;
    const reader = createAbstractReader({ esc, repaint() {}, notify() {},
      fetchImpl: async () => { calls++; return json(structured); } });
    await open(reader, first);
    const [preview] = reader.comparable();
    reader.reset();
    assert.match(reader.markup(second), /展开在线摘要/);
    assert.doesNotMatch(reader.markup(second), /One &amp; two/);
    if (first === restored) assert.equal(reader.historyByline(record), '');
    await open(reader, second);
    assert.equal(calls, 1);
    assert.match(reader.markup(second), /One &amp; two/);
    assert.equal(reader.historyByline(record), structured.authorString);
    assert.equal(reader.comparable().length, 1);
    assert.equal(reader.comparable()[0], preview);
    assert.equal(reader.comparisonRow(preview).paper.authors, structured.authorString);
    assert(!('abstract' in reader.citationFor(preview)));
    await reader.activate(second, 'close');
    assert.doesNotMatch(reader.markup(second), /One &amp; two/);
    await open(reader, first);
    assert.equal(calls, 1);
  }
});

test('a single archival ISSN may be absent from the restored form, but conflicting serial sets cannot cross', async () => {
  for (const [serial, other, expected] of [
    ['2296-861X', undefined, 1], ['0017-5749,1468-3288', '0017-5749,1468-3288', 1],
    ['0017-5749,1468-3288', '2296-861X,2072-6643', 2], ['2296-861X', '2072-6643', 2],
    ['malformed', undefined, 2],
  ]) {
    const source = { ...archived, issn: serial };
    const saved = { ...restored, issn: other };
    for (const [first, second] of [[source, saved], [saved, source]]) {
      let calls = 0;
      const reader = createAbstractReader({ esc, repaint() {}, notify() {},
        fetchImpl: async () => { calls++; return json(structured); } });
      await open(reader, first);
      reader.reset();
      await open(reader, second);
      assert.equal(calls, expected);
      assert.equal(first.issn, first === source ? serial : other);
      assert.equal(second.issn, first === source ? other : serial);
    }
  }
});

test('restored previews do not bridge changed records, alerts, failed reads or ambiguous IDs', async () => {
  for (const changed of [
    { title: 'Different title' }, { pmcid: null }, { pmcid: 'PMC5555' }, { doi: null },
    { publishedAt: '2008-03-03' }, { version: 1 }, { isPreprint: true }, { authors: 'Other J.' },
    { journal: 'Other journal' }, { year: '2011' }, { url: 'https://example.invalid/' },
  ]) {
    let calls = 0;
    const reader = createAbstractReader({ esc, repaint() {}, notify() {},
      fetchImpl: async () => { calls++; return json(structured); } });
    await open(reader, restored);
    reader.reset();
    await open(reader, { ...archived, ...changed });
    assert.equal(calls, 2, JSON.stringify(changed));
  }
  for (const row of [{ ...origin, retracted: 'Y' }, { ...origin, pmid: null }, { ...origin, pmcid: null },
    { ...origin, pubTypeList: { pubType: ['preprint'] } }, null]) {
    let calls = 0;
    const reader = createAbstractReader({ esc, repaint() {}, notify() {},
      fetchImpl: async () => ++calls > 1 ? json(structured) : row ? json(row) : new Response('', { status: 429 }) });
    await open(reader, restored);
    reader.reset();
    await open(reader, archived);
    assert.equal(calls, 2);
  }
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {},
    fetchImpl: async () => { calls++; return json(structured); } });
  await open(reader, archived);
  await open(reader, { ...archived, pmcid: null });
  reader.reset();
  await open(reader, restored);
  assert.equal(calls, 3);
});

test('a preview in the second view remains visible and expires as one of the forty results', async () => {
  let calls = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async url => {
    calls++;
    const id = new URL(url).searchParams.get('query').split(':').at(-1);
    return json(id === item.pmid ? structured : { ...origin, id, pmid: id, title: 'Record ' + id });
  } });
  await open(reader, archived);
  const [first] = reader.comparable();
  reader.reset();
  await open(reader, restored);
  async function extra(i) {
    const other = { id: 'other-' + i, pmid: String(i), title: 'Record ' + i };
    await open(reader, other);
    reader.stop(other);
  }
  for (let i = 1; i <= 40; i++) await extra(i);
  assert.match(reader.markup(restored), /One &amp; two/);
  assert.equal(reader.comparable().length, 40);
  assert.equal(calls, 41);
  reader.reset();
  await extra(41);
  assert.equal(reader.citationFor(first), undefined);
  await open(reader, restored);
  assert.equal(calls, 43);
});

test('an evicted preview cannot survive as a stale comparison or acquire another record’s text', async () => {
  let count = 0;
  const reader = createAbstractReader({ esc, repaint() {}, notify() {}, fetchImpl: async () =>
    json({ ...origin, id: String(++count), pmid: String(count), doi: '10.4444/' + count, title: 'Record ' + count }) });
  let first;
  for (let i = 1; i <= 41; i++) {
    await open(reader, { id: 'test-' + i, pmid: String(i), title: 'Record ' + i });
    if (i === 1) first = reader.comparable()[0];
    reader.reset();
  }
  assert.equal(reader.comparable().length, 40);
  assert.deepEqual(refreshComparison([first], reader.comparable()), []);
  assert.equal(reader.citationFor(first), undefined);
});
