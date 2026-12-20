import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { parseEarlierPapers, indexEarlierPapers, savedPaperSignals } from '../dist/earlier-papers.js';
import { togglePaperReference } from '../dist/paper-references.js';
import { readingBasePapers, bilingualTabCount } from '../dist/reader.js';
import { sourceFingerprint } from '../dist/enrichment.js';

const fetchedAt = '2026-12-19T00:00:00.000Z';

test('shelf signals resolve after rollover, deduplicate aliases, and leave the library untouched', () => {
  const live = paper({ id: 'now', pmid: '777' });
  const old = paper({ id: 'old', doi: '10.1234/old', pmid: '333' });
  const references = ['pmid:333', 'doi:10.1234/old', 'now'];
  const start = savedPaperSignals([old, live], null, references, [old.id]);
  assert.deepEqual(start.bookmarks, [old, live]);
  assert.equal(start.missing, 0);
  const before = savedPaperSignals([live], null, references, [old.id]);
  assert.deepEqual(before.bookmarks, [live]);
  assert.equal(before.missing, 3);
  const earlier = indexEarlierPapers([live], [old]);
  const after = savedPaperSignals([live], earlier, references, [old.id]);
  assert.deepEqual(after, { bookmarks: [live, old], picks: [old], missing: 0, pastBookmarks: 1, pastPicks: 1 });
  assert.deepEqual(savedPaperSignals([live], earlier, [], []).bookmarks, []);
  assert.deepEqual(earlier.papers, [old]);
  assert.deepEqual(references, ['pmid:333', 'doi:10.1234/old', 'now']);
});

test('ambiguous archive identifiers do not generate a preference, and replacement records win', () => {
  const a = paper({ id: 'a', pmid: '777' }), b = paper({ id: 'b', pmid: '777' });
  const unresolved = savedPaperSignals([], indexEarlierPapers([], [a, b]), ['pmid:777'], ['pmid:777']);
  assert.equal(unresolved.missing, 1);
  assert.deepEqual(unresolved.picks, []);
  assert.deepEqual(unresolved.bookmarks, []);
  const newest = savedPaperSignals([b], indexEarlierPapers([b], [a]), ['pmid:777'], []);
  assert.deepEqual(newest.bookmarks, [b]);
  assert.equal(newest.pastBookmarks, 0);
});
function paper({ id, doi, pmid, pmcid } = {}) {
  const p = normalizePaper({ source: pmid ? 'MED' : 'EXT', id: pmid || id || 'fixture', doi,
    pmcid, title: 'Machine learning in biology | Fixture', abstractText: 'Virtual abstract',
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

test('earlier browsing keeps current results separate and only shows saved rows in the shelf', () => {
  const live = [paper({ id: 'a' })], earlier = [paper({ id: 'b' }), paper({ id: 'c' })];
  const scope = { earlier, topics: ['bioai'], bookmarks: new Set(['a', 'b']) };
  const ids = view => readingBasePapers(live, { ...scope, view }).map(p => p.id);
  assert.deepEqual(ids('overview'), ['a']);
  assert.deepEqual(ids('earlier'), ['b', 'c']);
  assert.deepEqual(ids('bookmarks'), ['a', 'b']);
  assert.deepEqual(readingBasePapers(live, { ...scope, view: 'earlier', topics: ['microbial'] }), []);
  assert.deepEqual(readingBasePapers(live, { view: 'earlier', topics: ['bioai'] }), []);
});

test('the bilingual tab counts only matching directions and valid source versions', () => {
  const a = paper({ id: 'a' }), b = { ...a, id: 'b', topics: ['metabolic'] };
  const catalogEntry = { sourceTitle: a.title, sourceAbstract: a.abstract, sourceFingerprint: sourceFingerprint(a),
    titleZh: '题名', abstractZh: '摘要' };
  const list = [a,b,{ ...a,id:'c',title:'Revised title' }];
  const catalog = { a: catalogEntry, b: catalogEntry, c: catalogEntry };
  assert.equal(bilingualTabCount(list, 'all', catalog), 2);
  assert.equal(bilingualTabCount(list, 'bioai', catalog), 1);
  assert.equal(bilingualTabCount(list, 'microbial', catalog), 0);
});
