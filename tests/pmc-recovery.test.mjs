import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverPmcCitations } from '../backend/pmc-recovery.mjs';
import { normalizePaper, mergePapers, verifiedAbstractPmid } from '../dist/core.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';
import { indexSharedRecords } from '../dist/report-comparison.js';
import { resolveSharedPaper } from '../dist/paper-navigation.js';
import { rollLibrary } from '../scripts/roll-library.mjs';

const pmcid = 'PMC12345', pmid = '11223344', doi = '10.1234/survey.1';
const old = '2026-12-17T12:00:00Z', today = '2026-12-20T12:00:00Z';
const base = { id: pmcid, source: 'PMC', pmcid, license: 'cc by', title: 'A multi–library survey', authorString: 'Author A.',
  journalInfo: { journal: { title: 'Journal of Maps' } }, firstPublicationDate: '2026-12-15', pubTypeList: { pubType: ['Journal Article'] } };
const shell = normalizePaper(base, 'synthetic', old);
const remote = { ...base, source: 'MED', id: pmid, pmid, doi, isOpenAccess: 'Y', authorString: 'Author AB.',
  firstPublicationDate: '2026-12-01', title: 'A multi-library survey.', abstractText: 'A descriptive summary.' };
const response = rows => async () => Response.json({ hitCount: rows.length, resultList: { result: rows } });
const recover = (rows, papers = [shell]) => recoverPmcCitations(papers, { fetchImpl: response(rows) });

test('a single verified MED match adds three-way search without changing the PMC identity or date', async () => {
  const previous = structuredClone(shell);
  const result = await recover([remote]);
  assert.equal(result.recovered, 1);
  const [p] = result.papers;
  assert.deepEqual(previous, shell);
  for (const key of ['sourceId', 'pmcid', 'id', 'title', 'journal', 'authors', 'publishedAt', 'discoveredAt', 'url']) assert.equal(p[key], shell[key]);
  assert.equal(verifiedAbstractPmid(p), pmid);
  assert.equal(p.abstractSource.authors, 'Author AB.');
  assert.equal(p.abstractSource.publishedAt, '2026-12-01');
  assert.equal(p.readingScope, '仅摘要');
  assert.equal(p.abstract, remote.abstractText);
  for (const query of [pmcid, pmid, doi]) assert.equal(catalogSearch(catalogIndex({ current: [p] }).records, { query }).papers[0].paper.id, shell.id);
  const index = indexSharedRecords([p]);
  for (const [kind, value] of [['source', 'PMC:' + pmcid], ['doi', doi], ['pmid', pmid]]) {
    assert.equal(resolveSharedPaper({ identity: { kind, value } }, index).paper.id, shell.id);
  }
  for (const change of [{ pmid: '333' }, { doi: '10.1111/z' }, { sourceId: 'PMC122' }, { pmcid: 'PMC888' },
    { abstract: 'Other' }, { title: 'Other' }, { license: 'other' }, { isRetraction: true }]) {
    assert.equal(verifiedAbstractPmid({ ...p, ...change }), null);
  }
  assert.equal(verifiedAbstractPmid(mergePapers([p], [shell])[0]), pmid);
  for (const changed of [{ title: 'Another publication' }, { isRetraction: true }, { license: null }]) {
    const [next] = mergePapers([p], [{ ...shell, ...changed }]);
    assert.equal(next.abstract, '');
    assert.equal(next.readingScope, '仅题录');
  }
});

test('ambiguous, withdrawn, unrelated, unlicensed or incomplete source rows never supply evidence', async () => {
  const bad = [{ id: '999' }, { source: 'PMC' }, { doi: null }, { pmid: '2' }, { pmcid: 'PMC008' }, { title: 'A different survey.' },
    { journalInfo: null }, { authorString: 'Author B.' }, { firstPublicationDate: null }, { abstractText: ' ' }, { license: 'cc by-nc' },
    { isOpenAccess: 'N' }, { isPreprint: true }, { isRetracted: 'Y' }, { withdrawn: true },
    { pubTypeList: { pubType: ['Journal Article', 'Retracted Publication'] } }];
  for (const rows of [[], [remote, remote], [remote, { ...remote, pmcid: 'PMC999' }], ...bad.map(p => [{ ...remote, ...p }])]) {
    const result = await recover(rows);
    assert.equal(result.papers[0], shell);
  }
  for (const duplicate of [shell, { ...shell, sourceId: 'PMC888', pmcid: 'PMC888', pmid, id: 'other' }]) {
    const result = await recover([remote], [shell, duplicate]);
    assert.deepEqual(result.papers, [shell, duplicate]);
  }
});

test('a complete MED record takes priority, both source IDs survive and unrelated journals remain separate', async () => {
  const a = { ...shell, journal: 'Advanced Science' };
  const b = { ...remote, journalInfo: { journal: { title: 'Advanced science (Weinheim, Baden-Wurttemberg, Germany)' } },
    authorString: shell.authors, firstPublicationDate: shell.publishedAt };
  const med = normalizePaper({ ...b, pmcid: null }, 'synthetic', old);
  const result = await recover([b], [a, med]);
  assert.equal(result.paired, 1);
  assert.equal(result.recovered, 0);
  assert.equal(result.papers[0], a);
  assert.deepEqual(result.papers[1], { ...med, pmcid });
  const { records } = catalogIndex({ earlier: result.papers });
  assert.equal(records.length, 1);
  assert.equal(records[0].paper.id, med.id);
  for (const change of [{ journal: 'Advanced Sciences' }, { authors: 'Different' }, { publishedAt: '2026-12-02' }]) {
    assert.equal(catalogIndex({ earlier: [{ ...a, ...change }, result.papers[1]] }).records.length, 2);
  }
});

test('the public archive retains only verified credit fields and repeated resolution is unnecessary', async () => {
  const [p] = (await recover([remote])).papers;
  p.abstractSource.private = 'discard';
  const previous = { origin: 'live', fetchedAt: old, papers: [p] };
  const another = normalizePaper({ ...base, id: 'PMC555', pmcid: 'PMC555' }, 'metabolic', today);
  const current = { origin: 'live', fetchedAt: today, papers: [another] };
  const [retained] = rollLibrary({ version: 1, papers: [] }, previous, current).papers;
  assert.equal(verifiedAbstractPmid(retained), pmid);
  assert.equal(retained.abstractSource.private, undefined);
  assert.equal((await recoverPmcCitations([retained], { fetchImpl: () => assert.fail() })).requested, 0);
});

test('lookup is bounded, contains only PMC IDs and degrades without changing existing papers', async () => {
  const papers = Array.from({ length: 45 }, (_, i) => {
    const id = 'PMC' + (1000 + i);
    return { ...shell, id: 'epmc:PMC:' + id, pmcid: id, sourceId: id };
  });
  const requests = [];
  const outage = await recoverPmcCitations(papers, { fetchImpl: async (url, options) => {
    requests.push({ request: new URL(url), options });
    return new Response('', { status: 503 });
  } });
  assert.equal(requests.length, 1);
  const [{ request, options }] = requests;
  assert.equal(request.hostname, 'www.ebi.ac.uk');
  assert.match(request.searchParams.get('query'), /^SRC:MED AND \(PMCID:PMC1000( OR PMCID:PMC\d+){29}\)$/);
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.equal(outage.failed, true);
  assert.equal(outage.papers, papers);
  const truncated = await recoverPmcCitations([shell], { fetchImpl: async () => Response.json({ hitCount: 2, resultList: { result: [remote] } }) });
  assert.equal(truncated.failed, true);
  assert.equal(truncated.papers[0], shell);
});
