import entries from './publication-register.js?v=0.2.139';

// PubMed describes a relationship from the perspective of the record being
// viewed. "ErratumFor" is a notice, "ErratumIn" is the article it corrects.
const roles = {
  RetractionIn: ['原文已撤稿', '查看撤稿公告'],
  RetractionOf: ['撤稿公告', '查看被撤稿的原文'],
  ExpressionOfConcernIn: ['期刊已发布关注声明', '查看关注声明'],
  ErratumFor: ['更正公告', '查看更正涉及的原文'],
  ErratumIn: ['有更正', '查看更正公告'],
  UpdateIn: ['有后续更新', '查看后续更新'],
};
const withheld = new Set(['RetractionIn', 'RetractionOf', 'ExpressionOfConcernIn', 'ErratumFor']);
const pmids = new Map(), dois = new Map(), pmcs = new Map();

for (const [pmid, doi, pmcid, links] of entries) {
  const main = links[0][0];
  const items = [];
  for (const [type, target] of links) {
    // An older PubMed record may use both tags for the same notice.
    if (main === 'RetractionOf' && type === 'ErratumFor' && target === links[0][1]) continue;
    const [label, action] = roles[type];
    items.push(Object.freeze({ type, label, action: target ? action : '查看 PubMed 登记',
      url: 'https://pubmed.ncbi.nlm.nih.gov/' + (target || pmid) + '/' }));
  }
  const notice = Object.freeze({ pmid, doi, pmcid, withdrawn: main === 'RetractionIn',
    hold: withheld.has(main), items: Object.freeze(items) });
  pmids.set(pmid, notice);
  dois.set(doi, notice);
  if (pmcid) pmcs.set(pmcid, notice);
}

// Require agreement of all identifiers present on both sides. Never match
// a similar title, another version of the same work or a DOI prefix.
export function findPublicationNotice(doi, pmid, pmcid) {
  const entry = (pmid && pmids.get(pmid)) || (doi && dois.get(doi)) || (pmcid && pmcs.get(pmcid));
  if (!entry || (pmid && entry.pmid !== pmid) || (doi && entry.doi !== doi) ||
      (pmcid && entry.pmcid && entry.pmcid !== pmcid)) return null;
  return entry;
}

// Europe PMC may acquire new links after the static check. Only use the
// relation type and a validated PubMed identifier, never a supplied URL.
const relations = new Map(Object.keys(roles).map(key => [key.toLowerCase(), key]));
export function onlinePublicationNotice(row) {
  const notes = row.commentCorrectionList?.commentCorrection;
  if (notes == null) return null;
  if (!Array.isArray(notes)) return { invalid: true };
  const items = [], seen = new Set();
  for (const note of notes) {
    if (typeof note?.type !== 'string') return { invalid: true };
    const type = relations.get(note.type.toLowerCase().replace(/\s+/gu, ''));
    if (!type) continue;
    const id = note.source === 'MED' && typeof note.id === 'string' && /^[1-9]\d{0,11}$/u.test(note.id) ? note.id : null;
    const key = type + ':' + id;
    if (seen.has(key)) continue;
    seen.add(key);
    const [label, action] = roles[type];
    items.push({ type, label, action: id ? action : '查看来源登记',
      url: id ? 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/' :
        'https://europepmc.org/article/' + encodeURIComponent(row.source) + '/' + encodeURIComponent(row.id) });
  }
  return items.length ? { items, hold: items.some(item => withheld.has(item.type)) } : null;
}

export function noticeMarkup(notice, esc) {
  if (!notice) return '';
  return '<div class="publication-notice' + (notice.hold ? ' caution' : '') + '">' +
    notice.items.map(({ label, action, url }) =>
      `<span><strong>${esc(label)}</strong> <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(action)} ↗</a></span>`
    ).join('') + '</div>';
}

export function noticeNotes(notice) {
  return notice ? notice.items.map(item => item.label + ' · ' + item.url) : [];
}
