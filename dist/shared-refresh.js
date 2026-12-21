import { isValidPaper } from './core.js?v=0.2.126';
import { sharedLibraryPapers } from './backup.js?v=0.2.126';
import { snapshotTime } from './snapshot-coverage.js?v=0.2.126';

// Only a snapshot the reader accepted as its current library can supply the
// next validator. A discarded response cannot advance a global ETag.
const validators = new WeakMap();

// Revalidate only these fixed shared files. Status, private imports and any
// unrecognized URL must never opt in by having a .json suffix alone.
const publicFiles = new Set(['./library.json', './sample.json', './translations.json', './public-reports.json', './earlier-papers.json', './discovery.json']);
export function sharedCacheMode(url) {
  return publicFiles.has(url) ? 'no-cache' : 'no-store';
}
const validTag = tag => typeof tag === 'string' && /^(?:W\/)?"[\x21\x23-\x7e]{0,240}"$/.test(tag);

export async function fetchSharedLibrary(previous, fetchImpl = fetch) {
  const tag = validators.get(previous);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetchImpl('./library.json', {
      // On navigation the browser can revalidate an earlier public response.
      // Live polling still uses only the reader's accepted snapshot and tag.
      cache: previous ? 'no-store' : sharedCacheMode('./library.json'), signal: controller.signal, headers: tag ? { 'If-None-Match': tag } : {},
    });
    const etag = response.headers.get('ETag');
    if (response.status === 304) {
      if (tag && (etag === null || etag === tag)) return previous;
      validators.delete(previous);
      return null;
    }
    if (response.status !== 200) return null;
    const data = await response.json();
    if (data && typeof data === 'object' && validTag(etag)) validators.set(data, etag);
    return data;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export function readableSharedLibrary(data) {
  return Array.isArray(data?.papers) && data.papers.length <= 500 && data.papers.every(isValidPaper);
}

export function planSharedRefresh(previous, incoming, current, samplePinned) {
  if (previous && previous === incoming && validators.has(previous)) {
    return { library: previous, status: 'same', patch: null };
  }
  if (!readableSharedLibrary(incoming)) return { library: previous, status: 'unavailable', patch: null };
  const previousAt = snapshotTime(previous?.fetchedAt)?.getTime() ?? null;
  const incomingAt = snapshotTime(incoming.fetchedAt)?.getTime() ?? null;
  if (incoming.fetchedAt != null && incomingAt === null) return { library: previous, status: 'unavailable', patch: null };
  if (previousAt !== null && incomingAt === null) return { library: previous, status: 'same', patch: null };
  if (previousAt !== null && incomingAt !== null && incomingAt < previousAt) {
    return { library: previous, status: 'stale', patch: null };
  }
  // Backfilled abstracts can change without a new collection timestamp, and
  // republishing unchanged assets can change their ETag. Only compare payloads
  // on a full response with the same collection time.
  const changed = !previous || (incomingAt !== null && incomingAt !== previousAt)
    || Boolean(incoming.automation?.completedAt && incoming.automation.completedAt !== previous.automation?.completedAt)
    || (incomingAt !== null && JSON.stringify(incoming.papers) !== JSON.stringify(previous.papers));
  const patch = changed && !samplePinned ? {
    papers: sharedLibraryPapers(current, incoming.papers),
    origin: current.containsImported === true ? 'sample' : 'live',
    updatedAt: incoming.fetchedAt,
    stats: Array.isArray(incoming.stats) ? incoming.stats : [],
  } : null;
  return { library: incoming, status: changed ? 'updated' : 'same', patch };
}
