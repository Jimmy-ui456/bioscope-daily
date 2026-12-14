import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOPICS, classify, collectTopic, mergePapers, buildQuery } from '../dist/core.js';
import { matchesBioAI, withBioAITopic } from '../dist/bio-ai.js';
import { readLocalReaderState } from '../dist/local-state.js';
import { crossrefRecord } from '../dist/crossref-supplement.js';
import { collectPubmedCitations } from '../backend/pubmed.mjs';

const bio = TOPICS.find(t => t.id === 'bioai');
const at = new Date('2026-12-14T10:00:00Z');
test('the fourth research direction is available without changing existing subscriptions or the schedule', async () => {
  const config = JSON.parse(await readFile(new URL('../config/monitor.json', import.meta.url), 'utf8'));
  assert.equal(bio.name, '生物 + AI');
  assert.deepEqual(config.topics, ['synthetic', 'metabolic', 'microbial', 'bioai']);
  assert.equal(config.scheduleBeijing, '07:17');
  assert.deepEqual(readLocalReaderState({ getItem: () => null }).settings.topics, config.topics);
  const old = ['synthetic', 'microbial'];
  const saved = { topics: old, days: 30, reportDays: 7 };
  const state = readLocalReaderState({ getItem: key => key.endsWith('.settings') ? JSON.stringify(saved) : null });
  assert.deepEqual(state.settings.topics, old);
});
test('the joint subject requires both AI and life science evidence, including older bilingual records', () => {
  for (const [title, abstract] of [['AI for biology'], ['Machine-learning methods', 'A review of bioinformatics.'],
    ['人工智能与生命科学'], ['机器学习', '生物信息学'], ['Protein data', 'Deep learning'], ['生物 + AI']]) {
    assert.ok(matchesBioAI(title, abstract), title);
  }
  for (const title of ['Machine learning for finance', 'AI in transport', 'Protein supply chain', 'Microbial diversity', '传统生物学']) {
    assert.ok(!matchesBioAI(title), title);
    assert.ok(!classify({ title }, 'bioai').includes('bioai'));
  }
  const old = Object.freeze({ title: 'Machine learning in biology', abstract: '', id: 'a', topics: Object.freeze(['synthetic']) });
  const [updated] = mergePapers([old], []);
  assert.deepEqual(updated.topics, ['synthetic', 'bioai']);
  assert.deepEqual(old.topics, ['synthetic']);
  assert.equal(withBioAITopic(updated), updated);
  assert.deepEqual(mergePapers([updated], [old])[0].topics, updated.topics);
});
test('Europe PMC uses two clauses and keeps hit counts distinct from confirmed records', async () => {
  const query = buildQuery(bio, 30, at);
  assert.match(query, /TITLE_ABS:"machine learning".*\) AND \(TITLE_ABS:"biology"/);
  const fixture = { source: 'MED', firstPublicationDate: '2026-12-13', title: 'Machine learning' };
  const result = await collectTopic(bio, { at, fetchImpl: async url => {
    assert.equal(new URL(url).searchParams.get('query'), query);
    return { ok: true, json: async () => ({ hitCount: 2, resultList: { result: [
      { ...fixture, id: '119', abstractText: 'Computational biology review.' },
      { ...fixture, id: '120', abstractText: 'Traffic forecasts.' },
    ] } }) };
  } });
  assert.equal(result.hitCount, 2);
  assert.deepEqual(result.papers.map(p => p.id), ['pmid:119']);
});
test('supplemental sources cannot assign the topic to unrelated machine learning citations', async () => {
  const date = { 'date-parts': [[2026, 12, 14]] };
  const check = title => crossrefRecord({ type: 'journal-article', title: [title], DOI: '10.1234/fixture', issued: date },
    'machine learning', '2026-12-01', '2026-12-14');
  assert.ok(check('Machine learning in biology'));
  assert.equal(check('Machine learning in finance'), null);
  const result = await collectPubmedCitations(bio, { at, wait: async () => {}, fetchImpl: async url => {
    const target = new URL(url);
    if (target.pathname.endsWith('esearch.fcgi')) {
      assert.match(target.searchParams.get('term'), /"machine learning"\[Title\/Abstract\].* AND .*"biology"\[Title\/Abstract\]/);
      return { ok: true, json: async () => ({ esearchresult: { count: 2, idlist: ['1','2'] } }) };
    }
    return { ok: true, json: async () => ({ result: { uids: ['1', '2'],
      1: { uid: '1', pubdate: '2026 Dec 14', title: 'Machine learning in biology' },
      2: { uid: '2', pubdate: '2026 Dec 14', title: 'Machine learning in finance' },
    } }) };
  } });
  assert.deepEqual(result.papers.map(p => p.pmid), ['1']);
});
