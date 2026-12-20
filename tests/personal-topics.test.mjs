import test from 'node:test';
import assert from 'node:assert/strict';
import { localTopicMatches, localTopicOnlineChoices, localTopicSnapshot } from '../dist/local-topics.js';
import { onlineQuery } from '../dist/online-search.js';
import { readingSearchResults } from '../dist/reader.js';

function topic(phrases, extra = {}) {
  return localTopicSnapshot({ id:'test', name:'内部名称', enabled:true, phrases, ...extra });
}

test('personal topics can match papers outside the followed categories and support a second search', () => {
  const papers = [{id:'a',title:'Coastal survey',abstract:'March',topics:['synthetic']},
    {id:'b',title:'Weather',abstract:'Coastal data',topics:['microbial']},
    {id:'c',title:'Unrelated',abstract:'March',topics:['bioai']}];
  const found = localTopicMatches(papers,[topic(['coastal'])]);
  assert.deepEqual([...found.keys()],['a','b']);
  const filtered = readingSearchResults(papers.filter(p=>found.has(p.id)), 'March');
  assert.deepEqual(filtered.papers.map(p=>p.id),['a']);
});

test('online drafts include phrases only, never the topic name or its browser identifier', () => {
  const options=localTopicOnlineChoices(topic(['air quality','water quality']));
  assert.deepEqual(options[0].fields,{anyPhrases:'air quality, water quality'});
  assert.equal(onlineQuery(options[0].fields).query,'("air quality" OR "water quality")');
  assert.deepEqual(options.slice(1).map(v=>v.fields),[{terms:'air quality'},{terms:'water quality'}]);
});

test('long groups, six or more phrases and embedded commas keep every individual option intact', () => {
  for(const inputs of [['one','two','three','four','five','six'],['x'.repeat(99),'y'.repeat(99)],['1,2','a，b']]){
    const opts=localTopicOnlineChoices(topic(inputs));
    assert.deepEqual(opts.map(x=>x.fields.terms),inputs);
    for(const o of opts)assert.equal(onlineQuery(o.fields).query,'"'+o.fields.terms+'"');
  }
});

test('the bilingual opt-in adds glossary terms to online choices without changing saved phrases', () => {
  const entry=topic(['机器学习'],{bilingual:true});
  const names=localTopicOnlineChoices(entry).map(v=>v.fields.terms);
  assert(names.includes('机器学习')&&names.some(x=>x?.toLowerCase()==='machine learning'));
  assert.deepEqual(entry.phrases,['机器学习']);
  assert.deepEqual(localTopicOnlineChoices(topic(['机器学习']))[0].fields,{terms:'机器学习'});
});
