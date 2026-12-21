import { execFileSync } from 'node:child_process';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRetracted, isValidPaper, verifiedAbstractPmid } from '../dist/core.js';
import { indexEarlierPapers, parseEarlierPapers } from '../dist/earlier-papers.js';
import { snapshotTime } from '../dist/snapshot-coverage.js';

// Only published bibliography fields may leave a library snapshot. In
// particular, never copy model receipts, usage, metrics or embedded translations.
const fields = ['id', 'title', 'abstract', 'authors', 'journal', 'doi', 'pmid', 'pmcid',
  'source', 'sourceId', 'url', 'publishedAt', 'discoveredAt', 'topics', 'type',
  'status', 'isPreprint', 'isRetraction', 'readingScope', 'license', 'version', 'collection'];

function publishedCopy(paper, lastSeenAt) {
  const copy = { lastSeenAt };
  for (const key of fields) if (Object.hasOwn(paper, key)) copy[key] = paper[key];
  if (verifiedAbstractPmid(paper)) {
    const { provider, pmid, doi, sourceFingerprint } = paper.abstractSource;
    copy.abstractSource = { provider, pmid, doi, sourceFingerprint };
    if (paper.source === 'PMC') {
      const { pmcid, authors, license, publishedAt } = paper.abstractSource;
      Object.assign(copy.abstractSource, { pmcid, authors, license, publishedAt });
    }
  }
  return copy;
}

function checkLibrary(data) {
  if (data?.origin !== 'live' || !snapshotTime(data.fetchedAt) || !Array.isArray(data.papers)
      || !data.papers.length || data.papers.length > 500 || !data.papers.every(isValidPaper)) {
    throw new Error('公开文献快照不完整，保留原往期记录');
  }
}

export function rollLibrary(archive, previous, current) {
  const earlier = parseEarlierPapers(archive);
  if (!earlier) throw new Error('往期记录校验未通过');
  checkLibrary(previous);
  checkLibrary(current);
  if (Date.parse(previous.fetchedAt) > Date.parse(current.fetchedAt)) throw new Error('拒绝用较旧的公开库更新往期记录');
  const byId = new Map(earlier.map(p => [p.id, publishedCopy(p, p.lastSeenAt)]));
  for (const p of previous.papers) {
    const old = byId.get(p.id);
    if (old && Date.parse(old.lastSeenAt) > Date.parse(previous.fetchedAt)) continue;
    const copy = publishedCopy(p, previous.fetchedAt);
    if (isRetracted(old)) copy.isRetraction = true;
    byId.set(p.id, copy);
  }
  const { papers } = indexEarlierPapers(current.papers, [...byId.values()]);
  papers.sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const result = { version: 1, papers };
  if (!parseEarlierPapers(result)) throw new Error('生成的往期记录未通过校验');
  return result;
}

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
const publicSnapshot = ref => JSON.parse(git('show', ref + ':dist/library.json'));

async function build() {
  const file = path.join(root, 'dist/earlier-papers.json');
  const current = JSON.parse(await readFile(path.join(root, 'dist/library.json'), 'utf8'));
  let archive;
  if (process.argv.includes('--backfill')) {
    // Rebuild only from the public mainline. HEAD is represented by 'current'.
    archive = { version: 1, papers: [] };
    const refs = git('log', '--first-parent', '--reverse', '--format=%H', 'HEAD', '--', 'dist/library.json').trim().split(/\s+/);
    for (const ref of refs) {
      const snapshot = publicSnapshot(ref);
      if (snapshot?.origin !== 'live' || !snapshot.papers?.length) continue;
      archive = rollLibrary(archive, snapshot, current);
    }
  } else {
    archive = rollLibrary(JSON.parse(await readFile(file, 'utf8')), publicSnapshot('HEAD'), current);
  }
  const rows = archive.papers.map(p => JSON.stringify(p));
  const temporary = path.join(root, 'earlier-papers.json.tmp');
  await writeFile(temporary, '{"version":1,"papers":[\n' + rows.join(',\n') + '\n]}\n');
  await rename(temporary, file);
  console.log('已核对往期公开文献', rows.length);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
