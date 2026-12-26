// Offline admission of public bibliographic metadata. No abstract, full text,
// search history or reader data is used to construct the historical index.
import { plainText, publicationNotice, validPublicationDate, cleanDoi } from '../dist/core.js';
import { unpackRow, catalogCitation, titleKey } from '../dist/library-catalog.js';
import { journalIssn } from '../dist/journal-key.js';
import { convertCatalogRow } from './catalog-row.mjs';

export const archiveTitle = text => titleKey(text).replaceAll(' ', '');
export const historicalFields = 'id source pmid pmcid doi title authorString journalTitle journalIssn pubType firstPublicationDate pubYear isRetracted isOpenAccess'.split(' ');
const unsafe = /<\/?[A-Za-z][^>]*>|https?:\/\/|[\p{Cc}\p{Cf}]|[^\s@]+@[^\s@]+\./iu;
const notice = /^(\[?(?:retraction|retracted|withdrawn|correction|errat(?:um|a)|corrigendum|editorial|evidence of concern|expression of concern)\b|author correction|publisher correction|correction to|notice of retraction)/iu;

export function cleanByline(value) {
  const text = plainText(String(value || '')).normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim();
  return text.length <= 6000 && !/[<>@]|https?:|www\.|orcid\.org/iu.test(text) ? text : '';
}
export function serial(value) {
  return [...new Set(String(value || '').split(/[;,\s]+/g).map(journalIssn).filter(Boolean))].sort().join(',');
}
export function publicationExclusions(status) {
  const filters = ['reinstated', 'withdrawn', 'concern', 'notice'].map(name => [
    name === 'reinstated' ? 'review' : name, new Set(status[name].pmid), new Set(status[name].doi),
  ]);
  return (pmid, doi) => {
    for (const [reason, p, d] of filters) if (p.has(pmid) || (doi && d.has(doi))) return reason;
    return '';
  };
}

export function historyCandidate(record, through, exclude, from = '1900-01-01') {
  if (!Array.isArray(record) || record.length !== historicalFields.length) throw Error('Unexpected MED column count');
  const [id, source, pmid, pmcid, doi, title, authors, journalTitle, issns, pubType, firstPublicationDate, , retracted] = record;
  if (source !== 'MED' || typeof id !== 'string' || !/^[1-9]\d{0,11}$/.test(id) || (pmid && pmid !== id)) return 'identifier';
  if (retracted && !/^(?:N|false|0)$/i.test(String(retracted))) return 'withdrawn';
  if (!validPublicationDate(firstPublicationDate) || firstPublicationDate < from || firstPublicationDate > through) return 'date';
  const reason = exclude(id, cleanDoi(doi));
  if (reason) return reason;
  if (/(?:retraction|retracted|withdrawn|correction|erratum|corrigendum|editorial|letter|comment|news|biography|interview|expression of concern|obituary)/i.test(pubType)) return 'publicationType';
  const raw = { source, id, pmid, pmcid, doi, title, journalTitle, pubType, firstPublicationDate };
  const range = { from, through };
  let row = convertCatalogRow(raw, 'europepmc', range);
  // A malformed identifier must not hide a valid, independently linked MED
  // record. Never fabricate the missing DOI from a title or another source.
  if (!row && doi) row = convertCatalogRow({ ...raw, doi: '' }, 'europepmc', range);
  if (!row || !row[5] || !validPublicationDate(row[4])) return 'metadata';
  const paper = unpackRow(row);
  if (unsafe.test(paper.title + ' ' + paper.journal) || notice.test(paper.title) || publicationNotice(paper)?.withdrawn) return 'quality';
  const key = archiveTitle(paper.title);
  if (key.length < 10) return 'shortTitle';
  const item = catalogCitation(paper);
  if (!item || item.title !== paper.title || (paper.doi && item.doi !== paper.doi) || item.sourceId !== id) return 'identity';
  const pmc = Number(row[3].slice(3));
  if (pmc && !Number.isSafeInteger(pmc)) return 'identifier';
  return { pmid: Number(id), pmc: pmc || null, doi: row[1] || null, key,
    date: Number(row[4].replaceAll('-', '')), title: paper.title, journal: paper.journal,
    authors: cleanByline(authors), issn: serial(issns) };
}
