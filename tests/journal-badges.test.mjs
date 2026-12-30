import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { journalLookup, journalLine, createJournalBadges, publicJournalTotals } from '../dist/journal-badges.js';
import { readJournalTable, parseJournals } from '../dist/journal-import.js';
import { journalIssn, publicationKey } from '../dist/journal-key.js';
import { nlmJournals } from '../dist/journal-directory.js';
import facts from '../dist/journal-facts.js';
import info from '../dist/catalog-nlm-info.js';

const directory = nlmJournals(JSON.parse(gunzipSync(readFileSync(new URL('../dist/volumes/' + info.hash + '.bin', import.meta.url)))));
const journals = directory.filter(j => ['Nature', 'Front Microbiol', 'Metab Eng'].includes(j.short));
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<', '&lt;').replaceAll('"','&quot;');
const lookup = journalLookup();
const current = {journal:'Front. Microbiol.', publishedAt:'2025-07-10', doi:'10.1000/abcd?x#y'};
const summary = line => line.split('</summary>')[0];
const metric = p => journalLine(p, 'Europe PMC', esc, lookup);
const csv = '\ufeffISSN,期刊名,年份,IF,JCR分区,中科院分区,中科院年份,学科,来源\r\n' +
  '1664-302X,Front Microbiol,2024,4.2,Q2,3区,2023,"A, B","<b>""local""</b>"\r\n';

