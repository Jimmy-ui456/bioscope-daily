import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../dist/publication-register.js';
import { noticeMarkup } from '../dist/publication-notices.js';
import { comparisonReferences } from '../dist/comparison.js';
import { isRetracted, publicationNotice, holdFromRecommendations, reportMarkdown } from '../dist/core.js';
import { catalogIndex, catalogSearch, catalogWithdrawal } from '../dist/library-catalog.js';
import { catalogFile, exportCitation } from '../dist/catalog-export.js';
import { abstractQuery, verifyCatalogAbstract, createAbstractReader } from '../dist/catalog-abstract.js';
import { reportRis } from '../dist/report-ris.js';
import { rankRecommendations, recommendationId, excludedRecommendationIds } from '../dist/recommendations.js';
import { confirmedTerms } from '../dist/search-interests.js';

const row = id => {
  const [pmid, doi, pmcid] = register.find(x => x[0] === id);
  return { id: 'doi:' + doi, pmid, doi, pmcid, url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/',
    title: 'Shared astronomy keyword', publishedAt: '2025-01-01', authors: 'Reader A', journal: 'Example',
    type: '文献记录', topics: [], abstract: '', source: 'MED', sourceId: pmid };
};
const corrected = row('35718767'), withdrawn = row('34292991'), concern = row('20356753');
const correction = row('43170028'), retractionNotice = row('43187335');

