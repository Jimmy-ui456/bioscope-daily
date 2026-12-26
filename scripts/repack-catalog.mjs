// Reorder the two position-bound legacy packs together. Old desktop clients
// can still decode the same tuple schema. Results sort by date after loading.
// node scripts/repack-catalog.mjs EMPTY-DIRECTORY [GZIP-DIRECTORY]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { bylineKey, decodeCatalog, decodeBylines } from '../dist/library-catalog.js';
import pack from '../dist/catalog-pack.js';
import authors from '../dist/catalog-authors.js';
import { encodeChecked } from './link-catalog-identifiers.mjs';

const [out, gzipDir] = process.argv.slice(2);
assert(out);
const rows = await decodeCatalog(pack);
const names = await decodeBylines(authors, rows);
const order = rows.map((_, i) => i).sort((a, b) =>
  rows[a][5] < rows[b][5] ? -1 : rows[a][5] > rows[b][5] ? 1 : 0);
const content = {
  pack: order.map(i => rows[i]),
  authors: order.map(i => [bylineKey(rows[i]), names[i]]),
};
const payloads = {};
mkdirSync(out);
for (const [name, data] of Object.entries(content)) {
  const raw = Buffer.from(JSON.stringify(data));
  const gzip = gzipDir ? readFileSync(join(gzipDir, name + '.gz')) : undefined;
  const encoded = payloads[name] = encodeChecked(raw, gzip);
  const lines = encoded.match(/.{1,8192}/g).map(line => "  '" + line + "',");
  writeFileSync(join(out, name + '.json'), raw, { flag: 'wx' });
  writeFileSync(join(out, 'catalog-' + name + '.js'),
    '// Public metadata. See scripts/repack-catalog.mjs.\nexport default [\n' +
    lines.join('\n') + "\n].join('');\n", { flag: 'wx' });
}
const checked = await decodeCatalog(payloads.pack);
const bylines = await decodeBylines(payloads.authors, checked);
assert.equal(new Set(order).size, rows.length);
for (const [pos, old] of order.entries()) {
  assert.deepEqual(checked[pos], rows[old]);
  assert.equal(bylines[pos], names[old]);
}
console.log({ rows: rows.length, saved: pack.length + authors.length - payloads.pack.length - payloads.authors.length });
