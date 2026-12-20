import test from 'node:test';
import assert from 'node:assert/strict';
import { createTopicSearch } from '../dist/topic-results.js';

const topic = { name: '阅读', phrases: ['机器学习'], bilingual: true, enabled: false };
const current = [
  { id: 'a', title: 'Applied machine learning', doi: '10.1000/alpha', abstract: 'Read new papers' },
  { id: 'b', title: 'Unrelated', abstract: '' },
];
const earlier = [{ id: 'c', title: 'A survey of machine learning methods', doi: '10.1000/prior', abstract: '' }];
const discovery = [
  { id:'d', provider:'openalex', sourceId:'W123', title:'New machine learning report', doi:'10.1000/extra' },
  { id:'e', provider:'openalex', sourceId:'W714', title:'Another paper' },
];
const all = { current, earlier, discovery, translations: {}, query: '' };
const ids = results => results.papers.map(p => p.id);

test('optional files remain separate from the current library and disabled topics can be searched', () => {
  const search = createTopicSearch();
  const partial = search(topic, { current, query: '' });
  assert.deepEqual(ids(partial.current), ['a']);
  assert.equal(partial.earlier, null);
  assert.equal(partial.discovery, null);
  const full = search(topic, all);
  assert.deepEqual(ids(full.current), ['a']);
  assert.deepEqual(ids(full.earlier), ['c']);
  assert.deepEqual(ids(full.discovery), ['d']);
  assert.equal(current.length, 2);
  assert.deepEqual(ids(search({ ...topic, bilingual: false }, all).current), []);
});

test('filtering uses the active topic and supports Boolean expressions, DOI and external IDs', () => {
  const search = createTopicSearch();
  const result = search(topic, { ...all, query: '(survey OR report) NOT applied' });
  assert.deepEqual(ids(result.current), []);
  assert.deepEqual(ids(result.earlier), ['c']);
  assert.deepEqual(ids(result.discovery), ['d']);
  assert.deepEqual(ids(search(topic, { ...all, query: '10.1000/prior' }).earlier), ['c']);
  assert.deepEqual(ids(search(topic, { ...all, query: 'https://openalex.org/W123' }).discovery), ['d']);
  assert.deepEqual(ids(search(topic, { ...all, query: 'openalex:W714' }).discovery), []);
  assert.ok(search(topic, { ...all, query: 'survey AND (' }).discovery.error);
});

test('deduplication is independent of which optional file arrives first', () => {
  const search = createTopicSearch();
  const more = [...discovery, { id:'f', title:'Machine learning preprint', publishedDoi:'10.1000/PRIOR' },
    { id:'g', title:'Machine learning duplicate', doi:'10.1000/alpha' },
    { id:'h', title:'A survey of machine learning methods!' }];
  assert.deepEqual(ids(search(topic, { ...all, discovery: more, earlier: null }).discovery), ['d','f','h']);
  assert.deepEqual(ids(search(topic, { ...all, discovery: more }).discovery), ['d']);
  assert.deepEqual(ids(search(topic, { ...all, discovery: more, current: [] }).discovery), ['d','g']);
});

test('reuses membership during typing and invalidates it for replaced inputs', () => {
  const search = createTopicSearch();
  const a = search(topic, all), b = search(topic, { ...all, query: 'survey' });
  for (const key of ['current','discovery','earlier']) assert.equal(a[key].pool, b[key].pool);
  const translated = search(topic, { ...all, translations: {} });
  assert.notEqual(translated.current.pool, b.current.pool);
  assert.notEqual(translated.earlier.pool, b.earlier.pool);
  assert.equal(translated.discovery.pool, b.discovery.pool);
  assert.deepEqual(ids(search(topic, { ...all, current: [] }).current), []);
  assert.deepEqual(ids(search({ ...topic, phrases: ['unrelated'] }, all).current), ['b']);
});
