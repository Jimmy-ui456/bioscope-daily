// Record positions follow publication date (newest first). Fingerprints
// select candidates only. Always re-check the materialized citation.
export const PAGE = 1024;
export const WORD_BITS = 11;
export const ID_BITS = 10;
export const evidenceText = text => text.normalize('NFKC').replace(/[‐‑‒–—−]/gu, '-');
export function fingerprint(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}
export function words(text) {
  return text.normalize('NFKC').toLowerCase().match(/\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{M}\p{N}])+/gu) || [];
}
export function identifierKey(kind, value) {
  return fingerprint(kind + ':' + value) & 0x7ffffff;
}

const invalid = () => Error('历史索引与题录不一致，请重新加载。');

// A frequent word can occur in millions of titles. A bit per paper keeps
// its decoded set below 2 MiB, even for the largest supported edition.
export class DenseIds {
  constructor(count) {
    this.bits = new Uint32Array(Math.ceil(count / 32));
    this.length = 0;
  }
  add(id) { this.bits[id >>> 5] |= 1 << (id & 31); this.length++; }
  has(id) { return Boolean(this.bits[id >>> 5] & (1 << (id & 31))); }
  *positions(start = 0) {
    for (let i = start >>> 5; i < this.bits.length; i++) {
      let word = this.bits[i];
      while (word) {
        const position = i * 32 + 31 - Math.clz32(word & -word);
        if (position >= start) yield position;
        word &= word - 1;
      }
    }
  }
}

// Each word has a list of monotonically increasing row numbers. Identifier
// buckets contain single rows and can have repeated keys after hashing.
export function lookup(bytes, key, count, identifier = false) {
  let offset = 0, current = 0;
  function read() {
    let n = 0;
    for (let shift = 0; shift <= 28 && offset < bytes.length; shift += 7) {
      const c = bytes[offset++];
      n += (c & 127) * 2 ** shift;
      if (c < 128) return n;
    }
    throw invalid();
  }
  const found = [];
  while (offset < bytes.length) {
    current += read();
    if (current > key) break;
    if (identifier) {
      if (offset + 3 > bytes.length) throw invalid();
      const id = bytes[offset] | bytes[offset + 1] << 8 | bytes[offset + 2] << 16;
      if (id >= count) throw invalid();
      if (current === key) found.push(id);
      offset += 3;
    } else {
      const size = read();
      if (!size || size > count || offset + size > bytes.length) throw invalid();
      if (current !== key) {
        for (let i = 0; i < size; i++) read();
        continue;
      }
      const dense = size > Math.ceil(count / 32);
      const ids = dense ? new DenseIds(count) : new Uint32Array(size);
      let id = 0;
      for (let i = 0; i < size; i++) {
        const delta = read();
        id += delta;
        if (id >= count || (i && !delta)) throw invalid();
        if (dense) ids.add(id);
        else ids[i] = id;
      }
      return ids;
    }
  }
  return Uint32Array.from(found);
}

export function citationAt(columns, position, venues) {
  const n = position % PAGE;
  const [ids, pmcs, dois, titles, dates, journals, extra] = columns;
  const date = String(dates[n]);
  const [journal, issn] = venues[journals[n]] || [];
  const [provider, source, sourceId, evidence = []] = extra?.[n] || ['europepmc', 'MED', String(ids[n])];
  if (typeof journal !== 'string' || !titles[n] || (!ids[n] && !extra?.[n]) || !/^\d{8}$/.test(date)) throw invalid();
  return { pmid: ids[n] ? String(ids[n]) : null, pmcid: pmcs[n] ? 'PMC' + pmcs[n] : null, doi: dois[n] || null,
    title: titles[n], journal, issn, year: date.slice(0, 4),
    publishedAt: date.endsWith('0000') ? date.slice(0, 4) : date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6),
    source, sourceId, provider, authors: '', abstract: '', evidence };
}