test('Europe PMC month starts keep the supplied date and link only to a consistent MED identifier', () => {
  const record = { source: 'MED', sourceId: '20758816', pmid: '20758816', provider: 'europepmc', publishedAt: '1900-01-01' };
  const line = overrides => journalLine({ ...record, ...overrides }, 'Europe PMC', String, () => null);
  const raw = line({});
  assert.match(raw, /来源日期 1900-01-01/);
  assert.match(raw, /Europe PMC 可能补全/);
  assert.match(raw, /href="https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/20758816\/" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(raw.split('</summary>')[0], /补全|核对日期/);
  for (const overrides of [{ pmid: '12345' }, { sourceId: '20758816/other' }, { sourceId: null }]) {
    assert.doesNotMatch(line(overrides), /pubmed\.ncbi/);
  }
  for (const overrides of [{ provider: 'pubmed' }, { source: 'PMC' }, { publishedAt: '1900' },
    { publishedAt: '1900-13-01' }, { publishedAt: '1900-01-13' }]) assert.doesNotMatch(line(overrides), /补全|pubmed\.ncbi/);
  const imported = { provider: undefined, collection: 'PubMed', url: 'https://europepmc.org/article/MED/20758816' };
  assert.doesNotMatch(line(imported), /补全|pubmed\.ncbi/);
  assert.doesNotMatch(line({ ...imported, collection: 'Europe PMC', provider: 'pubmed' }), /补全|pubmed\.ncbi/);
  assert.doesNotMatch(line({ provider: undefined, url: 'https://example.org/article/MED/20758816' }), /补全|pubmed\.ncbi/);
  const saved = line({ provider: undefined, pmid: undefined, url: 'https://europepmc.org/article/MED/20758816', publishedAt: '1970-02-01' });
  assert.match(saved, /来源日期 1970-02-01/);
  assert.match(saved, /pubmed\.ncbi\.nlm\.nih\.gov\/20758816\//);
});

test('an archived ISSN pair needs the matching journal and two distinct verified serials', () => {
  const ids = ['0028-0836', '1476-4687'];
  const pair = ids.join(',');
  const journal = 'Nature';
  const expected = lookup({ journal, issn: ids });
  assert.equal(expected.code, '0410462');
  assert.deepEqual(lookup({ journal, issn: pair }), expected);
  assert.deepEqual(lookup({ journal, issn: ids.toReversed().join(',') }), expected);
  for (const change of [
    { journal: '' }, { journal: 'Different journal' }, { journal: 'Front Microbiol' }, { isPreprint: true },
    { journalIssn: '1664-302X' }, { source: 'PPR' }, { publicationType: 'preprint' },
    ...['0028-0836,1664-302X', '0028-0836,0028-0836', '0028-0836,0000-0000', '0028-0836,',
      '0028-0836,1476-4687,', '0028-0836,1476-4687,1664-302X', '0028-0836, 1476-4687',
      '0028-0836,1476-4680', '0028-0836,bad'].map(issn => ({ issn })),
  ]) assert.equal(lookup({ journal, issn: pair, ...change }), undefined);
  assert.equal(lookup({ journal: 'J Agric Food Chem', issn: '0021-8561,1090-7165,1520-5118' }), undefined);
  const custom = journalLookup(parseJournals('ISSN,年份,IF\n0028-0836,2024,3.2', journals));
  assert.deepEqual(custom({ journal, issn: pair }), custom({ journal, issn: ids }));
  assert.equal(custom({ journal, issn: pair }).entries[0].local, true);
  assert.equal(custom({ journal, issn: '0028-0836,1664-302X' }), undefined);
});

test('public publisher evidence is independent, traceable and keyed by unique names or serial identifiers', () => {
  assert(publicJournalTotals[0] >= 500);
  assert.equal(publicationKey('Sci.  Rep.'), 'scirep');
  assert.equal(journalIssn('1664302x'), '1664-302X');
  assert.equal(journalIssn('1664-3021'), '');
  for (const [code, , , issns, names, primary, cas] of facts.rows) {
    for (const issn of issns) assert.equal(lookup({issn})?.code, code);
    for (const journal of names) assert.equal(lookup({journal})?.code, code);
    for (const ref of [primary, cas].filter(Boolean)) assert.match(facts.sources[ref[2]][2], /^https:\/\//);
  }
  assert.equal(lookup({journal:'Nature'}).code, '0410462');
  assert.equal(lookup({journal:'Nature', issn:'1664-302X'}), undefined);
  assert.equal(lookup({journal:'Nature', issn:'bad'}), undefined);
  assert.equal(lookup({journal:'Nature', issn:['0028-0836', '1664-302X']}), undefined);
  assert.equal(lookup({journal:'Nature Communications Plus'}), undefined);
  assert.equal(lookup({journal:'Nature',isPreprint:true}), undefined);
  assert.equal(lookup({journal:'Nature',provider:'biorxiv'}), undefined);
  assert.equal(lookup({journal:'Nature',publicationType:'preprint'}), undefined);
});

test('publisher metrics keep the verification day separate from the article and reporting years', () => {
  for (const [journal, score, year] of [
    ['Trends Biotechnol', '16.6', 0],
    ['Plant Physiol Biochem', '6.2', 0],
    ['Crit Rev Biotechnol', '8.7', 2025],
    ['ACS Appl Bio Mater', '5.6', 0],
    ['ACS Sens', '10.9', 0],
    ['J Exp Bot', '6.5', 2025],
    ['ACS Biomater Sci Eng', '6.0', 0],
    ['Small', '11.9', 0],
    ['Plant Physiol', '8.2', 2025],
    ['Nat Prod Rep', '12.5', 2025],
  ]) {
    const paper = { journal, publishedAt: '1988' };
    const match = lookup(paper);
    assert.equal(match?.entries[0].value, score, journal);
    assert.equal(match.entries[0].year, year);
    const line = metric(paper);
    assert.ok(line.includes('公开资料核对日期 2026-12-27'));
    assert.ok(line.includes(year ? year + ' 年' : '发布页未注明统计年'));
    assert.match(summary(line), /1988/);
    assert.doesNotMatch(summary(line), /中科院/);
    if (journal !== 'Crit Rev Biotechnol') assert.doesNotMatch(summary(line), /JCR/);
  }
  assert.match(metric(current), /公开资料核对日期 2026-12-26/);
});

test('only the best JCR quartile disclosed by the publisher appears on the matched serial', () => {
  const paper = { issn: '0738-8551', journal: 'Critical reviews in biotechnology' };
  const line = metric(paper);
  assert.match(summary(line), /IF 8\.7.*JCR Q1/);
  assert.match(line, /出版社列出的最高 JCR 分区/);
  assert.match(line, /https:\/\/www\.tandfonline\.com\/journals\/ibty20\/about-this-journal/);
  assert.equal(lookup({ ...paper, issn: '0167-7799' }), undefined);
  assert.equal(lookup({ ...paper, isPreprint: true }), undefined);
});

test('journal row folds absent fields and separates publication dates, rank methods, DOI and letters', () => {
  const line = metric(current);
  assert.match(summary(line), /Front\. Microbiol\..+2025.+Europe PMC.+IF .+JCR Q1/);
  assert.doesNotMatch(summary(line), /中科院|DOI|CiteScore|未核实/);
  assert.match(line, /出版社列出的 JIF 分区/);
  assert.match(line, /https:\/\/doi\.org\/10\.1000\/abcd%3Fx%23y/);
  const noMatch = metric({...current,journal:'Unknown <journal>',pmid:'18345588'});
  assert.match(noMatch, /文献评论/);
  assert.match(noMatch, /&lt;journal>/);
  assert.doesNotMatch(summary(noMatch), /IF |JCR |中科院 /);
  assert.match(metric({journal:'Metab Eng'}), /未注明统计年/);
  assert.match(metric({journal:'Synth Syst Biotechnol'}), /中科院 1区/);
  assert.match(metric({journal:'Molecules'}), /最高 JCR 分区/);
  assert.match(metric({journal:'Nature',pmid:'42257438'}), /期刊来信/);
});

test('local import keeps true years separate, escapes text and falls back for blank cells only', () => {
  const rows = parseJournals(csv, journals);
  assert.deepEqual(readJournalTable(JSON.stringify(rows)),rows);
  const q = journalLookup(rows);
  const line = journalLine(current,'PubMed',esc,q);
  assert.match(summary(line),/IF 4.2 · 本机.+JCR Q2 · 本机.+中科院 3区 · 本机/);
  assert.match(line,/2023 年 · A, B · 本机导入/);
  assert.doesNotMatch(line, /<b>|href="<|https:\/\/www.frontiersin.org/);
  assert.match(line, /&lt;b>&quot;local&quot;/);
  const one = journalLookup(parseJournals('ISSN\t年份\t中科院分区\n1664302x\t2024\t1',journals))(current);
  assert.strictEqual(one.entries[2].local, true);
  assert.strictEqual(one.entries[0].url, lookup(current).entries[0].url);
  assert(!lookup(current).entries[2]);
});

test('a bad year, invalid serial, unexpected quote, duplicate, mismatching ID or ambiguous title cannot replace a table', () => {
  for (const data of [csv.replace('302X','3021'),csv.replace('2024','2999'),csv.replace('4.2','4e2'),
    csv.replace('Q2','Q5'),csv.replace('3区','6区'),csv.replace('Front Microbiol','Nature'),csv + csv.split('\r\n')[1],
    '期刊名,年份,IF\nNature,2023,"1.4', 'ISSN,年份,IF\n,,3','期刊名,年份,IF\nNature,2023,=1+1',
    '期刊名,年份,JCR,IF,JIF\nNature,2023,Q1,2.3,3.4']) assert.throws(() => parseJournals(data,journals));
  assert.throws(() => parseJournals('期刊名,年份,IF\nNature,2023,2.3',[...journals,{...journals[0], name:'Nature', short:'Something'}]));
  assert.throws(() => readJournalTable('[]'));
  assert.throws(() => readJournalTable(JSON.stringify(parseJournals(csv,journals)).replace('Q2','Q5')));
});

test('file selection is a preview, apply is guarded against concurrent tabs, clear is explicit', async t => {
  const original = globalThis.document;
  globalThis.document = { getElementById: () => null };
  t.after(() => { if (!original) delete globalThis.document; else globalThis.document = original; });
  let value = null;
  const storage = { getItem: () => value, setItem: (k, v) => {value=v;}, removeItem: () => {value=null;} };
  const ui = createJournalBadges({ storage, esc, fetchDirectory: async () => journals, notify: () => {}, key: 'test' });
  await ui.select(new Blob([csv]));
  assert.equal(value,null);
  assert.match(ui.panel(), /已核对 1 种/);
  value = 'another tab';
  ui.action('apply');
  assert.equal(value,'another tab');
  value = null;
  ui.action('apply');
  assert.match(ui.line(current,'Europe PMC'),/IF 4.2 · 本机/);
  ui.action('remove');
  ui.action('cancel');
  assert(value);
  ui.action('remove');
  ui.action('apply');
  assert.equal(value,null);
  assert.doesNotMatch(ui.line(current,'Europe PMC'),/IF 4.2 · 本机/);
});
