import { cleanDoi } from './core.js?v=0.2.109';
import { snapshotTime } from './snapshot-coverage.js?v=0.2.109';

const key = 'bioscope.v1.libraryCheckpoint';
const validId = id => typeof id === 'string' && id.trim() && id.length <= 1024 && !/[\p{Cc}\p{Cf}]/u.test(id);
const validPmid = pmid => typeof pmid === 'string' && /^[1-9]\d{0,19}$/.test(pmid);

// Save only public identifiers and whether the source supplied an abstract.
// Local searches, imports, preferences, read marks and article text stay out.
function entry(paper) {
  return { id: paper.id, doi: cleanDoi(paper.doi), pmid: validPmid(paper.pmid) ? paper.pmid : null,
    hasAbstract: typeof paper.abstract === 'string' && Boolean(paper.abstract.trim()) };
}

function valid(value) {
  if (value?.version !== 1 || Object.keys(value).length !== 4 || !snapshotTime(value.fetchedAt)
    || !snapshotTime(value.savedAt) || !Array.isArray(value.entries) || !value.entries.length || value.entries.length > 500) return false;
  const ids = new Set();
  for (const item of value.entries) {
    if (!validId(item?.id) || ids.has(item.id) || Object.keys(item).length !== 4
      || (item.doi !== null && (!validId(item.doi) || cleanDoi(item.doi) !== item.doi))
      || (item.pmid !== null && !validPmid(item.pmid)) || typeof item.hasAbstract !== 'boolean') return false;
    ids.add(item.id);
  }
  return true;
}

export function makeCheckpoint(library, now = new Date()) {
  if (!Array.isArray(library?.papers) || library.papers.length > 500 || !library.papers.every(p => validId(p?.id))
    || !(now instanceof Date) || !Number.isFinite(now.getTime())) return null;
  const result = { version: 1, fetchedAt: library.fetchedAt, savedAt: now.toISOString(), entries: library.papers.map(entry) };
  return valid(result) ? result : null;
}

function identityIndex(items) {
  const index = new Map();
  const aliases = item => ['id:' + item.id, item.doi && 'doi:' + item.doi, item.pmid && 'pmid:' + item.pmid].filter(Boolean);
  for (const item of items) for (const alias of aliases(item)) {
    if (!index.has(alias)) index.set(alias, []);
    index.get(alias).push(item);
  }
  return item => [...new Set(aliases(item).flatMap(alias => index.get(alias) || []))].filter(other =>
    (!item.doi || !other.doi || item.doi === other.doi) && (!item.pmid || !other.pmid || item.pmid === other.pmid));
}

export function compareCheckpoint(checkpoint, library, visiblePapers = library?.papers) {
  const current = makeCheckpoint(library);
  if (!current || !valid(checkpoint) || Date.parse(current.fetchedAt) < Date.parse(checkpoint.fetchedAt)) return null;
  const previous = identityIndex(checkpoint.entries);
  const shared = identityIndex(current.entries);
  const added = new Set(), restored = new Set();
  // The reader can keep an older ID when merging a local cache. Compare the
  // original public records, then return their visible IDs for filtering.
  for (const paper of visiblePapers) {
    const visible = entry(paper);
    const records = shared(visible);
    if (records.length !== 1) continue;
    const [record] = records;
    const matches = previous(record);
    if (!matches.length) added.add(paper.id);
    else if (record.hasAbstract && visible.hasAbstract && matches.every(item => !item.hasAbstract)) restored.add(paper.id);
  }
  return { added, restored };
}

export function readCheckpoint(storage) {
  let raw;
  try { raw = storage.getItem(key); }
  catch { return { status: 'failed', raw: null, value: null }; }
  if (raw === null) return { status: 'ok', raw, value: null };
  try {
    const value = JSON.parse(raw);
    if (valid(value)) return { status: 'ok', raw, value };
  } catch { /* Preserve an unreadable local record until explicitly cleared. */ }
  return { status: 'invalid', raw, value: null };
}

export function saveCheckpoint(storage, value, expectedRaw) {
  try {
    if (storage.getItem(key) !== expectedRaw) return { status: 'changed' };
    if (value !== null && !valid(value)) return { status: 'failed' };
    const raw = value === null ? null : JSON.stringify(value);
    if (raw === null) storage.removeItem(key);
    else storage.setItem(key, raw);
    return { status: 'saved', raw };
  } catch { return { status: 'failed' }; }
}
