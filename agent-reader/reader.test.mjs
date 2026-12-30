import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { requestFor } from './context.mjs';
import { fullText } from './service.mjs';
import { startReader } from './start.mjs';

const sample = { action: 'translate', title: 'Review', reference: 'PMID 12',
  scope: '所选文字', text: 'No difference at p < 0.01.', question: 'not sent' };
const post = data => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-bioscope-reader': '1' },
  body: JSON.stringify(data) });

test('原文边界、翻译精度与入参白名单', () => {
  const { system, prompt } = requestFor({ ...sample, settings: 'PRIVATE' });
  assert.match(system, /否定.*数值.*单位/);
  assert.match(prompt, /p < 0.01/);
  assert.doesNotMatch(prompt, /PRIVATE|not sent/);
  for (const fields of [{ action: 'run' }, { scope: '全文' }, { text: 'x'.repeat(10001) }, { action: 'ask', question: '' }])
    assert.throws(() => requestFor({ ...sample, ...fields }));
  assert.match(requestFor({ ...sample, action: 'ask' }).system, /原文依据/);
});

test('本地服务限制路径和来源，点击请求前不调用模型，拒绝静默更换模型', async t => {
  const seen = [];
  const reader = await startReader({ adapter: { label: 'Mock', ask: async x => { seen.push(x); return 'result'; } } });
  t.after(reader.close);
  const get = (path, options) => fetch(reader.url + path, options);
  for (const url of ['', 'library/index.html', 'bioscope/assist/pane.js', 'bioscope/assist/status'])
    assert.equal((await get(url)).status, 200);
  for (const url of ['.env', 'library/../package.json', 'bioscope/assist/start.mjs', 'library/%2e%2e%2f.env'])
    assert.equal((await get(url)).status, 404);
  const send = data => get('bioscope/assist/ask', data);
  assert.equal((await send({ method: 'POST' })).status, 403);
  assert.equal((await send({ ...post(sample), headers: { ...post(sample).headers, origin: 'https://example.org' } })).status, 403);
  assert.equal((await send(post(sample))).status, 409);
  assert.equal((await send(post({ ...sample, model: 'Mock', text: 'a'.repeat(70000) }))).status, 413);
  assert.equal(seen.length, 0);
  assert.equal((await (await send(post({ ...sample, model: 'Mock' }))).json()).answer, 'result');
  assert.equal(seen.length, 1);
});

test('开放正文仅向固定服务发送有效 PMCID，限制大小并核对返回编号', async () => {
  const signal = new AbortController().signal;
  let calls = 0;
  const load = (id, body) => fullText(id, signal, async (url, opts) => {
    calls++;
    assert.equal(url, 'https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/PMC12/unicode');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.credentials, 'omit');
    return new Response(body);
  });
  await assert.rejects(load('PMC12/other', ''));
  assert.equal(calls, 0);
  const article = id => JSON.stringify([{ source: 'PMC', documents: [{ id, passages: [
    { text: 'Title', infons: { section_type: 'TITLE' } },
    { text: 'Methods', infons: { type: 'title_1' } },
    { text: 'Study text', infons: { type: 'paragraph' } },
    { text: 'Not body', infons: { type: 'paragraph', section_type: 'REF' } },
  ] }] }]);
  assert.equal((await load('PMC12', article('12'))).blocks.length, 2);
  await assert.rejects(load('PMC12', article('13')));
  await assert.rejects(load('PMC12', '<html/>'));
  await assert.rejects(load('PMC12', 'x'.repeat(11 * 1024 * 1024)));
});

test('stdio MCP 与本机页面实测联通，翻译只交付主动选取的片段', {timeout: 15000}, async t => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('start.mjs', import.meta.url)), '--mcp'],
    { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, env: { ...process.env, BIOSCOPE_READER_PORT: '0' } });
  t.after(() => { child.stdin.end(); child.kill(); });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  async function rpc(method, params) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const reply = JSON.parse((await lines.next()).value);
    assert.equal(reply.id, id);
    return reply.result;
  }
  const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).structuredContent;
  await rpc('initialize', { protocolVersion: '2025-06-18' });
  const { url } = await tool('bioscope_open');
  const base = url + 'bioscope/assist/';
  const { label } = await (await fetch(base + 'status')).json();
  assert.equal((await tool('bioscope_next')).request, null);
  const result = fetch(base + 'ask', post({ ...sample, model: label }));
  const { request } = await tool('bioscope_next', { waitMs: 3000 });
  assert.match(request.prompt, /No difference/);
  assert.equal((await tool('bioscope_reply', { id: request.id, text: '未观察到差异。' })).accepted, true);
  assert.equal((await (await result).json()).answer, '未观察到差异。');
});
