import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogFile, exportCitation } from '../dist/catalog-export.js';
import { catalogIndex, catalogSearch, unpackRow } from '../dist/library-catalog.js';

test('PubMed summaries and saved online records keep author order without guessing at other sources', async () => {
  const values = async (source, authors) => {
    const paper = { ...live.paper, ...source, authors };
    const { file } = await catalogFile([{ section: 'current', paper }], { format: 'ris' });
    return (await file.text()).split('\r\n').filter(s => s.startsWith('AU  - ')).map(s => s.slice(6));
  };
  const pubmed = { collection: 'PubMed' };
  assert.deepEqual(await values(pubmed, 'Lee S, García JM'), ['Lee,S', 'García,JM']);
  assert.deepEqual(await values({ provider: 'pubmed', collection: '' }, 'Lee S, García JM'), ['Lee,S', 'García,JM']);
  assert.deepEqual(await values(pubmed, 'Lee S, Research Team A'), ['Lee S, Research Team A']);
  assert.deepEqual(await values(pubmed, 'Li, Ming; Park, J'), ['Li, Ming', 'Park, J']);
  assert.deepEqual(await values({ collection: 'Other' }, 'Lee S, García JM'), ['Lee S, García JM']);
});

const live = {
  section: 'current', paper: { title: 'A, "quoted" title', authors: 'García AJ, Lee L', collection: 'Europe PMC',
    journal: 'Journal', pmid: '12345678', pmcid: 'PMC123456', publishedAt: '2024-02-29',
    doi: '10.1234/Proof', url: 'https://example.org/record', type: '综述', abstract: 'secret',
    translatedTitle: 'secret', note: 'secret', feedback: 'secret', query: 'secret' },
};
const archive = {
  section: 'archive', archivePosition: 1,
  paper: unpackRow(['Annual record', '10.1234/annual', '', '', '2023', 'Journal', 1, '', '']),
};
const extra = {
  section: 'extra', paper: { title: 'Working paper', provider: 'arxiv', sourceId: '2508.10000', publicationType: 'preprint', version: 3,
    publishedAt: '2025-08-09', url: 'https://arxiv.org/abs/2508.10000v3', publishedDoi: '10.1234/ref' },
};

test('RIS and CSV qualify possible Europe PMC date completion without editing the source date', async () => {
  const historical = { section: 'archive', paper: { title: 'Source dates', source: 'MED', sourceId: '20758816',
    pmid: '20758816', provider: 'europepmc', publishedAt: '1900-01-01', journal: 'Br Med J' } };
  const current = { ...live, paper: { ...live.paper, source: 'MED', sourceId: live.paper.pmid, publishedAt: '2024-03-01' } };
  const other = { ...current, paper: { ...current.paper, collection: 'PubMed' } };
  for (const format of ['ris', 'csv']) {
    const { file } = await catalogFile([historical, current, other, archive], { format });
    const text = await file.text();
    assert.equal(text.match(/Europe PMC 可能补全/g)?.length, 2);
    assert(text.includes(format === 'ris' ? 'PY  - 1900/01/01/' : '"1900-01-01"'));
    assert(text.includes(format === 'ris' ? 'PY  - 2023\r\n' : '"2023"'));
    assert.equal(exportCitation(other).notices.length, 0);
    assert.equal(exportCitation(archive).notices.length, 0);
  }
});

