import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaper } from '../dist/core.js';
import { fetchSharedLibrary, planSharedRefresh } from '../dist/shared-refresh.js';

const at = '2026-12-10T12:00:00.000Z';
const snapshot = (abstractText = '') => ({ fetchedAt: at, papers: [normalizePaper({
  source: 'MED', id: '123', title: 'Atlas index.', doi: '10.1234/geo',
  firstPublicationDate: '2026-12-01', abstractText,
}, 'synthetic', at)] });
const current = { origin: 'sample', papers: [] };
const payload = (etag = 'W/"v1"', body = snapshot()) => Response.json(body, { headers: etag ? { ETag: etag } : {} });
const unchanged = etag => new Response(null, { status: 304, headers: etag ? { ETag: etag } : {} });

async function poll(previous, response, expectedTag) {
  let request;
  const incoming = await fetchSharedLibrary(previous, async (url, options) => {
    request = { url, options };
    if (response instanceof Error) throw response;
    return response;
  });
  // Assert outside the mock. Fetch errors, including any thrown by a mock,
  // intentionally leave the last readable snapshot intact.
  assert.equal(request.url, './library.json');
  assert.equal(request.options.method ?? 'GET', 'GET');
  assert.equal(request.options.body, undefined);
  assert.equal(request.options.cache, 'no-store');
  assert.deepEqual([...new Headers(request.options.headers)], expectedTag ? [['if-none-match', expectedTag]] : []);
  return planSharedRefresh(previous, incoming, current, false);
}

test('首次完整读库，验证器只在内存保存，304 沿用同一个对象且不解析正文', async () => {
  const first = await poll(null, payload());
  assert.equal(first.status, 'updated');
  assert.deepEqual(first.library, snapshot());
  const response = unchanged();
  let parsed = false;
  response.json = async () => { parsed = true; throw new Error(); };
  const next = await poll(first.library, response, 'W/"v1"');
  assert.equal(next.library, first.library);
  assert.equal(next.status, 'same');
  assert.equal(next.patch, null);
  assert.equal(parsed, false);
});

test('旧快照、读库失败、错误 JSON 与无效时间均不替换上次验证器', async () => {
  const { library } = await poll(null, payload());
  const older = { ...snapshot(), fetchedAt: '2026-12-09T12:00:00.000Z' };
  for (const [response, status] of [
    [payload('"old"', older), 'stale'], [payload('"bad"', { papers: [{}] }), 'unavailable'],
    [payload('"bad"', { ...snapshot(), fetchedAt: 'bad' }), 'unavailable'],
    [new Response('{', { headers: { ETag: '"bad"' } }), 'unavailable'],
    [new Response(null, { status: 503 }), 'unavailable'], [new Error('offline'), 'unavailable'],
  ]) {
    const plan = await poll(library, response, 'W/"v1"');
    assert.equal(plan.status, status);
    assert.equal(plan.library, library);
    assert.equal(plan.patch, null);
  }
  assert.equal((await poll(library, unchanged(), 'W/"v1"')).status, 'same');
});

test('相同采集时间可补齐摘要，换标签而内容未变不重复合并', async () => {
  const { library } = await poll(null, payload());
  const identical = await poll(library, payload('"v2"'), 'W/"v1"');
  assert.equal(identical.status, 'same');
  assert.equal(identical.patch, null);
  const next = await poll(identical.library, payload('"v3"', snapshot('New abstract.')), '"v2"');
  assert.equal(next.status, 'updated');
  assert.equal(next.patch.papers[0].abstract, 'New abstract.');
  assert.equal((await poll(next.library, unchanged('"v3"'), '"v3"')).library, next.library);
});

test('响应体里伪造的标签、缺少标签或无效标头不能开启条件请求', async () => {
  for (const tag of [null, '*', 'bare', '"tag", "other"', '"' + 'x'.repeat(500) + '"']) {
    const first = await poll(null, payload(tag, { ...snapshot(), etag: '"spoof"' }));
    assert.equal((await poll(first.library, payload())).status, 'same');
  }
});

test('无条件或标签冲突的 304 不算成功，下一轮恢复完整请求', async () => {
  assert.equal((await poll(null, unchanged())).status, 'unavailable');
  const first = await poll(null, payload());
  const mismatch = await poll(first.library, unchanged('"other"'), 'W/"v1"');
  assert.equal(mismatch.status, 'unavailable');
  assert.equal(mismatch.library, first.library);
  assert.equal((await poll(mismatch.library, payload())).status, 'same');
});

test('尚未应用的响应不推进标签，如查看详情期间完成的请求', async () => {
  const first = await poll(null, payload());
  await fetchSharedLibrary(first.library, async () => payload('"ignored"', snapshot('While reading')));
  const update = await poll(first.library, payload('"valid"', snapshot('After reading')), 'W/"v1"');
  assert.equal(update.patch.papers[0].abstract, 'After reading');
});
