import test from 'node:test';
import assert from 'node:assert/strict';
import {
  localTopicMatches, localTopicPreview, localTopicSnapshot, localTopicHighlights,
  localTopicOnlineChoices, restoreLocalTopics,
} from '../dist/local-topics.js';
import { readingHit } from '../dist/reading-hit.js';

const basic = { id:'a', name:'AI', enabled:true, phrases:['AI'] };
const exact = { ...basic, wholeWords:true };
const papers = ['chain','AI-assisted','air quality','ＡＩ综述','bioAI','AI2','AI_model','AI.','中文ai分析','AI–based']
  .map((title,id)=>({title,id:'p'+id}));
const matches = (topic, rows = papers) => [...localTopicMatches(rows, [topic]).keys()];

test('old personal topics stay literal, word boundaries apply only after explicit selection',()=>{
  assert.deepEqual(localTopicSnapshot(basic), basic);
  assert.deepEqual(localTopicSnapshot({ ...basic, wholeWords:'true' }), basic);
  assert.deepEqual(restoreLocalTopics([exact]).items,[exact]);
  assert.equal(matches(basic).length,papers.length);
  assert.deepEqual(matches(exact),['p1','p3','p7','p8','p9']);
  assert.deepEqual(localTopicOnlineChoices(exact),localTopicOnlineChoices(basic));
});

test('partial and whole phrase counts follow the selected glossary option and leave Chinese usable',()=>{
  assert.deepEqual(localTopicPreview(papers,['AI'],{},exact), {direct:5,total:5,extraTerms:[],partial:10,whole:5});
  const rows=['机器学习技术','machine  learning','machine learningtools','pre-machine-learning','unrelated']
    .map((title,id)=>({title,id:String(id)}));
  const bilingual={...exact,phrases:['机器学习'],bilingual:true};
  assert.deepEqual(matches(bilingual,rows),['0','1','3']);
  const preview=localTopicPreview(rows,bilingual.phrases,{},bilingual);
  assert.deepEqual([preview.direct,preview.total,preview.partial,preview.whole],[1,3,4,3]);
  const off=localTopicPreview(rows,bilingual.phrases,{},exact);
  assert.deepEqual([off.partial,off.whole],[1,1]);
});

test('highlights use the same valid occurrence even after repeated spaces or Unicode normalization',()=>{
  const terms=localTopicHighlights(exact);
  for (const text of ['chain with AI','chain  with   ＡＩ', 'chainAI AI','ﬁrst chain AI', 'chain  研究AI数据']) {
    const hit=readingHit({title:text},null,terms);
    assert.equal(hit.match.normalize('NFKC'),'AI');
    assert.equal(hit.start,text.includes('ＡＩ')?text.indexOf('ＡＩ'):text.lastIndexOf('AI'));
  }
  const row={title:'chain and rainfall',abstract:'Using AI for reading'};
  assert.equal(readingHit(row,null,terms).source,'abstract');
  assert.equal(readingHit({title:row.title},null,terms),null);
  assert.equal(readingHit(row,null,['AI']).match,'ai');
  assert.equal(readingHit({title:row.title},{titleZh:'中文ＡＩ文献'},terms).match,'ＡＩ');
});

test('punctuation in the topic is always literal and never interpreted as a pattern',()=>{
  const topic={...exact,phrases:['A+B','[abc]','C++']};
  const rows=['A+B report','AAAAB','[abc] note','C++','XC++','ANa+B'].map((title,id)=>({title,id:String(id)}));
  assert.deepEqual(matches(topic,rows),['0','2','3']);
});