test('RIS preserves scope order, byline boundaries, version links, and real date precision', async () => {
  const options = { format: 'ris', bylines: ['Other', 'Li, Ming; Park, J'] };
  const { file, count, missingAuthors } = await catalogFile([live, archive, extra], options);
  assert.equal(count, 3);
  assert.equal(missingAuthors, 1);
  const text = await file.text();
  const [a, b, c] = text.split('\r\n\r\n');
  assert.equal(text.match(/^TY  - /gm).length, 3);
  assert.equal(text.match(/^ER  - /gm).length, 3);
  assert.match(a, /^TY  - JOUR\r\nTI  - A, "quoted" title\r\nAU  - García,AJ\r\nAU  - Lee,L/);
  assert.match(a, /PY  - 2024\/02\/29\//);
  assert.match(a, /N1  - PMID: 12345678\r\nN1  - PMCID: PMC123456/);
  assert.match(b, /AU  - Li, Ming\r\nAU  - Park, J/);
  assert.match(b, /PY  - 2023\r\n/);
  assert.match(b, /UR  - https:\/\/doi.org\/10.1234\/annual/);
  assert.match(c, /^TY  - MANSCPT/);
  assert.match(c, /N1  - Preprint v3/);
  assert.match(c, /N1  - arXiv: 2508\.10000/);
  assert.match(c, /UR  - https:\/\/arxiv.org\/abs\/2508.10000v3/);
  assert.match(c, /N1  - Published DOI: 10.1234\/ref/);
  assert.doesNotMatch(c, /^DO  - /m);
  assert.doesNotMatch(text, /Other|secret|^AB  - /m);
  assert.equal(archive.paper.authors, '');
  const skipped = await catalogFile([archive], { ...options, skipArchiveAuthors: true });
  assert.equal(skipped.missingAuthors, 1);
  assert.doesNotMatch(await skipped.file.text(), /^AU  - /m);
});

test('CSV keeps one line per citation, quotes commas, neutralizes spreadsheet controls and never includes personal fields', async () => {
  const titles = ['=1+2', '+1', ' -4', '@user', '\t＋11', '\u200b＝1', 'line\nTY  - JOUR'];
  const rows = [live, ...titles.map(title => ({ ...live, paper: { ...live.paper, title } }))];
  const { file } = await catalogFile(rows, { format: 'csv' });
  const text = Buffer.from(await file.arrayBuffer()).toString();
  assert.ok(text.startsWith('\uFEFF"序号","题名"'));
  const lines = text.split('\r\n');
  assert.equal(lines.length, rows.length + 2);
  assert.match(lines[1], /^"1","A, ""quoted"" title"/);
  for (const line of lines.slice(2, 8)) assert.match(line, /^"\d+","'/);
  assert.match(lines.at(-2), /line TY - JOUR/);
  assert.doesNotMatch(text, /secret/);
});

test('cancelled or invalid batches do not yield partial files or forged records', async () => {
  const ctrl = new AbortController();
  const seen = [];
  await assert.rejects(catalogFile(Array(505).fill(live), {
    format: 'ris', signal: ctrl.signal, progress(n) { seen.push(n); ctrl.abort(); },
  }), error => error.name === 'AbortError');
  assert.deepEqual(seen, [500]);
  await assert.rejects(catalogFile([], { format: 'ris' }));
  await assert.rejects(catalogFile([live], { format: 'html' }));
  for (const change of [{ title: '' }, { url: 'javascript:alert(1)' }, { isRetraction: true }]) {
    assert.throws(() => exportCitation({ ...live, paper: { ...live.paper, ...change } }));
  }
  const forged = { ...live, paper: { ...live.paper, title: 'Title\r\nER  - \u2028TY  - GEN', doi: '10.1234/a\nTI  - extra' } };
  const text = await (await catalogFile([forged], { format: 'ris' })).file.text();
  assert.equal(text.match(/^TY  - /gm).length, 1);
  assert.doesNotMatch(text, /^DO  - /m);
});

test('encoded emphasis stays out of displayed and exported titles while the catalog search preserves structured names', () => {
  const row = ['Title with &amp;amp;lt;em&amp;amp;gt;word&amp;amp;lt;/em&amp;amp;gt;', '10.1234/word', '', '', '2023', '', 1, '', ''];
  const { records } = catalogIndex({ rows: [row], bylines: ['Li, Ming; Wu, Tse'] });
  assert.equal(exportCitation(records[0]).title, 'Title with word');
  assert.equal(catalogSearch(records, { author: 'Li Ming' }).papers.length, 1);
  assert.equal(catalogSearch(records, { author: 'Li, Ming' }).papers.length, 1);
  assert.equal(catalogSearch(records, { author: 'Ming Wu' }).papers.length, 0);
});
