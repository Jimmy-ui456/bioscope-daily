import { readFile } from 'node:fs/promises';
import { requestFor } from './context.mjs';

export const prefix = '/bioscope/assist';
const assets = new Map([['pane.html', 'text/html'], ['pane.js', 'text/javascript'],
  ['pane.css', 'text/css'], ['context.mjs', 'text/javascript']]);
const maxInput = 65536;
const maxBytes = 10 * 1024 * 1024;

export async function fullText(id, signal, request = fetch) {
  if (!/^PMC[1-9]\d{0,11}$/.test(id)) throw new Error('PMCID');
  const response = await request('https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/' + id + '/unicode',
    { credentials: 'omit', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]) });
  if (!response.ok || Number(response.headers.get('content-length')) > maxBytes) throw new Error('Unavailable');
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    if ((size += chunk.length) > maxBytes) throw new Error('Too large');
    parts.push(chunk);
  }
  const [collection] = JSON.parse(Buffer.concat(parts).toString('utf8'));
  const doc = collection.documents[0];
  const front = doc.passages.find(p => p.infons?.section_type === 'TITLE');
  const info = front.infons;
  const pmc = String(info['article-id_pmcid'] || info['article-id_pmc'] || doc.id).replace(/^PMC/i, '');
  if ('PMC' + pmc !== id || collection.source !== 'PMC') throw new Error('Mismatched article');
  const blocks = [];
  for (const p of doc.passages) {
    if (!p.infons || typeof p.text !== 'string' || !p.text.trim()) continue;
    const { section_type: section, type } = p.infons;
    if (['TITLE', 'ABSTRACT', 'FIG', 'TABLE', 'REF', 'REVIEW_INFO', 'SUPPL'].includes(section)) continue;
    if (type === 'paragraph' || /^title(?:_\d+)?$/.test(type))
      blocks.push({ heading: type !== 'paragraph', text: p.text.trim() });
  }
  if (!blocks.some(b => !b.heading)) throw new Error('Empty article');
  const authors = Object.entries(info).filter(([key]) => /^name_\d+$/.test(key))
    .map(([, value]) => String(value).replace(/(?:surname|given-names):/g, '').replaceAll(';', ' ')).join(', ');
  return { id, doi: info['article-id_doi'], pmid: info['article-id_pmid'], title: front.text,
    authors, license: info.license || doc.infons?.license, blocks };
}

export function assistantHandler({ model, request = fetch }) {
  let running = false;
  return async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const action = path.startsWith(prefix + '/') ? path.slice(prefix.length + 1) : '';
    const reply = (status, data, type = 'application/json') => {
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'" });
      res.end(type === 'application/json' ? JSON.stringify(data) : data);
    };
    const denied = () => reply(403, { error: '请在本机阅读面板操作。' });
    if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) return denied();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(150000)]);
    res.once('close', () => controller.abort());
    try {
      if (req.method === 'GET' && assets.has(action))
        return reply(200, await readFile(new URL(action, import.meta.url)), assets.get(action));
      if (req.method === 'GET' && action === 'status') {
        const provider = model();
        return reply(200, { label: provider.label, ready: !!provider.ask, hint: provider.hint || '' });
      }
      if (req.method !== 'POST' || !['ask', 'fulltext'].includes(action)) return reply(404, {});
      if (req.headers['x-bioscope-reader'] !== '1' || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return denied();
      const chunks = [];
      let size = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        if ((size += chunk.length) > maxInput) {
          req.resume();
          return reply(413, { error: '请缩小选段。' });
        }
        chunks.push(chunk);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { return reply(400, { error: '请求格式无效。' }); }
      if (action === 'fulltext') {
        if (!/^PMC[1-9]\d{0,11}$/.test(input?.id)) return reply(400, { error: '缺少有效的 PMCID。' });
        return reply(200, await fullText(input.id, signal, request));
      }
      const provider = model();
      if (!provider.ask || provider.label !== input?.model)
        return reply(409, { error: '模型未连接或已切换，请刷新模型后重试。' });
      if (running) return reply(429, { error: '有一项请求正在处理中。' });
      let task;
      try { task = requestFor(input); }
      catch (error) { return reply(400, { error: error.message }); }
      running = true;
      try {
        signal.throwIfAborted();
        const answer = await provider.ask(task, signal);
        if (typeof answer !== 'string' || !answer.trim() || answer.length > 80000) throw new Error('Invalid answer');
        return reply(200, { answer: answer.trim() });
      } finally { running = false; }
    } catch {
      return reply(503, { error: action === 'fulltext'
        ? '未取得可读的开放正文。可继续阅读摘要，或粘贴有权使用的原文。'
        : '未收到完整回答。请检查模型、连接或额度，或选择更短的原文重试。' });
    }
  };
}
