import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookmarkExport, matchBookmarks } from '../dist/bookmark-export.js';
import { catalogFile } from '../dist/catalog-export.js';
import { onlineCitation } from '../dist/online-search.js';

const article = { title: 'Dietary patterns in a population study', journal: 'Example research', pmid: '12345678',
  pmcid: 'PMC77660', doi: '10.1234/test', publishedAt: '1992', source: 'MED', sourceId: '12345678',
  provider: 'europepmc', authors: '', abstract: '', url: 'https://europepmc.org/article/MED/12345678' };
const citation = onlineCitation(article);
const row = { paper: article, section: 'archive' };
function sample(changes = {}) {
  const calls = [];
  const options = { bookmarks: [], online: [citation], current: [], earlier: [], extras: [],
    signal: new AbortController().signal,
    lookup: async (query, signal) => { signal.throwIfAborted(); calls.push(query); return { results: [row], more: false }; },
    ...changes };
  return { calls, run: () => matchBookmarks(options) };
}

test('reopens an archived citation by public identifier and restores both medical identifiers without modifying storage', async () => {
  const before = JSON.stringify(citation);
  const task = sample();
  const result = await task.run();
  assert.deepEqual(task.calls, ['PMID:12345678']);
  assert.equal(result.rows.length, 1);
  for (const format of ['ris','csv']) {
    const { file, missingAuthors } = await catalogFile(result.rows, { format });
    const text = await file.text();
    for (const key of [article.title, article.doi, article.pmid, article.pmcid, '1992']) assert.ok(text.includes(key));
    assert.equal(missingAuthors, 1);
  }
  assert.equal(JSON.stringify(citation), before);
});

test('local and archived aliases export one record and keep the verified local byline', async () => {
  const local = { ...article, id: 'doi:' + article.doi, authors: 'Writer A', publishedAt: '1992-03-04',
    abstract: 'Abstract', collection: 'Europe PMC' };
  const task = sample({ current: [local], bookmarks: [local.id] });
  const result = await task.run();
  assert.deepEqual(task.calls, []);
  assert.equal(result.total, 2);
  assert.equal(result.merged, 1);
  assert.equal(result.missing, 0);
  assert.deepEqual(result.rows.map(r => r.paper.authors), ['Writer A']);
  const duplicate = sample({ online: [citation, { ...citation, id:'other' }] });
  assert.equal((await duplicate.run()).merged, 1);
  assert.equal(duplicate.calls.length, 1);
});

test('a title alone, conflicting identifiers, preprint versions, withdrawals and uncertain results are not exportable', async () => {
  for (const saved of [{ title: article.title }, { ...citation, title:'Mismatch' }, { ...citation, version: 1 },
    { ...citation, doi:'10.1234/different' }, { ...citation, sourceId:'9999999' }, { ...citation, pmcid:'PMC778899' }]) {
    const result = await sample({ online:[saved] }).run();
    assert.equal(result.rows.length, 0);
    assert.equal(result.missing, 1);
  }
  for (const response of [{results:[row,row]}, {results:[row],more:true}, {results:[]},
    {results:[{ ...row, paper:{...article,isRetraction:true} }]}]) {
    assert.equal((await sample({ lookup:async()=>response }).run()).rows.length, 0);
  }
});

test('the same DOI cannot silently replace a preprint with a journal article or change a PMC source', async () => {
  const preprint = onlineCitation({ provider:'europepmc', source:'PPR', sourceId:'PPR123', title:article.title, doi:article.doi });
  assert.equal((await sample({ online:[preprint] }).run()).missing, 1);
  const different = onlineCitation({ provider:'europepmc', source:'PMC', sourceId:'PMC999', title:article.title, doi:article.doi });
  assert.equal((await sample({ online:[different] }).run()).missing, 1);
  const same = onlineCitation({ provider:'europepmc', source:'PMC', sourceId:article.pmcid, title:article.title, doi:article.doi });
  assert.equal((await sample({ online:[same] }).run()).missing, 0);
});

test('a failed or cancelled lookup cannot produce a silent partial download', async () => {
  const other = onlineCitation({ ...article, doi:'10.1234/next', sourceId:'9999999', title:'Another study' });
  const stop = new AbortController();
  const task = sample({ online:[citation,other], signal:stop.signal, lookup:async()=>{stop.abort();return {results:[row]};} });
  await assert.rejects(task.run(), { name:'AbortError' });
  await assert.rejects(sample({ lookup:async()=>({results:[row],error:Error('interrupted')}) }).run(), /interrupted/);
});

test('stale or cancelled bookmark checks do not leave an export button or start a download', async () => {
  const current = [{ ...article, id:citation.id, title:'A study <&>', authors:'Writer A',
    publishedAt:'1992-03-04', abstract:'Text', collection:'Europe PMC' }];
  const state = { bookmarks:[citation.id], current, online:[], earlier:[], extras:[] };
  const downloads = [];
  const panel = createBookmarkExport({ snapshot:()=>state, render() {}, progress() {},
    readEarlier:async()=>[], download:(f,name)=>downloads.push(name), esc:s=>s.replaceAll('<','&lt;') });
  await panel.check();
  assert.match(panel.markup(), /shelf-ris/);
  assert.doesNotMatch(panel.markup(), /study </);
  await panel.save('ris');
  assert.deepEqual(downloads, ['BioScope-saved-1.ris']);
  state.bookmarks = [];
  await panel.save('csv');
  assert.doesNotMatch(panel.markup(), /shelf-ris/);
  assert.equal(downloads.length, 1);
  state.bookmarks = [citation.id];
  const pending = panel.check();
  panel.stop(); await pending;
  assert.match(panel.markup(), /核对已停止/);
  assert.doesNotMatch(panel.markup(), /shelf-csv/);
});
