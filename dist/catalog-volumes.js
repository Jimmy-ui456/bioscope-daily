// Volumes contain public metadata, not JavaScript. The signed reader
// supplies their hashes and lengths, never an arbitrary download URL.
import { pubmedForDoi, indexedNames } from './catalog-names.js?v=0.2.207';
import { validPublicationDate } from './core.js?v=0.2.207';
import { findPublicationNotice } from './publication-notices.js?v=0.2.207';

const formatError = () => Error('扩展题录校验未通过。');
const integer = (n, max) => Number.isSafeInteger(n) && n > 0 && n <= max;
const digestOk = entry => integer(entry?.bytes, 8000000) && /^[a-f0-9]{64}$/.test(entry.hash);
const dateOk = text => typeof text === 'string' && (/^(19|20)\d{2}$/.test(text) || validPublicationDate(text));
const safeString = (text, length) => typeof text === 'string' && text.length <= length && !/[\p{Cc}\p{Cf}]/u.test(text);
const directory = new URL('./volumes/', import.meta.url);
const publicDirectory = 'https://jimmy-ui456.github.io/bioscope-daily/volumes/';
const normal = s => /[^\x20-\x7e]| {2}/.test(s)
  ? s.normalize('NFKC').replace(/[‐‑‒–—]/gu, '-').replace(/\s+/gu, ' ').trim().toLowerCase() : s.trim().toLowerCase();

async function limited(body, limit) {
  if (!body) throw formatError();
  const reader = body.getReader(), parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw formatError();
      parts.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let start = 0;
  for (const part of parts) { bytes.set(part, start); start += part.length; }
  return bytes;
}

async function checkedBytes(res, entry) {
  if (!res?.ok || res.status !== 200) throw Error('无法读取扩展题录。');
  const bytes = await limited(res.body, entry.bytes);
  if (bytes.length !== entry.bytes) throw formatError();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== entry.hash) throw formatError();
  return bytes;
}

// Many independent blocks make a single transient gateway error likely.
// Retry it once, without bypassing explicit throttling or integrity checks.
async function fetchBlock(request, url, signal, reload) {
  const get = cache => request(url, { credentials: 'omit', redirect: 'error',
    referrerPolicy: 'no-referrer', cache, signal });
  let response;
  try {
    response = await get(reload ? 'reload' : 'force-cache');
    if (![502, 503, 504].includes(response.status) || response.headers?.has('Retry-After')) return response;
    await response.body?.cancel().catch(() => {});
  } catch (error) {
    if (!(error instanceof TypeError) || globalThis.navigator?.onLine === false) throw error;
  }
  signal.throwIfAborted();
  await new Promise(resolve => {
    const timer = setTimeout(finish, 900);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish, { once: true });
  });
  signal.throwIfAborted();
  return get('reload');
}

export async function readVolume(entry, { signal, request = fetch, remote = false, retry = false, storage, binary = false, history = false } = {}) {
  if (!digestOk(entry)) throw formatError();
  const base = remote ? publicDirectory : directory;
  const folder = history ? new URL('../hist/' + entry.hash.slice(0, 2) + '/', base) : base;
  const url = new URL(entry.hash + '.bin', folder);
  const timeout = new AbortController();
  const stop = () => timeout.abort();
  signal?.throwIfAborted();
  signal?.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, 65000);
  try {
    // Only public, content-addressed bytes go into the browser cache.
    // Even a local hit must verify against this reader's signed manifest.
    let cache, bytes, invalidCopy = false;
    try {
      cache = await (storage === undefined ? globalThis.caches : storage)?.open('bioscope-public-volumes-v1');
      const saved = cache && !retry && await cache.match(url.href);
      if (saved) {
        try { bytes = await checkedBytes(saved, entry); }
        catch { invalidCopy = true; }
      }
    } catch { /* Caching is optional. A corrupted copy is never used. */ }
    timeout.signal.throwIfAborted();
    if (!bytes) {
      const res = await fetchBlock(request, url, timeout.signal, retry || invalidCopy);
      bytes = await checkedBytes(res, entry);
      timeout.signal.throwIfAborted();
      if (cache) {
        try { await cache.put(url.href, new Response(bytes)); } catch { /* Low disk space or private mode. */ }
      }
    }
    const decoded = await limited(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')), 16000000);
    signal?.throwIfAborted();
    return binary ? decoded : JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decoded));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

