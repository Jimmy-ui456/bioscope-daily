import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { parseEarlierPapers, indexEarlierPapers } from '../dist/earlier-papers.js';
import { togglePaperReference } from '../dist/paper-references.js';

const fetchedAt = '2026-12-19T00:00:00.000Z';
function paper({ id, doi, pmid, pmcid } = {}) {
  const p = normalizePaper({ source: pmid ? 'MED' : 'EXT', id: pmid || id || 'fixture', doi,
    pmcid, title: 'Virtual fixture paper', abstractText: 'Virtual abstract',
    firstPublicationDate: '2026-12-01', pubTypeList: { pubType: ['Journal Article'] } }, 'bioai', fetchedAt);
  return { ...p, ...(id ? { id } : {}), ...(pmid ? { pmid: String(pmid) } : {}), ...(doi ? { doi } : {}), ...(pmcid ? { pmcid } : {}) };
}
const stamped = p => ({ ...p, lastSeenAt: fetchedAt });

test('parses valid earlier papers and rejects malformed collections', () => {
  const p = paper();
  assert.deepEqual(parseEarlierPapers({ version: 1, papers: [stamped(p)] }), [stamped(p)]);
  for (const input of [null, { version: 2, papers: [stamped(p)] }, { version: 1, papers: [stamped(p), stamped(p)] },
    { version: 1, papers: [{ ...stamped(p), lastSeenAt: 'bad-date' }] },
    { version: 1, papers: [{ ...stamped(p), title: '' }] }]) assert.equal(parseEarlierPapers(input), null);
});

test('only current ID, DOI, and PMID suppress earlier papers, preserving PMCID distinction', () => {
  const current = paper({ id: 'doi:10.1234/current', doi: '10.1234/current', pmid: '101', pmcid: 'PMC7' });
  const old = [paper({ id: current.id, pmcid: 'PMC8' }), paper({ id: 'old-doi', doi: current.doi }),
    paper({ id: 'old-pmid', pmid: current.pmid }), paper({ id: 'pmcid-only', pmcid: current.pmcid })];
  const indexed = indexEarlierPapers([current], old);
  assert.deepEqual(indexed.papers.map(p => p.id), ['pmcid-only']);
  assert.equal(indexed.byId.get('pmcid-only'), old[3]);
});

test('resolves current and earlier aliases, supports cancellation and protects ambiguity', () => {
  const current = paper({ id: 'doi:10.2345/current', doi: '10.2345/current', pmid: '202' });
  const old = paper({ id: 'earlier', pmid: '303', doi: '10.3456/old' });
  const indexed = indexEarlierPapers([current], [old]);
  assert.equal(indexed.resolve('pmid:303'), old.id);
  assert.equal(indexed.resolve('doi:10.2345/CURRENT'), current.id);
  assert.equal(indexed.resolve('303'), null);
  const refs = ['pmid:303', 'doi:10.3456/old', 'keep', current.id];
  assert.deepEqual(togglePaperReference(refs, old.id, indexed.resolve), ['keep', current.id]);
  const ambiguous = indexEarlierPapers([current], [old, paper({ id: 'ambiguous', pmid: '303' })]);
  assert.equal(ambiguous.resolve('pmid:303'), null);
});

test('indexing leaves inputs unchanged', () => {
  const live = [paper({ id: 'live' })], earlier = [paper({ id: 'old' })];
  const before = structuredClone([live, earlier]);
  indexEarlierPapers(live, earlier);
  assert.deepEqual([live, earlier], before);
});
