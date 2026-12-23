import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

// https://www.nlm.nih.gov/bsd/serfile_addedinfo.html
// Public J_Entrez.txt includes former titles. Print and online ISSNs
// represent the same record when their NLM catalog ID is identical.
const [file, output, through] = process.argv.slice(2);
assert(file && output && /^20\d\d-\d\d-\d\d$/.test(through));
const source = readFileSync(file, 'utf8');
function validIssn(s) {
  return /^\d{4}-\d{3}[\dX]$/.test(s) && [...s.replace('-', '')].reduce(
    (total, c, i) => total + (8 - i) * (c === 'X' ? 10 : Number(c)), 0) % 11 === 0;
}
const clean = (s, n) => s && s.length <= n && !/[\p{Cc}\p{Cf}<>@]|https?:\/\/|\uFFFD/iu.test(s);
const rows = new Map();
for (const block of source.replaceAll('\r', '').split(/^-{30,}\n/mu)) {
  const record = Object.create(null);
  for (const line of block.split('\n')) {
    const sep = line.indexOf(':');
    if (sep > 0) record[line.slice(0, sep)] = line.slice(sep + 1).trim();
  }
  const { JournalTitle: name, MedAbbr: short, NlmId: code } = record;
  if (!/^[a-z0-9]{3,24}$/i.test(code || '') || !clean(name, 600) || !clean(short, 155)) continue;
  const issns = [...new Set([record['ISSN (Print)'], record['ISSN (Online)']].filter(validIssn))];
  if (!issns.length) continue;
  if (rows.has(code)) assert.deepEqual(rows.get(code), [code, name, short, issns]);
  rows.set(code, [code, name, short, issns]);
}
const list = [...rows.values()].sort((a, b) => a[1].localeCompare(b[1], 'en'));
const bytes = Buffer.from(JSON.stringify([1,list]));
const payload = gzipSync(bytes, { level: 9 });
const hash = createHash('sha256').update(payload).digest('hex');
assert(payload.length < 8000000 && bytes.length < 16000000 && list.length >= 30000);
const descriptor = { hash, bytes: payload.length, count: list.length, through };
console.log('NLM', descriptor, 'plain bytes', bytes.length);
const target = join(output, 'volumes', hash + '.bin');
if (!existsSync(target)) writeFileSync(target, payload, { flag: 'wx' });
writeFileSync(join(output, 'catalog-nlm-info.js'), 'export default ' + JSON.stringify(descriptor) + ';\n', { flag: 'wx' });
