import assert from 'node:assert/strict';
import test from 'node:test';
import { readingSearchResults } from '../dist/reader.js';
import { readingHit } from '../dist/reading-hit.js';
import { catalogIndex, catalogSearch } from '../dist/library-catalog.js';
import { shortFormExpansion } from '../dist/search-terms.js';
import { confirmedTerms } from '../dist/search-interests.js';

const papers = ['Supply chain and strain', 'Açai juice', 'Mainstream AI-assisted research', 'ＡＩ研究', 'Protein discovery',
  'Large language model and artificial intelligence', 'BioAI 2', 'AI_x AI2', '人工智能与蛋白质', 'machine learning'].map((title, i) => ({
    id: String(i), title, abstract: i === 4 ? 'Using AI for annotation' : 'Reviewed',
    authors: 'Ai', journal: 'AI', topics: ['bioai'] }));
const { records } = catalogIndex({ current: papers });
const recent = query => readingSearchResults(papers, query, {}, { locate: true, titleFirst: true, suggestBilingual: true });
const search = (query, options = {}) => catalogSearch(records, { query, ...options });
const ids = result => result.papers.map(item => (item.paper ?? item).id).sort();

test('short search terms require independent words in both search paths, ignoring metadata labels', () => {
  for (const query of ['AI', 'ai', 'ＡＩ', 'TIAB:AI', '"AI"', '题名摘要："AI"']) {
    assert.deepEqual(ids(recent(query)), ['2','3','4']);
    assert.deepEqual(ids(search(query)), ['2','3','4']);
  }
  assert.deepEqual(ids(search('AI', { titleOnly: true })), ['2','3']);
  assert.deepEqual(ids(search('AI', { within: 'annotation' })), ['4']);
  assert.deepEqual(ids(search('(AI OR 蛋白质) NOT annotation')), ['2','3','8']);
  assert.equal(recent('AI').titleFirstCount, 2);
  for (const bad of ['TIAB:', 'TIAB:"', '"AI', '题名摘要: ""']) assert.ok(search(bad).error);
  assert.deepEqual(confirmedTerms(recent('AI')), ['ai']);
  assert.deepEqual(confirmedTerms(recent('Protein NOT AI')), []);
});

test('the exact term is marked instead of an earlier substring, including a later page without retained scoring evidence', () => {
  const first = recent('AI');
  assert.equal(readingHit(papers[2], null, first.matchedTerms(papers[2])).match, 'AI');
  assert.equal(readingHit(papers[4], null, first.matchedTerms(papers[4])).source, 'abstract');
  const current = Array.from({ length: 64 }, (_, i) => ({ id: 'p' + i, title: 'Chain and AI in item ' + i, abstract: 'Text' }));
  const output = catalogSearch(catalogIndex({ current }).records, { query: '(AI AND absent) OR AI', within: 'NOT missing' });
  assert.equal(output.evidence.size, 24);
  for (const row of output.papers.slice(20,60)) {
    assert.deepEqual(output.matchedTerms(row), [{ text: 'ai', wholeWords: true }]);
    assert.equal(readingHit(row.paper, null, output.matchedTerms(row)).match, 'AI');
  }
  assert.equal(output.evidence.size, 24);
});

test('expanded meanings require selection and are reversible, also for literal long forms', () => {
  const choice = shortFormExpansion('AI');
  assert.deepEqual(choice.terms, ['人工智能','artificial intelligence']);
  assert.equal(recent('AI').expansion.extra, 2);
  assert.equal(recent(choice.query).originalTerm, 'AI');
  assert.deepEqual(ids(recent(choice.query)), ['2','3','4','5','8']);
  assert.deepEqual(ids(search(choice.query)), ['2','3','4','5','8']);
  assert.deepEqual(ids(search('TIAB:"人工智能"')), ['8']);
  assert.equal(shortFormExpansion('AI OR ML'), null);
  assert.equal(shortFormExpansion('"AI"'), null);
  assert.equal(shortFormExpansion('protein'), null);
});

test('technical initialisms do not broaden unrelated compounds or change established DNA and RNA substring matches', () => {
  for (const token of ['LLM', 'ML','DL','CNN','NLP','RNN','GNN']) {
    const relevant = [{id:'1',title:'via '+token+'-based analysis'}, {id:'2',title:'pre'+token+'omics'}, {id:'3',title:'abc_'+token}];
    assert.deepEqual(ids(readingSearchResults(relevant,token)), ['1']);
    assert.deepEqual(ids(catalogSearch(catalogIndex({current:relevant}).records, {query:token})), ['1']);
  }
  for (const query of ['RNA','DNA']) {
    const count = readingSearchResults([{ id:'n',title:'mRNA and cDNA across studies' }],query).papers.length;
    assert.equal(count, 1);
  }
});
