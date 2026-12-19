import test from 'node:test';
import assert from 'node:assert/strict';
import { localTopicSnapshot, restoreLocalTopics, localTopicTerms, localTopicMatches, localTopicPreview } from '../dist/local-topics.js';
import { sourceFingerprint } from '../dist/enrichment.js';

const base = { id: 'ml', name: '学习主题', phrases: ['机器学习'], enabled: true };
const paper = (id, title, abstract = '') => ({ id, title, abstract, publishedAt: '2026-12-18' });

test('旧结构保持不变，仅布尔 bilingual 标记可持久化', () => {
  assert.deepEqual(localTopicSnapshot(base), base);
  assert.equal(localTopicSnapshot({ ...base, bilingual: 'true' }).bilingual, undefined);
  assert.equal(localTopicSnapshot({ ...base, bilingual: true }).bilingual, true);
  assert.equal(restoreLocalTopics([{ ...base, bilingual: true }]).items[0].bilingual, true);
  assert.equal(restoreLocalTopics([{ ...base, bilingual: 'true' }]).items[0].bilingual, undefined);
});

test('主题词仅在选中 bilingual 时加入固定对应词，规范化重复只计一次', () => {
  assert.deepEqual(localTopicTerms(base), ['机器学习']);
  const expanded = localTopicTerms({ ...base, bilingual: true, phrases: ['ＡＢＣ', 'abc', '机器学习'] });
  assert.equal(new Set(expanded.map(x => x.normalize('NFKC').toLowerCase())).size, expanded.length);
  assert.ok(expanded.includes('machine learning'));
  assert.ok(expanded.includes('machine-learning'));
  assert.ok(!localTopicTerms({ ...base, bilingual: 'true' }).includes('machine learning'));
});

test('仅题名摘要及对应译文单字段匹配，不搜索作者或期刊', () => {
  const selected = { ...base, bilingual: true };
  const plain = { ...base, phrases: ['machine learning'] };
  assert.equal(localTopicMatches([paper('old', '机器学习研究')], [plain]).size, 0);
  assert.deepEqual([...localTopicMatches([paper('old', '机器学习研究')], [{ ...plain, bilingual: true }])], [['old', ['学习主题']]]);
  assert.ok(localTopicMatches([paper('forward', 'machine-learning')], [selected]).has('forward'));
  assert.equal(localTopicMatches([paper('forward', 'machine-learning')], [{ ...selected, bilingual: false }]).size, 0);
  assert.ok(localTopicMatches([paper('reverse', '机器学习')], [selected]).has('reverse'));
  assert.equal(localTopicMatches([paper('split', 'machine', 'learning')], [selected]).size, 0);
  assert.equal(localTopicMatches([{ ...paper('meta', 'ordinary'), authors: 'machine learning', journal: '机器学习' }], [selected]).size, 0);
  const p = paper('zh', 'ordinary', 'ordinary');
  const valid = { sourceFingerprint: sourceFingerprint(p), sourceTitle: p.title, sourceAbstract: p.abstract, titleZh: '机器学习', abstractZh: '普通摘要' };
  assert.equal(localTopicMatches([{ ...p, enrichment: { ...valid, sourceFingerprint: 'expired', titleZh: '机器学习' } }], [selected]).size, 0);
  assert.equal(localTopicMatches([{ ...p, enrichment: valid }], [selected]).get('zh')[0], '学习主题');
  assert.equal(localTopicMatches([paper('off', 'machine learning')], [{ ...selected, bilingual: false }]).size, 0);
});

test('预览按论文去重，明确列出新增词，支持保留读者自己输入的对应词', () => {
  const papers = [paper('a', '机器学习', 'machine learning'), paper('b', 'MACHINE LEARNING'), paper('c','machine-learning')];
  assert.deepEqual(localTopicPreview(papers,['机器学习']), { direct: 1, total: 3, extraTerms: ['machine learning','machine-learning'] });
  assert.deepEqual(localTopicPreview(papers,['机器学习','machine learning']), { direct: 2, total: 3, extraTerms: ['machine-learning'] });
  assert.equal(localTopicPreview(papers,['一句不在词表的词组']),null);
  assert.equal(localTopicPreview(papers,Array(13).fill('机器学习')),null);
});
