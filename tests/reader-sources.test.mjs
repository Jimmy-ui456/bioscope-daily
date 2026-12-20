import test from 'node:test';
import assert from 'node:assert/strict';
import { readerSource, loadReaderSources, saveReaderSources, appendReaderSource } from '../dist/reader-sources.js';

const journal = { kind: 'journal', name: 'Nature Methods' };
const site = { kind: 'site', name: 'Nature', url: 'https://www.nature.com/' };
test('journal and site are separate, canonical and bounded', () => {
  assert.deepEqual(readerSource({ ...journal, url: 'not retained' }), journal);
  assert.deepEqual(readerSource({ ...site, url: 'https://WWW.NATURE.COM' }), site);
  assert.throws(() => appendReaderSource([journal], { ...journal, name: ' nature  METHODS ' }));
  assert.throws(() => appendReaderSource([site], { ...site, name: 'Other' }));
  assert.throws(() => appendReaderSource(Array(30).fill(site), journal));
});
test('invalid private site entries cannot create arbitrary actions', () => {
  for (const url of ['javascript:alert(1)', 'http://example.org', '//a.b', 'https://user:pass@example.org', 'https://', 'data:text/html,a', 'https://ex ample.com', 'https://a.b\\@example.org']) {
    assert.throws(() => readerSource({ ...site, url }));
  }
  for (const name of ['', ' ', '\n', 'a'.repeat(161), '\u202eabc']) assert.throws(() => readerSource({ ...journal, name }));
});
test('save and restore without overwriting stale or unreadable data', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_, data) => { raw = data; } };
  const first = loadReaderSources(storage, 'sources');
  const next = saveReaderSources(storage, 'sources', first, [site, journal]);
  assert.deepEqual(loadReaderSources(storage, 'sources'), next);
  assert.throws(() => saveReaderSources(storage, 'sources', first, []));
  assert.deepEqual(JSON.parse(raw), [site, journal]);
  raw = '{bad';
  assert.throws(() => saveReaderSources(storage, 'sources', loadReaderSources(storage, 'sources'), []));
  assert.equal(raw, '{bad');
  storage.getItem = () => { throw new Error(); };
  assert.equal(loadReaderSources(storage, 'sources').blocked, true);
});
