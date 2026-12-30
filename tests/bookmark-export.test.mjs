import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookmarkExport, matchBookmarks, missingBylineTargets, shelfClues } from '../dist/bookmark-export.js';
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

test('saved citation review distinguishes archived abstract, keyword and substance clues', () => {
  const examples = [
    ['41301718', ['dexpanthenol', 'escherichia coli'], '来源摘要含 dexpanthenol、escherichia coli'],
    ['34982507', ['dexpanthenol'], 'PubMed 关键词含 dexpanthenol'],
    ['20296102', ['dexpanthenol'], 'PubMed 物质名含 dexpanthenol'],
    ['31017569', ['d-panthenol'], '来源摘要含 d-panthenol'],
    ['40265493', ['dexpanthenol'], '来源摘要含 dexpanthenol'],
  ];
  for (const [pmid, evidence, expected] of examples) {
    const paper = { ...article, pmid, sourceId: pmid, evidence };
    const record = { paper, section: 'archive', evidence: [] };
    const item = onlineCitation(paper);
    const initial = JSON.stringify([item, record]);
    assert.equal(shelfClues([record], [item]).get(record), expected);
    const pubmed = onlineCitation({ ...paper, provider: 'pubmed' });
    const indexed = { ...record, paper: { ...paper, provider: 'pubmed' } };
    assert.equal(shelfClues([indexed], [pubmed]).get(indexed), expected);
    assert.equal(shelfClues([record], [pubmed, item]).size, 0);
    assert.equal(shelfClues([indexed], [{ ...pubmed, url: 'https://example.org/' }]).size, 0);
    assert.equal(JSON.stringify([item, record]), initial);
  }
});

test('review ignores title hits, personal text, ambiguous records, conflicts and unusable evidence', () => {
  const pmid = '41301718';
  const paper = { ...article, sourceId: pmid, pmid, evidence: ['dexpanthenol'] };
  const record = { ...row, paper }, item = onlineCitation(paper);
  const none = (records, online) => assert.equal(shelfClues(records, online).size, 0);
  for (const changes of [
    { title: 'Other' }, { provider: 'plos' }, { sourceId: '12345' }, { source: 'PMC' },
    { doi: '10.1234/wrong' }, { version: 'v2' }, { isPreprint: true },
  ]) none([record], [{ ...item, ...changes }]);
  none([record], [item, { ...item, id: 'duplicate' }]);
  none([{ ...record, section: 'current' }], [item]);
  for (const changes of [
    { provider: 'pubmed' }, { sourceId: '12345' }, { isRetraction: true }, { version: 'v2' },
    { title: 'D-panthenol' }, { evidence: [''] }, { evidence: [null] }, { evidence: 'invalid' }, { evidence: [] },
    { evidence: ['unverified'] }, { evidence: ['<i>private</i>'] },
  ]) {
    const changed = { ...paper, ...changes };
    none([{ ...record, paper: changed }], [{ ...item, title: changed.title, evidence: ['private'] }]);
  }
});

test('only unique missing MED bylines with a matching saved abstract can be located', () => {
  const online = { ...citation, pmcid: article.pmcid };
  const initial = JSON.stringify([row, online]);
  assert.deepEqual(missingBylineTargets([row], [online]), [{ id: online.id, title: article.title }]);
  for (const changes of [
    { title: 'Different title' }, { sourceId: '87654321' }, { pmcid: 'PMC989898' },
    { doi: '10.1234/another' }, { abstract: 'Already visible' }, { version: 'v1' },
    { url: 'https://example.org/' }, { provider: 'pubmed' }, { isPreprint: true },
  ]) assert.deepEqual(missingBylineTargets([row], [{ ...online, ...changes }]), [], JSON.stringify(changes));
  for (const changes of [
    { authors: 'Test A.' }, { isRetraction: true }, { isPreprint: true }, { version: 'v2' },
    { source: 'PMC' }, { provider: 'plos' }, { sourceId: '1' },
  ]) assert.deepEqual(missingBylineTargets([{ ...row, paper: { ...article, ...changes } }], [online]), []);
  assert.deepEqual(missingBylineTargets([{ ...row, section: 'current' }], [online]), []);
  assert.deepEqual(missingBylineTargets([row], [online, { ...online, id: 'alias' }]), []);
  assert.deepEqual(missingBylineTargets([row], []), []);
  assert.deepEqual(missingBylineTargets([row, row], [online]), []);
  assert.equal(JSON.stringify([row, online]), initial);
});

