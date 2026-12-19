import test from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../server.mjs';

const paths = ['/library.json', '/translations.json', '/public-reports.json', '/sample.json', '/earlier-papers.json', '/discovery.json'];

test('指定公开 JSON 支持 GET 与 HEAD 的强弱 ETag 条件请求', async t => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  for (const pathname of paths) {
    const get = await fetch(base + pathname);
    assert.equal(get.status, 200, pathname);
    assert.match(get.headers.get('cache-control'), /no-cache/);
    const etag = get.headers.get('etag');
    assert.ok(etag, pathname);
    assert.ok(await get.text());

    for (const tag of [etag, `W/${etag}`, '*']) {
      const response = await fetch(base + pathname, { headers: { 'If-None-Match': tag } });
      assert.equal(response.status, 304, `${pathname} ${tag}`);
      assert.equal(response.headers.get('etag'), etag);
      assert.match(response.headers.get('cache-control'), /no-cache/);
      assert.equal(await response.text(), '');

      const head = await fetch(base + pathname, { method: 'HEAD', headers: { 'If-None-Match': tag } });
      assert.equal(head.status, 304, `HEAD ${pathname} ${tag}`);
      assert.equal(head.headers.get('etag'), etag);
      assert.equal(await head.text(), '');
    }
    const head = await fetch(base + pathname, { method: 'HEAD' });
    assert.equal(head.status, 200, `HEAD ${pathname}`);
    assert.equal(head.headers.get('etag'), etag);
    assert.equal(await head.text(), '');
  }
});
