import { readableSharedLibrary } from './shared-refresh.js?v=0.2.131';
import { snapshotTime } from './snapshot-coverage.js?v=0.2.131';

function usable(data) {
  return Boolean(data?.papers?.length && snapshotTime(data.fetchedAt) && readableSharedLibrary(data)
    && data.papers.every(paper => paper.id.trim() && paper.title.trim())
    && (data.stats === undefined || Array.isArray(data.stats))
    && new Set(data.papers.map(paper => paper.id)).size === data.papers.length);
}

// This compares only raw public snapshots. Never pass a merged reading list,
// local preferences, imported records or a user's search here.
export function choosePublicLibrary(incoming, saved) {
  const prior = usable(saved) ? saved : null;
  if (!usable(incoming)) return { library: prior, fallback: 'unavailable' };
  if (prior) {
    const delta = Date.parse(incoming.fetchedAt) - Date.parse(prior.fetchedAt);
    const previousRun = snapshotTime(prior.automation?.completedAt);
    const nextRun = snapshotTime(incoming.automation?.completedAt);
    if (delta < 0 || (delta === 0 && previousRun && nextRun && nextRun < previousRun)) {
      return { library: prior, fallback: 'stale' };
    }
  }
  return { library: incoming, fallback: null };
}

// Serialize comparison and replacement in one transaction, including across
// tabs. A blocked database or a full disk must not prevent normal online use.
export async function retainPublicLibrary(incoming, factory, timeout = 1600) {
  const direct = () => ({ ...choosePublicLibrary(incoming, null), stored: false });
  if (!factory) return direct();
  return new Promise(resolve => {
    let db, transaction, done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      db?.close();
      resolve(value);
    };
    const skip = () => {
      if (done) return;
      try { transaction?.abort(); } catch {}
      finish(direct());
    };
    const timer = setTimeout(skip, timeout);
    try {
      const request = factory.open('bioscope-daily.public.v1', 1);
      request.onerror = request.onblocked = skip;
      request.onupgradeneeded = () => {
        if (done) return request.transaction.abort();
        request.result.createObjectStore('library');
      };
      request.onsuccess = () => {
        db = request.result;
        if (done) return db.close();
        db.onversionchange = () => db.close();
        try {
          transaction = db.transaction('library', 'readwrite');
          const store = transaction.objectStore('library');
          const read = store.get('latest');
          let choice;
          read.onsuccess = () => {
            let previous = null;
            try { previous = JSON.parse(read.result); } catch {}
            choice = choosePublicLibrary(incoming, previous);
            if (!choice.fallback) {
              const body = JSON.stringify(incoming);
              if (body !== read.result) store.put(body, 'latest');
            }
          };
          transaction.oncomplete = () => finish({ ...choice, stored: Boolean(choice.library) });
          transaction.onabort = skip;
        } catch { skip(); }
      };
    } catch { skip(); }
  });
}
