import { isRetracted, cleanDoi } from './core.js?v=0.2.135';
import { discoveryKeys } from './discovery.js?v=0.2.135';
const allowed = ['doi.org','europepmc.org','pubmed.ncbi.nlm.nih.gov','arxiv.org','www.biorxiv.org'];
export function canCompare(paper) {
  if (!paper || typeof paper !== 'object' || ['id','title','abstract'].some(k => typeof paper[k] !== 'string' || !paper[k].trim()) || isRetracted(paper)) return false;
  if (typeof paper.url !== 'string') return false;
  try {
    const u = new URL(paper.url);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && allowed.includes(u.hostname)
      && u.pathname.length > 1 && !/[\\\u0000-\u001f]/.test(paper.url);
  } catch { return false; }
}
export function toggleComparison(picks, paper) {
  const list = Array.isArray(picks) ? picks : [];
  if (!canCompare(paper)) return { picks: list, status: 'invalid' };
  if (list.some(p => p.id === paper.id)) return { picks: list.filter(p => p.id !== paper.id), status: 'removed' };
  const keys = new Set(discoveryKeys(paper));
  if (list.some(p => discoveryKeys(p).some(k => keys.has(k)))) return { picks: list, status: 'duplicate' };
  if (list.length >= 3) return { picks: list, status: 'full' };
  return { picks: [...list, paper], status: 'added' };
}
function same(a, b) {
  return a.id === b.id && a.title === b.title && a.abstract === b.abstract && a.url === b.url
    && cleanDoi(a.doi) === cleanDoi(b.doi) && a.pmid === b.pmid && a.version === b.version;
}
export function refreshComparison(picks, current) {
  const rows = Array.isArray(current) ? current : [];
  return (Array.isArray(picks) ? picks : []).map(old => rows.find(now => now && same(old, now) && canCompare(now))).filter(Boolean);
}