// Shared columns keep one copy of each venue. Row identity is stable for
// highlights, favorites and pagination, even when bylines arrive later.
class Entry {
  #column;
  #index;
  constructor(column, index) { this.#column = column; this.#index = index; }
  get paper() { return this; }
  get section() { return 'archive'; }
  get volume() { return this.#column.number; }
  get title() { return this.#column.titles[this.#index]; }
  get titleText() { return this.#column.normalized[this.#index]; }
  get texts() {
    const term = this.#column.metadata.get(this.#index)?.[2];
    if (term) return [this.titleText, '', '', '', '', term];
    const indexed = indexedNames(this);
    return indexed ? [this.titleText, '', '', '', '', ...indexed] : [this.titleText, '', '', ''];
  }
  get distinctFrom() { return this.#column.metadata.get(this.#index)?.[3]; }
  get doi() { return this.#column.dois[this.#index] || null; }
  get pmid() { return this.#column.med[this.#index] || pubmedForDoi(this.doi) || null; }
  get pmcid() { return this.#column.pmc[this.#index] || null; }
  get date() { return this.#column.dates[this.#index]; }
  get publishedAt() { return this.date; }
  get year() { return this.date.slice(0, 4); }
  get journal() { return this.#column.venues[this.#column.indices[this.#index]]; }
  get authors() { return this.#column.authors?.[this.#index] || ''; }
  get provider() { return this.source ? 'europepmc' : this.sourceId ? 'doaj' : 'crossref'; }
  get source() { return this.#column.med[this.#index] ? 'MED' : undefined; }
  get sourceId() { return this.#column.med[this.#index] || this.#column.metadata.get(this.#index)?.[1]; }
  get abstract() { return ''; }
}

export function parseVolume(data, count, number, through) {
  if (!Array.isArray(data) || ![8, 9].includes(data.length) || data[0] !== 1 || !integer(count, 20000)) throw formatError();
  const [, titles, dois, med, pmc, dates, venues, indices] = data;
  if (![titles, dois, med, pmc, dates, indices].every(a => Array.isArray(a) && a.length === count)
    || !Array.isArray(venues) || !integer(venues.length, count) || !venues.every(s => s && safeString(s, 125))) throw formatError();
  const metadata = new Map();
  if (!Array.isArray(data[8] || []) || data[8]?.length > count) throw formatError();
  for (const entry of data[8] || []) {
    if (!Array.isArray(entry) || entry.length !== 4) throw formatError();
    const [i, id, term, peer] = entry;
    if (!Number.isInteger(i) || i < 0 || i >= count || metadata.has(i)
      || ![id, term, peer].every(v => typeof v === 'string')
      || (id && (!/^[a-f0-9]{32}$/.test(id) || med[i] || !dois[i]))
      || (term && (!med[i] || !/^(?:dexpanthenol|d-panthenol)$/.test(term)))
      || (peer && (!med[i] || !/^[1-9]\d{0,11}$/.test(peer) || peer === med[i]))) throw formatError();
    metadata.set(i, entry);
  }
  const normalized = new Array(count), rows = [];
  const column = { metadata, number, titles, dois, med, pmc, dates, venues, indices, normalized, authors: null };
  for (let i = 0; i < count; i++) {
    const title = titles[i], doi = dois[i], pmid = med[i], pmcid = pmc[i], date = dates[i];
    if (!safeString(title, 1250) || title.length < 10 || !safeString(doi, 350)
      || (doi && (!/^10\.\d{4,9}\/[^\s<>"\\]+$/.test(doi) || /\/(?:\.{0,2})(?:\/|$)/.test(doi)))
      || (!doi && !pmid) || typeof pmid !== 'string' || (pmid && !/^[1-9]\d{0,11}$/.test(pmid))
      || typeof pmcid !== 'string' || (pmcid && !/^PMC[1-9]\d{0,11}$/.test(pmcid))
      || ((!i || date !== dates[i - 1]) && !dateOk(date)) || date > through || (i && date > dates[i - 1])
      || !Number.isInteger(indices[i]) || indices[i] < 0 || indices[i] >= venues.length) throw formatError();
    normalized[i] = normal(title);
    if (!findPublicationNotice(doi, pmid, pmcid)?.withdrawn) rows.push(new Entry(column, i));
  }
  return { rows, column };
}

// The full legacy catalog can retain over 500 MiB of decoded records.
// Use the optional page limit only to defer automatic loading. The
// explicit load, pause and retry paths remain available.
export function deferCatalogVolumes(saveData, timing = globalThis.performance) {
  try {
    const limit = timing?.memory?.jsHeapSizeLimit;
    if (Number.isFinite(limit) && limit > 0 && limit < 768 * 1024 ** 2) return 'memory';
  } catch { /* Some browsers restrict access to memory information. */ }
  return saveData === true ? 'saver' : '';
}

export function volumeLibrary(manifest) {
  const { format, blocks, count, through } = manifest;
  if (format !== 1 || !dateOk(through) || !Array.isArray(blocks) || !integer(blocks.length, 80)
    || !blocks.every(b => integer(b.count, 20000) && digestOk(b.entries) && digestOk(b.authors)
      && Number.isSafeInteger(b.named) && b.named >= 0 && b.named <= b.count)
    || new Set(blocks.map(b => b.entries.hash)).size !== blocks.length
    || blocks.reduce((n, b) => n + b.count, 0) !== count) throw formatError();

  const loaded = new Map();
  const numbers = blocks.map((_, i) => i);
  const sum = field => blocks.reduce((n, b) => n + b[field].bytes, 0);

  async function load({ authors = false, rows, progress, ...options } = {}) {
    const required = authors && rows ? new Set(rows.map(row => row.volume)) : null;
    const queue = numbers.filter(i => authors
      ? loaded.has(i) && !loaded.get(i).column.authors && (!required || required.has(i))
      : !loaded.has(i));
    const failures = [];
    let next = 0, done = 0;
    async function worker() {
      while (next < queue.length && !options.signal?.aborted) {
        const i = queue[next++], block = blocks[i];
        try {
          if (authors) {
            const data = await readVolume(block.authors, options);
            if (!Array.isArray(data) || data.length !== 3 || data[0] !== 1 || data[1] !== block.entries.hash
              || !Array.isArray(data[2]) || data[2].length !== block.count || !data[2].every(s => safeString(s, 6000))
              || data[2].filter(Boolean).length !== block.named) throw formatError();
            loaded.get(i).column.authors = data[2];
          } else {
            const data = await readVolume(block.entries, options);
            loaded.set(i, parseVolume(data, block.count, i, through));
          }
          progress?.(++done, queue.length);
        } catch (err) {
          failures.push(err);
          if (!done && failures.length >= 3) next = queue.length;
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker));
    options.signal?.throwIfAborted();
    if (failures.length) throw failures[0];
  }
  return {
    count, through, load, bytes: sum('entries'), authorBytes: sum('authors'),
    get complete() { return loaded.size === blocks.length; },
    get missing() { return blocks.length - loaded.size; },
    get named() { return numbers.reduce((n,i) => n + (loaded.has(i) ? blocks[i].named : 0), 0); },
    get ready() { return numbers.filter(i => loaded.has(i)).map(i => loaded.get(i).rows); },
    get needsAuthors() { return numbers.some(i => loaded.has(i) && !loaded.get(i).column.authors); },
    needsByline(row) { return row.volume != null && !loaded.get(row.volume)?.column.authors; },
  };
}

// A short ASCII key only eliminates impossible matches. Always compare
// the complete normalized title before hiding anything, including titles
// made entirely of non-Latin characters.
function prefixKey(title) {
  let key = 0, left = 22;
  for (let i = 0; i < title.length && left; i++) {
    const c = title.charCodeAt(i);
    if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) {
      key = (Math.imul(31, key) + c) | 0;
      left--;
    }
  }
  return key;
}

// Volumes are sorted and de-duplicated together at build time. Check
// overlaps again against today's live data, then merge in linear time.
export function mergeVolumes(records, volumes, keys, titles) {
  if (!volumes?.length) return records;
  const prefixes = new Set(), ids = { d: new Set(), p: new Set(), c: new Set() };
  for (const title of titles) prefixes.add(prefixKey(title));
  for (const key of keys) {
    const set = ids[key[0]];
    if (set) set.add(key.slice(2));
    if (key.startsWith('s:MED:')) ids.p.add(key.slice(6));
  }
  const output = [];
  let at = 0;
  for (const block of volumes) {
    for (const row of block) {
      if (ids.d.has(row.doi) || ids.p.has(row.pmid) || ids.c.has(row.pmcid)) continue;
      if (prefixes.has(prefixKey(row.titleText)) && titles.has(row.titleText.replace(/[^\p{L}\p{N}]+/gu, '')) &&
          !(row.distinctFrom && keys.has('p:' + row.distinctFrom))) continue;
      while (at < records.length && records[at].date >= row.date) output.push(records[at++]);
      output.push(row);
    }
  }
  while (at < records.length) output.push(records[at++]);
  return output;
}