test('a byline locator keeps the checked order and does not depend on the shelf order', () => {
  const other = { ...article, title: 'Another record', doi: '10.1234/other', sourceId: '22334455', pmid: '22334455' };
  const next = onlineCitation(other);
  assert.deepEqual(missingBylineTargets([row, { ...row, paper: other }], [next, citation]), [
    { id: citation.id, title: article.title }, { id: next.id, title: other.title },
  ]);
});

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

test('a saved MED byline fills the matching archive export only, in order, without modifying the shelf or index', async () => {
  const authors = 'Nguyễn H, O’Brien TM.';
  const saved = { ...citation, authors };
  const task = sample({ online:[saved] });
  const { rows } = await task.run();
  assert.deepEqual(task.calls, ['PMID:12345678']);
  assert.equal(rows[0].paper.authors, authors);
  assert.equal(saved.authors, authors);
  assert.equal(article.authors, '');
  const ris = await catalogFile(rows, { format: 'ris' });
  assert.equal(ris.missingAuthors, 0);
  assert.deepEqual((await ris.file.text()).match(/^AU  - .+$/gmu), ['AU  - Nguyễn,H','AU  - O’Brien,TM.']);
  const csv = await catalogFile(rows, { format: 'csv' });
  assert.ok((await csv.file.text()).includes(authors));
});

test('a verified preview can supply an export byline without extra lookups or writes to a saved paper', async () => {
  const original = JSON.stringify([citation, article]);
  const authors = 'Smith AB, Sato M.';
  const task = sample({ exportByline: (item, paper) => item === citation && paper === article ? authors : '' });
  const result = await task.run();
  assert.equal(result.rows[0].fromPreviewByline, true);
  assert.ok(!result.rows[0].fromShelfByline);
  assert.equal(result.rows[0].paper.authors, authors);
  assert.deepEqual(task.calls, ['PMID:12345678']);
  assert.equal(JSON.stringify([citation, article]), original);
  const invalid = await sample({ exportByline: () => 'et al.' }).run();
  assert.equal(invalid.rows[0].paper.authors, '');
  const conflict = onlineCitation({ ...article, doi: null, authors: 'Lee Y.' });
  const mixed = await sample({ online: [citation, conflict], exportByline: () => authors }).run();
  assert.equal(mixed.rows[0].paper.authors, '');
  const other = onlineCitation({ ...article, doi: '10.1234/different' });
  const disputed = await sample({ online: [citation, other], exportByline: item => item === citation ? authors : '' }).run();
  assert.equal(disputed.rows[0].paper.authors, '');
});

test('only a source-confirmed byline can export a five-letter given-name abbreviation', async () => {
  const authors = 'Lane T, Van Dyke ABCDE, Wong FR.';
  const result = await sample({ exportByline: () => authors }).run();
  const [row] = result.rows;
  assert.equal(row.fromPreviewByline, true);
  assert.equal(row.paper.authors, authors);
  const saved = { ...citation, authors };
  const checked = await sample({ online: [saved], exportByline: () => authors }).run();
  assert.equal(checked.rows[0].fromPreviewByline, true);
  assert.equal(checked.rows[0].paper.authors, authors);
  const different = await sample({ online: [saved], exportByline: () => 'Smith AB.' }).run();
  assert.equal(different.rows[0].paper.authors, '');
  const ris = await (await catalogFile(result.rows, { format: 'ris' })).file.text();
  const csv = await (await catalogFile(result.rows, { format: 'csv' })).file.text();
  assert.ok(csv.includes('"' + authors + '"'));
  assert.deepEqual(ris.split('\r\n').filter(s => s.startsWith('AU  - ')),
    ['AU  - Lane,T', 'AU  - Van Dyke,ABCDE', 'AU  - Wong,FR.']);
  for (const text of [authors, 'Oxford HEART.', 'Science Group ABCDE.']) {
    const unverified = await sample({ online: [{ ...citation, authors: text }] }).run();
    assert.equal(unverified.rows[0].paper.authors, '');
  }
  for (const text of ['Van Dyke ABCDEF.', 'Team ABCDE.', 'Wong X, et al.']) {
    const partial = await sample({ exportByline: () => text }).run();
    assert.equal(partial.rows[0].paper.authors, '');
  }
});

