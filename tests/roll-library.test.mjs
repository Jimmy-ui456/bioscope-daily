import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { sourceFingerprint, readingAvailability } from '../dist/enrichment.js';
import { rollLibrary } from '../scripts/roll-library.mjs';

const prior = '2026-12-18T02:08:00Z', today = '2026-12-19T02:07:00Z';
const snapshot = (fetchedAt, ...papers) => ({ origin: 'live', fetchedAt, papers });
const paper = k => normalizePaper({ id: String(k), source: 'MED', doi: '10.1234/record-'+k,
  title: 'Bibliography ' + k, abstractText: 'Summary ' + k, firstPublicationDate: '2026-12-11' }, 'synthetic', prior);
const empty = { version: 1, papers: [] };
const [a,b,c] = [1,2,3].map(paper);
const current = snapshot(today,b,c);

test('a public refresh retains only departed items, never the translated payload or account metadata', () => {
  const previous = snapshot(prior,{ ...a, receipts: { private: true }, enrichment: { origin: 'model' },
    downloadMetric: { count: 200 }, notes: 'discard' },b);
  const result = rollLibrary(empty,previous,current);
  assert.deepEqual(result, { version: 1, papers: [{ lastSeenAt: prior, ...a }] });
  assert.deepEqual(rollLibrary(result,previous,current),result);
  assert.deepEqual(rollLibrary(result,current,snapshot(today,a,b,c)),empty);
  assert.equal(previous.papers[0].notes,'discard');
  assert.equal(current.papers.length,2);
});

test('use the latest published source, preserve explicit warnings and do not attach outdated translations', () => {
  const translated = { sourceFingerprint: sourceFingerprint(a), sourceTitle: a.title, sourceAbstract: a.abstract,
    titleZh: '题名', abstractZh: '摘要' };
  const archive = rollLibrary(empty,snapshot(prior,{ ...a, isRetraction: true }),current);
  assert.equal(readingAvailability(archive.papers[0],{[a.id]:translated}).bilingual,true);
  const result = rollLibrary(archive,snapshot(today,{...a,title:'Changed title'}),current);
  assert.equal(result.papers[0].title,'Changed title');
  assert.equal(result.papers[0].isRetraction,true);
  assert.equal(readingAvailability(result.papers[0],{[a.id]:translated}).bilingual,false);
  assert.deepEqual(rollLibrary(result,snapshot(prior,a),current),result);
});

test('do not archive incomplete, private or stale library transitions', () => {
  const previous = snapshot(prior,a,b);
  for (const input of [null,{},snapshot(prior),{ ...previous, origin: 'sample' },
    snapshot('bad',a), snapshot(prior,{ ...a, url: 'http://invalid.test' })]) {
    assert.throws(()=>rollLibrary(empty,input,current));
    assert.throws(()=>rollLibrary(empty,previous,input));
  }
  assert.throws(()=>rollLibrary(empty,current,previous));
  assert.throws(()=>rollLibrary({version:1,papers:[a]},previous,current));
});
