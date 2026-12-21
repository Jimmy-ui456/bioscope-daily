import test from 'node:test';
import assert from 'node:assert/strict';
import { abstractQuery, createAbstractReader, requestCatalogAbstract, verifyCatalogAbstract } from '../dist/catalog-abstract.js';

const item = { id: 'doi:10.4444/item', title: 'A verified article — with two parts.', pmid: '123456', doi: '10.4444/item',
  source: 'MED', sourceId: '123456', pmcid: 'PMC123456', url: 'https://example.invalid/' };
const origin = { id: item.pmid, source: 'MED', pmid: item.pmid, title: 'A verified article-with two parts',
  authorString: 'A. Reader', pmcid: item.pmcid, doi: item.doi, abstractText: '<p>One &amp; two.</p>' };
const response = (...rows) => ({ hitCount: rows.length, resultList: { result: rows } });
const json = (...rows) => Response.json(response(...rows));
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const open = (reader, citation = item) => reader.activate(citation, 'open');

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
