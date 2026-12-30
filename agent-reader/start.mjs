import { createServer } from 'node:http';
import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assistantHandler, prefix } from './service.mjs';

const shell = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>生研观察 · AI 伴读</title><style>body{margin:0;display:flex;height:100dvh}iframe{height:100%;border:0;min-width:0}' +
  '#library{flex:1}#companion{width:clamp(355px,31vw,490px)}#companion[data-closed]{width:48px}' +
  '@media(max-width:800px){#companion:not([data-closed]){position:fixed;right:0;top:0;width:min(100%,410px)}}#companion[data-reading]{width:100%}</style>' +
  '<iframe title="生研观察工作台" id="library" data-bs-library src="/library/index.html"></iframe>' +
  '<iframe title="AI 伴读" id="companion" src="' + prefix + '/pane.html" allow="clipboard-write"></iframe></html>';

const media = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json',
  svg: 'image/svg+xml', bin: 'application/octet-stream', xml: 'application/xml' };

export async function startReader({ mode = 'copy', port = 0, adapter } = {}) {
  let bridge, origin;
  const offline = { label: '复制给编程助手', hint: '复制完整任务到任意助手，或通过 MCP 连接本面板。' };
  const assist = assistantHandler({ model: () => adapter || (bridge
    ? { label: '编程助手 · MCP', hint: '发送后请让助手用 bioscope_next 接收任务，再用 bioscope_reply 回填。', ask: bridge.ask }
    : offline) });
  const server = createServer(async (req, res) => {
    if (!origin || 'http://' + req.headers.host !== origin || (req.headers.origin && req.headers.origin !== origin))
      return res.writeHead(403).end();
    try {
      const path = new URL(req.url, origin).pathname;
      if (path.startsWith(prefix + '/')) return await assist(req, res);
      if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
      const headers = { 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
      if (path === '/') return res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' }).end(shell);
      if (path === '/library/api/status') return res.writeHead(200, { 'Content-Type': media.json }).end('{"available":false}');
      const file = path.match(/^\/library\/((?:(?:hist\/[a-f0-9]{2}|volumes)\/)?[A-Za-z0-9_-][A-Za-z0-9._-]*\.(\w+))$/);
      if (!file || !Object.hasOwn(media, file[2])) return res.writeHead(404).end();
      const target = fileURLToPath(new URL('../dist/' + file[1], import.meta.url));
      const info = await stat(target);
      res.writeHead(200, { ...headers, 'Content-Length': info.size, 'Content-Type': media[file[2]] });
      if (req.method === 'HEAD') return res.end();
      createReadStream(target).on('error', () => res.destroy()).pipe(res);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  origin = 'http://127.0.0.1:' + server.address().port;
  if (mode === 'mcp') {
    const { createAgentBridge } = await import('./mcp.mjs');
    bridge = createAgentBridge({ url: origin + '/' });
    process.stdin.once('end', () => { bridge.close(); server.close(); server.closeAllConnections(); });
  }
  return { url: origin + '/', close: () => { bridge?.close(); server.close(); server.closeAllConnections(); } };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const mcp = process.argv.includes('--mcp');
  const port = Number(process.env.BIOSCOPE_READER_PORT || (mcp ? 0 : 42761));
  const reader = await startReader({ mode: mcp ? 'mcp' : 'copy', port });
  if (!mcp) console.log('生研观察 · AI 伴读  ' + reader.url + '\n按 Ctrl+C 退出。');
}
