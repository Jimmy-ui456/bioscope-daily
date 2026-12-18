import test from 'node:test';
import assert from 'node:assert/strict';
import { incomingPaperNavigation, pmcCompanion as findCompanion, resolveSharedPaper, sharedPaperLocation } from '../dist/paper-navigation.js';
import { indexSharedRecords } from '../dist/report-comparison.js';
const pmcCompanion = (paper, records) => findCompanion(paper, indexSharedRecords(records));

const pmc = {
  id: 'epmc:PMC:PMC12345', title: 'Atlas of Book—Geography.', abstract: '', authors: 'A One',
  journal: 'Journal of Maps', doi: null, pmid: null, pmcid: 'PMC12345', source: 'PMC', sourceId: 'PMC12345',
  collection: 'Europe PMC', version: null, type: 'Journal Article', isPreprint: false, isRetraction: false,
  publishedAt: '2026-12-02', url: 'https://europepmc.org/article/PMC/PMC12345',
};
const med = {
  ...pmc, id: 'doi:10.1234/atlas.book', title: 'Atlas of Book - Geography', abstract: 'A descriptive abstract.',
  authors: 'A. One', doi: '10.1234/atlas.book', pmid: '98765', source: 'MED', sourceId: '98765',
  publishedAt: '2026-11-29', url: 'https://doi.org/10.1234/atlas.book',
};

test('同号题录和摘要可双向对照，缓存副本始终指向对方，两条题录不合并', () => {
  const records = [pmc, med], before = structuredClone(records);
  const index = indexSharedRecords(records);
  for (const [from, to] of [[pmc, med], [med, pmc]]) {
    assert.equal(pmcCompanion(from, records), to);
    assert.equal(pmcCompanion(structuredClone(from), [med, pmc]), to);
    const href = sharedPaperLocation(to, index, 'https://example.test/news/?private=word#overview');
    assert(!href.includes('private=word'));
    const request = incomingPaperNavigation(href).paper;
    assert.equal(resolveSharedPaper(request, index).paper, to);
  }
  assert.deepEqual(records, before);
});

test('歧义、非共享记录或来源字段冲突不能关联', () => {
  assert.equal(pmcCompanion(pmc, [pmc]), null);
  assert.equal(pmcCompanion(pmc, [pmc, med, { ...pmc, id: 'c' }]), null);
  for (const changed of [{ id: 'x' }, { title: 'Different title' }, { pmcid: 'PMC123' },
    { authors: 'Changed' }, { doi: '10.1234/another' }, { url: 'https://example.test/' }]) {
    assert.equal(pmcCompanion({ ...pmc, ...changed }, [pmc, med]), null);
  }
  for (const changed of [{ sourceId: 'PMC987' }, { pmcid: 'other' }, { abstract: 'Already present.' },
    { doi: '10.1234/conflicting' }, { pmid: '1234' }, { isRetraction: true }]) {
    assert.equal(pmcCompanion(med, [{ ...pmc, ...changed }, med]), null);
  }
});

test('不从不同题名、缺失标识、撤稿或不同版本记录显示摘要', () => {
  for (const changed of [
    { title: 'Different Atlas' }, { title: 'ATLAS of Book-Geography' }, { title: 'Atlasof Book-Geography' },
    { pmcid: null }, { pmid: null }, { pmid: '986' }, { sourceId: '432' }, { doi: 'broken' }, { abstract: ' ' },
    { journal: 'Different Journal' }, { source: 'PPR' }, { collection: 'PubMed' }, { type: 'Review' },
    { isPreprint: true }, { isRetraction: true }, { status: '撤稿相关' }, { version: '2' },
  ]) {
    assert.equal(pmcCompanion(pmc, [pmc, { ...med, ...changed }]), null, JSON.stringify(changed));
  }
});
