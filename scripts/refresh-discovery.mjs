import { readFile, writeFile, rename } from 'node:fs/promises';
import { collectDiscoveries } from '../backend/discovery.mjs';
import { discoveryView } from '../dist/discovery.js';

const file = name => new URL('../dist/' + name + '.json', import.meta.url);
const read = async name => JSON.parse(await readFile(file(name), 'utf8'));
const [library, earlier] = await Promise.all([read('library'), read('earlier-papers')]);
const extra = library.crossrefSupplement?.directions.flatMap(row => row.records || []) || [];
const known = [...library.papers, ...earlier.papers, ...extra];
let previous;
try { previous = await read('discovery'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (previous && !discoveryView(previous)) throw new Error('Invalid previous source snapshot');
const snapshot = await collectDiscoveries({ known, previous, fetchImpl: async (url, options) => {
  const host = new URL(url).hostname;
  try {
    const response = await fetch(url, options);
    if (!response.ok) console.warn('Source request failed', host, response.status);
    return response;
  } catch (error) {
    console.warn('Source connection failed', host, error.name);
    throw error;
  }
} });
for (const s of snapshot.sources) console.log(s.provider, s.success + '/' + s.planned, 'received', s.received,
  'eligible', s.eligible, 'excluded', s.duplicate, 'fresh', s.eligible - s.duplicate, 'retained', s.retained || 0);
if (!snapshot.sources.some(s => s.success)) throw new Error('No source responded. Keeping the previous discovery file.');
const temp = file('discovery.stage');
await writeFile(temp, JSON.stringify(snapshot) + '\n');
await rename(temp, file('discovery'));
