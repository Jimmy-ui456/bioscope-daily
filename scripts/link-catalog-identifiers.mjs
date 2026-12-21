// Optional, offline second pass on an existing catalog edition. Input is a
// JSON array of Europe PMC MED metadata, already reviewed for publication
// notices. Write to a fresh staging folder, never directly over the originals.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { canonicalPmcid, cleanDoi, plainText } from '../dist/core.js';
import { catalogCrossref, catalogHistoryView } from '../dist/catalog-supplement.js';
import {
  bylineKey, decodeBylines, decodeCatalog, decodeCatalogExtension, titleKey, unpackRow, workKeys,
} from '../dist/library-catalog.js';

function uniqueBy(items, keyOf) {
  const byKey = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (key) byKey.set(key, byKey.has(key) ? null : item);
  }
  return byKey;
}

const compact = title => titleKey(plainText(title)).replaceAll(' ', '');
export function linkIdentifiers(rows, matches, reserved = []) {
  const byDoi = uniqueBy(matches, item => cleanDoi(item.doi));
  const byId = uniqueBy(matches, item => item.pmid);
  const byPmc = uniqueBy(matches, item => canonicalPmcid(item.pmcid));
  const used = new Set(reserved.flatMap(workKeys));
  for (const row of rows) for (const key of workKeys(unpackRow(row))) used.add(key);
  return rows.map(row => {
    const paper = unpackRow(row);
    if (paper.pmid || !paper.doi || !['crossref', 'openalex', 'plos', 'doaj'].includes(paper.provider)) return row;
    const match = byDoi.get(paper.doi);
    if (!match || match.source !== 'MED' || match.id !== match.pmid || typeof match.pmid !== 'string' ||
        !/^[1-9]\d{4,11}$/u.test(match.pmid) || byId.get(match.pmid) !== match || used.has('p:' + match.pmid)) return row;
    const pmc = canonicalPmcid(match.pmcid);
    const title = typeof match.title === 'string' && compact(match.title);
    if ((match.pmcid && !pmc) || (paper.pmcid && paper.pmcid !== pmc) ||
        (pmc && (byPmc.get(pmc) !== match || used.has('c:' + pmc)))) return row;
    if (!/^\d{4}$/u.test(match.pubYear) || Math.abs(Number(match.pubYear) - Number(paper.year)) > 1 ||
        !title || title !== compact(paper.title) ||
        /withdrawn|retracted|retraction|expression of concern|corrected|erratum|corrigendum|correction/iu.test(match.pubType)) return row;
    const updated = row.slice();
    updated[2] = match.pmid;
    updated[3] = pmc || '';
    used.add('p:' + updated[2]);
    if (pmc) used.add('c:' + pmc);
    return updated;
  });
}

// Either use standard Node gzip or independently recompressed gzip streams.
// The latter are accepted only when decoded contents are byte-identical.
export function encodeChecked(data, compressed = gzipSync(data, { level: 9 })) {
  const restored = gunzipSync(compressed, { maxOutputLength: data.length });
  if (!restored.equals(data)) throw Error('Compressed catalog does not match checked metadata');
  return compressed.toString('base64');
}

async function stage(input, output, compressedDir) {
  if (!input || !output) throw Error('Expected MED records, a new staging directory and optionally a gzip directory');
  const read = name => JSON.parse(readFileSync(name, 'utf8'));
  const load = async name => (await import('../dist/catalog-' + name + '.js')).default;
  const base = await decodeCatalog(await load('pack'));
  const authors = await decodeBylines(await load('authors'), base);
  const extension = await load('extension');
  const more = await decodeCatalogExtension(extension);
  const reserved = more.map(row => unpackRow(row));
  for (const name of ['library', 'earlier-papers', 'discovery']) {
    const data = read('dist/' + name + '.json');
    reserved.push(...(data.papers || data.items));
    if (name === 'library') reserved.push(...catalogCrossref(data.crossrefSupplement));
    if (name === 'discovery') reserved.push(...catalogHistoryView(data));
  }
  const rows = linkIdentifiers(base, read(input), reserved);
  const data = {
    pack: Buffer.from(JSON.stringify(rows)),
    authors: Buffer.from(JSON.stringify(rows.map((row, i) => [bylineKey(row), authors[i]]))),
    extension: gunzipSync(Buffer.from(extension, 'base64')),
  };
  const packed = {};
  for (const [name, bytes] of Object.entries(data)) {
    const gzip = compressedDir ? readFileSync(join(compressedDir, name + '.gz')) : undefined;
    packed[name] = encodeChecked(bytes, gzip);
  }
  const check = await decodeCatalog(packed.pack);
  await decodeBylines(packed.authors, check);
  await decodeCatalogExtension(packed.extension);
  mkdirSync(output);
  for (const [name, payload] of Object.entries(packed)) {
    const lines = payload.match(/.{1,8192}/g).map(line => "  '" + line + "',");
    writeFileSync(join(output, 'catalog-' + name + '.js'),
      '// Public metadata. Prepared by scripts/link-catalog-identifiers.mjs.\nexport default [\n' +
      lines.join('\n') + "\n].join('');\n", { flag: 'wx' });
  }
  console.log({ matched: rows.filter((row, i) => row !== base[i]).length, total: rows.length });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await stage(...process.argv.slice(2));
