import test from 'node:test';
import assert from 'node:assert/strict';
import { indexSharedRecords } from '../dist/report-comparison.js';
import { indexEarlierPapers } from '../dist/earlier-papers.js';
import { sharedPaperLocation, incomingPaperNavigation, pendingSharedPaper, resolveSharedPaper } from '../dist/paper-navigation.js';

const site = 'https://example.org/reader/?local=private#earlier';
const doi = { id: 'doi:10.1234/one', doi: '10.1234/one', title: 'A public record', abstract: 'Summary', pmid: '10001' };
const pmid = { id: 'pmid:10002', title: 'A public record', pmid: '10002', abstract: '' };
const pmc = { id: 'epmc:PMC:PMC10003', title: 'An older paper', collection: 'Europe PMC',
  source: 'PMC', sourceId: 'PMC10003', pmcid: 'PMC10003', abstract: '' };
const old = [doi, pmid, pmc].map(paper => ({ ...paper, lastSeenAt: '2026-12-20T02:00:00Z' }));
const archived = indexSharedRecords(old);
const empty = indexSharedRecords([]);
const req = paper => incomingPaperNavigation(sharedPaperLocation(paper, archived, site)).paper;

test('在近期记录滚动到往期后，原分享链接仍返回对应的公开原文', () => {
  for (const [i, p] of [doi, pmid, pmc].entries()) {
    const original = sharedPaperLocation(p, indexSharedRecords([p]), site);
    const request = incomingPaperNavigation(original).paper;
    assert.equal(resolveSharedPaper(request, empty).status, 'missing');
    assert.equal(resolveSharedPaper(request, empty, archived).paper, old[i]);
    for (const snapshot of ['same', 'updated']) {
      assert.equal(pendingSharedPaper(request, empty, snapshot, archived).paper, old[i]);
    }
    assert.equal(sharedPaperLocation(old[i], empty, site, archived), original);
    assert.equal(new URL(original).searchParams.has('local'), false);
  }
});

test('当前同编号的最新记录优先，冲突时不挑选任意往期版本', () => {
  const revised = { ...doi, title: 'Revised', isRetraction: true };
  const current = indexSharedRecords([revised]);
  assert.equal(resolveSharedPaper(req(doi), current, archived).paper, revised);
  assert.equal(sharedPaperLocation(doi, current, site, archived), null);
  assert.equal(resolveSharedPaper(req(doi), indexSharedRecords([doi, revised]), archived).status, 'ambiguous');
  assert.equal(resolveSharedPaper(req(doi), empty, indexSharedRecords([doi, revised])).status, 'ambiguous');
  assert.equal(resolveSharedPaper(req(doi), indexSharedRecords([pmid]), empty).status, 'missing');
  assert.equal(indexEarlierPapers([revised], old).papers.includes(old[0]), false);
});

test('无公开快照、标识有误或快照过期时不靠往期打开共享内容', () => {
  assert.equal(resolveSharedPaper(req(pmc), null, archived).status, 'unavailable');
  for (const s of ['stale', 'unavailable']) {
    assert.equal(pendingSharedPaper(req(pmc), empty, s, archived).status, s);
  }
  const invalid = incomingPaperNavigation(site.replace('local=private', 'paper=pmid:10002&paper=pmid:10001'));
  assert.equal(resolveSharedPaper(invalid.paper, empty, archived).status, 'invalid');
  assert.equal(sharedPaperLocation(doi, null, site, archived), null);
  for (const patch of [{ title: 'Local edit' }, { abstract: 'Personal draft' }, { pmid: '99999' }, { url: 'https://example.net/private' }]) {
    assert.equal(sharedPaperLocation({ ...doi, ...patch }, empty, site, archived), null);
  }
});
