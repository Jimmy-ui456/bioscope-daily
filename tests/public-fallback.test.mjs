import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { choosePublicLibrary, retainPublicLibrary } from '../dist/public-fallback.js';

const first = '2026-12-18T01:00:00.000Z', next = '2026-12-19T01:00:00.000Z';
const example = normalizePaper({ id: 'PPR123', source: 'PPR', title: 'Example', firstPublicationDate: '2026-12-12' }, 'synthetic', first);
const older = { fetchedAt:first, papers:[example] };
const current = { fetchedAt:next, papers:[example] };

test('failed loads and malformed snapshots do not displace a usable public copy', () => {
  for (const bad of [null, undefined, {}, { ...current, fetchedAt:'invalid' }, { ...current, papers:[] },
    { ...current, papers:[example,example] }, { ...current, papers:[{...example,title:'   '}] },
    { ...current, papers:[{id:'bad'}] }, { ...current, stats:'none' }]) {
    assert.deepEqual(choosePublicLibrary(bad,older), { library:older, fallback:'unavailable' });
    assert.deepEqual(choosePublicLibrary(bad,null), { library:null, fallback:'unavailable' });
    assert.deepEqual(choosePublicLibrary(current,bad), { library:current, fallback:null });
  }
});

test('compares collection time and same-snapshot runs but accepts same-time metadata corrections', () => {
  assert.deepEqual(choosePublicLibrary(older,current), { library:current, fallback:'stale' });
  const oldRun = { ...current, automation:{ completedAt:next } };
  const newRun = { ...current, automation:{ completedAt:'2026-12-19T03:00:00Z' } };
  assert.deepEqual(choosePublicLibrary(oldRun,newRun), { library:newRun, fallback:'stale' });
  const corrected = { ...newRun, papers:[{...example,abstract:'Corrected abstract.'}] };
  assert.deepEqual(choosePublicLibrary(corrected,newRun), { library:corrected, fallback:null });
  assert.deepEqual(choosePublicLibrary(current,older), { library:current, fallback:null });
});

test('blocked storage and an unresponsive request still permit a validated online launch', async () => {
  const expected = { library:current, fallback:null, stored:false };
  for (const factory of [null, {open(){throw Error('not allowed')}}, {open(){return {}}}]) {
    assert.deepEqual(await retainPublicLibrary(current,factory,5), expected);
  }
  assert.deepEqual(await retainPublicLibrary(null,null), { library:null, fallback:'unavailable', stored:false });
});