test('skip ambiguous saved names, competing lists and foreign sources, preserving an existing indexed byline', async () => {
  const saved = { ...citation, authors: 'Taylor RT.' };
  for (const change of [{ authors: 'Taylor RT, et al.' }, { authors: 'Taylor RT, Partial' },
    { authors:'Trial Team A.' }, { authors:'Taylor RT.\nAU  - Fake A.' }, { authors:'Taylor RT, '.repeat(200)+'Taylor RT.' },
    { authors: 'X'.repeat(510)+' T.' }, { source:'AGR' }, { provider:'pubmed' }]) {
    const { rows } = await sample({ online:[{ ...saved, ...change }] }).run();
    assert.equal(rows[0]?.paper.authors || '', '');
  }
  const duplicates = await sample({ online:[saved,{ ...citation, authors: 'Other W.' }] }).run();
  assert.equal(duplicates.rows.length, 1);
  assert.equal(duplicates.rows[0].paper.authors, '');
  const indexed = { ...row, paper: { ...article, authors: 'Existing A.' } };
  const result = await sample({ online:[saved], lookup:async()=>({ results:[indexed] }) }).run();
  assert.equal(result.rows[0].paper.authors, 'Existing A.');
});

test('a second saved alias can supply a byline only when its own title and identifiers agree', async () => {
  const donor = onlineCitation({ ...article, doi: null, authors: 'Other W.' });
  assert.notEqual(donor.id, citation.id);
  for (const online of [[citation, donor], [donor, citation]]) {
    const result = await sample({ online }).run();
    assert.equal(result.merged, 1);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].paper.authors, donor.authors);
  }
  for (const change of [{ title: 'Another study' }, { doi: '10.1234/other' }, { pmcid: 'PMC999' }]) {
    const result = await sample({ online: [citation, { ...donor, ...change }] }).run();
    assert.equal(result.missing, 1);
    assert.equal(result.rows[0].paper.authors, '');
  }
});

test('a failed or cancelled lookup cannot produce a silent partial download', async () => {
  const other = onlineCitation({ ...article, doi:'10.1234/next', sourceId:'9999999', title:'Another study' });
  const stop = new AbortController();
  const task = sample({ online:[citation,other], signal:stop.signal, lookup:async()=>{stop.abort();return {results:[row]};} });
  await assert.rejects(task.run(), { name:'AbortError' });
  await assert.rejects(sample({ lookup:async()=>({results:[row],error:Error('interrupted')}) }).run(), /interrupted/);
});

test('replacing the library during a check explains the interruption and lets readers retry', async () => {
  const state = { bookmarks: [citation.id], current: [{ ...article, id: citation.id }], online: [], earlier: [], extras: [] };
  const panel = createBookmarkExport({ snapshot: () => state, render() {}, progress() {}, esc: text => text,
    readEarlier: async () => [], download: () => assert.fail('unexpected download') });
  const pending = panel.check();
  state.current = [...state.current];
  assert.match(panel.markup(), /已变化.*重新核对/);
  await pending;
  assert.match(panel.markup(), /已变化.*重新核对/);
  assert.doesNotMatch(panel.markup(), /shelf-(ris|csv|stop)/);
  await panel.check();
  assert.match(panel.markup(), /shelf-ris/);
  assert.doesNotMatch(panel.markup(), /已变化/);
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
