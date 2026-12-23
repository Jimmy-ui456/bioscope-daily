import test from 'node:test';
import assert from 'node:assert/strict';
import { directoryData, directorySearch, nlmJournals, pubmedVenue } from '../dist/journal-directory.js';
import { publisherArticle, publisherFeed } from '../dist/journal-links.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';

const info = { count: 1, titles: 1, publishers: 1 };
const value = () => [1, [{ name: 'Metabolic Engineering', short: 'Metab Eng', full: 'Metabolic engineering',
  org: 'sciencedirect', slug: '1096-7176', issns: ['1096-7176','1096-7184'], code: '9815657', serial: true,
  articles: [['An article title mentioning dexpanthenol', 'S1096717626011111','']] }]];
test('periodical selection distinguishes the journal, subscription titles and external records', () => {
  const catalog = directoryData(value(), info);
  for (const term of ['10967184','1096-7176','Metab Eng','metabolic engineering']) {
    assert.equal(directorySearch(catalog, { term, mode: 'journals' })[0].short, 'Metab Eng');
  }
  assert.equal(directorySearch(catalog, { term: '', mode: 'journals', provider: 'crossref' }).length, 0);
  const papers = directorySearch(catalog, { term: 'D-泛醇', provider: 'sciencedirect', mode: 'articles' });
  assert.equal(papers[0].url, 'https://www.sciencedirect.com/science/article/pii/S1096717626011111');
  assert.equal(directorySearch(catalog, { term: 'D-泛醇', provider: 'nature', mode: 'articles' }).length, 0);
  assert.equal(directorySearch(catalog, { term: '泛酸', mode: 'articles' }).length, 0);
});
test('an exact venue selection never expands a parent title to all related journals', () => {
  const current = ['Nature','Nature Methods','Nature Communications'].map((journal, i) => ({
    id: 'journal-' + i, journal, title: 'Paper in ' + journal, publishedAt: '2025-01-01',
  }));
  const { records } = catalogIndex({ current });
  const result = catalogSearch(records, { journal: '=Nature' });
  assert.equal(result.papers.length, 1);
  assert.equal(result.papers[0].paper.journal, 'Nature');
});
test('publisher links are built exclusively from bounded, validated keys', () => {
  assert.equal(publisherFeed('mdpi','microorganisms'), 'https://www.mdpi.com/rss/journal/microorganisms');
  assert.equal(publisherFeed('plos','plosone'), 'https://journals.plos.org/plosone/feed/atom');
  assert.equal(publisherArticle('nature','s41587-026-03380-1'), 'https://www.nature.com/articles/s41587-026-03380-1');
  for (const invalid of ['../code', 'https://example.org', 'x?a=b', '//example.org', '..', 'x#foo', '']) {
    for (const publisher of ['frontiers','mdpi','nature','plos','sciencedirect','external']) {
      assert.equal(publisherFeed(publisher, invalid), null);
      assert.equal(publisherArticle(publisher, invalid), null);
    }
    assert.equal(pubmedVenue(invalid), null);
  }
  const bad = value();
  bad[1][0].articles[0][1] = '//example.org';
  assert.throws(() => directoryData(bad, info));
});
test('PubMed journal IDs retain leading zeros and print and electronic ISSNs share one selection', () => {
  const row = ['9815657', 'Metabolic engineering', 'Metab Eng', ['1096-7176','1096-7184']];
  const nlm = nlmJournals([1,[row]], 1);
  for (const term of ['9815657','1096-7176','10967184','METAB ENG']) {
    assert.equal(directorySearch({ nlm }, { term, mode: 'nlm' })[0].code, '9815657');
  }
  assert.equal(new URL(pubmedVenue('0372351')).searchParams.get('term'), '0372351[jid]');
  assert.throws(() => nlmJournals([1,[row,row]], 2));
});