test('comparison retains each source and the direction of confirmed publication notices', () => {
  for (const item of [corrected, correction, row('42985421'), concern]) {
    const paper = { ...item, abstract: 'Original abstract' };
    const markup = comparisonReferences(paper, String);
    assert.ok(markup.includes('href="' + item.url + '"'));
    const notice = publicationNotice(paper);
    assert.ok(markup.includes(noticeMarkup(notice, String)));
    assert.equal((markup.match(/class="publication-notice/g) || []).length, 1);
  }
  assert.equal(comparisonReferences({ ...withdrawn, abstract: 'Unavailable' }, String), '');
  assert.equal(comparisonReferences({ ...corrected, abstract: 'Text', url:'https://example.org/a' }, String), '');
});

test('publication register has unique identifiers, safe targets and explicit direction', () => {
  const used = new Set();
  assert.ok(register.length >= 604);
  for (const [id, doi, pmc, links] of register) {
    assert.match(id, /^[1-9]\d{4,11}$/);
    assert.match(doi, /^10\.\d{4,9}\/[a-z0-9+._;()/:~-]+$/);
    for (const key of [id, doi, pmc].filter(Boolean)) {
      assert.ok(!used.has(key));
      used.add(key);
    }
    assert.ok(links.length);
    for (const [role, related] of links) {
      assert.ok(['RetractionIn', 'RetractionOf', 'ErratumIn', 'ErratumFor', 'ExpressionOfConcernIn', 'UpdateIn'].includes(role));
      if (related) assert.match(related, /^[1-9]\d{4,11}$/);
    }
    const found = publicationNotice({ pmid: id });
    assert.equal(publicationNotice({ doi: 'https://doi.org/' + doi.toUpperCase() }), found);
    if (pmc) assert.equal(publicationNotice({ pmcid: pmc.toLowerCase() }), found);
    for (const item of found.items) {
      assert.match(item.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d+\/$/);
      assert.ok(item.action && item.label);
    }
  }
});

test('distinguish an article, its correction, a concern and a retraction notice, rejecting incompatible IDs', () => {
  assert.equal(publicationNotice(corrected).items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/36209071/');
  assert.equal(publicationNotice({ pmid: '35541305' }).items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/35532502/');
  assert.equal(publicationNotice(withdrawn).items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/36044437/');
  assert.equal(publicationNotice(correction).items[0].type, 'ErratumFor');
  assert.equal(publicationNotice(retractionNotice).items[0].type, 'RetractionOf');
  assert.equal(publicationNotice(retractionNotice).items.length, 1);
  assert.equal(publicationNotice(concern).items[0].type, 'ExpressionOfConcernIn');
  assert.equal(isRetracted(withdrawn), true);
  for (const paper of [correction, concern, retractionNotice, corrected]) assert.equal(isRetracted(paper), false);
  for (const change of [{ doi: '10.1234/mismatch' }, { pmid: '111111' }, { pmcid: 'PMC987654' }, { sourceId: '999999' }, { doi: 'invalid' }]) {
    assert.equal(publicationNotice({ ...withdrawn, ...change }), null);
  }
  assert.equal(publicationNotice({ title: withdrawn.title }), null);
  assert.equal(publicationNotice({ source: 'PMC', sourceId: withdrawn.pmcid })?.withdrawn, true);
  assert.equal(publicationNotice({ ...withdrawn, source: 'PMC', sourceId: 'PMC999999' }), null);
  assert.equal(publicationNotice({ ...withdrawn, pmcid: 'invalid' }), null);
  const [pmid] = register.find(r => r[3].length === 1 && !r[3][0][1]);
  const fallback = publicationNotice({ pmid });
  assert.equal(fallback.items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/');
  assert.match(noticeMarkup(fallback, String), /查看 PubMed 登记/);
});

test('a direct lookup of a withdrawn identifier leads to the notice, never a partial or combined query', () => {
  for (const query of [withdrawn.pmid, 'PMID: ' + withdrawn.pmid, withdrawn.pmcid, 'pmcid: ' + withdrawn.pmcid.toLowerCase(),
    withdrawn.doi, 'https://doi.org/' + withdrawn.doi.toUpperCase()]) {
    assert.equal(catalogWithdrawal({ query })?.items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/36044437/');
    for (const filters of [{ within: 'another' }, { author: 'A' }, { journal: 'journal' }, { titleOnly: true }, { section: 'archive' }]) {
      assert.equal(catalogWithdrawal({ query, ...filters }), null);
    }
  }
  for (const query of [withdrawn.doi + '0', corrected.doi, concern.pmid, '', 'PMC829784']) assert.equal(catalogWithdrawal({ query }), null);
});

test('keep original source rows intact but do not present a withdrawn archive entry for reading or export', () => {
  const old = ['Archived', withdrawn.doi, '', '', '2021', 'Journal', 4, '', ''];
  const other = ['Ordinary', '10.1234/ordinary', '', '', '2020', 'Journal', 1, '', ''];
  const raw = [old, other];
  const { records } = catalogIndex({ current: [corrected, concern, correction, retractionNotice], rows: raw });
  assert.equal(raw.length, 2);
  assert.equal(records.length, 5);
  assert.equal(catalogSearch(records, { query: withdrawn.doi }).papers.length, 0);
  assert.equal(catalogSearch(records, { query: corrected.doi }).papers.length, 1);
  assert.equal(catalogSearch(records, { query: concern.pmid }).papers.length, 1);
  assert.equal(abstractQuery(withdrawn), null);
  assert.throws(() => exportCitation({ section: 'archive', paper: withdrawn }), /状态发生变化/);
});

test('publication notices, concern flags and withdrawn works cannot enter the feed or act as a saved positive vote', () => {
  const denied = [withdrawn, concern, correction, retractionNotice];
  assert.ok(denied.every(holdFromRecommendations));
  assert.deepEqual(excludedRecommendationIds(undefined, denied, [corrected, withdrawn]), new Set(denied.map(recommendationId)));
  assert.ok(!holdFromRecommendations(corrected));
  assert.deepEqual(rankRecommendations([corrected, ...denied], []).map(r => r.paper), [corrected]);
  const signals = denied.map(p => ({ id: recommendationId(p), title: p.title, choice: 1 }));
  assert.equal(rankRecommendations([corrected], signals)[0].score, 0);
  assert.deepEqual(confirmedTerms({ papers: denied, matchedTerms: () => ['astronomy'] }), []);
  assert.deepEqual(confirmedTerms({ papers: [corrected], matchedTerms: () => ['astronomy'] }), ['astronomy']);
});

test('CSV, RIS and reading reports retain the original DOI and add source links for publication notices', async () => {
  const papers = [corrected, concern, retractionNotice], rows = papers.map(paper => ({ section: 'current', paper }));
  const csv = await (await catalogFile(rows, { format: 'csv' })).file.text();
  const ris = await (await catalogFile(rows, { format: 'ris' })).file.text();
  const report = { date: '2025-01-01', createdAt: '2025-01-01T04:22:00Z', papers };
  assert.ok(csv.split('\r\n')[0].endsWith('"出版提示及来源"'));
  assert.ok(ris.includes('DO  - ' + corrected.doi));
  assert.ok(ris.includes('N1  - 有更正 · https://pubmed.ncbi.nlm.nih.gov/36209071/'));
  for (const file of [csv, ris, reportRis(report), reportMarkdown(report)]) {
    for (const p of papers) assert.ok(file.includes(publicationNotice(p).items[0].url));
  }
});

test('new Europe PMC links surface on a live preview without turning a correction into a withdrawal', async () => {
  const paper = { title: 'Test case', source: 'MED', sourceId: '123456', pmid: '123456', id: 'test' };
  const result = (type, id = '234567') => ({ hitCount: 1, resultList: { result: [{ title: paper.title,
    id: paper.pmid, source: 'MED', pmid: paper.pmid, abstractText: 'Original text',
    commentCorrectionList: { commentCorrection: [{ type, id, source: 'MED', url: 'https://example.invalid/ignored' }] },
  }] } });
  const check = (type, id) => verifyCatalogAbstract(paper, result(type, id));
  assert.equal(check('Erratum in').status, 'ready');
  assert.equal(check('Erratum in').notice.items[0].url, 'https://pubmed.ncbi.nlm.nih.gov/234567/');
  assert.equal(check('Erratum in', 'bad').notice.items[0].url, 'https://europepmc.org/article/MED/123456');
  assert.equal(check('Comment in').notice, undefined);
  for (const type of ['Retraction in', 'Retraction of', 'Expression of concern in']) {
    assert.equal(check(type).status, 'warning');
    assert.equal(check(type).abstract, undefined);
  }
  const preview = createAbstractReader({ esc: String, repaint() {}, notify() {}, fetchImpl: async () => Response.json(result('Erratum in')) });
  await preview.activate(paper, 'open');
  assert.match(preview.markup(paper), /查看更正公告/);
  assert.match(preview.markup(paper), /Original text/);
  assert.doesNotMatch(preview.markup(paper), /example.invalid/);
});
