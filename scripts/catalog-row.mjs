import { cleanDoi, canonicalPmcid, plainText, validPublicationDate } from '../dist/core.js';
import { isPlosIssueImage } from '../dist/plos-search.js';
import { titleKey } from '../dist/library-catalog.js';

const clean = s => plainText(String(s ?? '')).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim();
const digits = s => /^[1-9]\d{0,11}$/.test(s || '') ? s : '';
const dateText = values => (values || []).map(v => String(v).padStart(2, '0')).join('-');
// Some journals assign real DOIs to mastheads, covers and similar notices.
const frontMatter = /^(?:(?:issue )?(?:editorial masthead|publication information|editorial board)|(?:outside |inside )?(?:front |back )?cover(?: image)?(?:$|[,:.])|(?:outside|inside) (?:front|back) cover|(?:front|back) matter|table of contents|thank you|acknowledg(?:e)?ments? (?:of|to) reviewers|call for papers|letter to the editor|reply to (?:a |the )?(?:letter|comment)|book review|author correction|publisher correction|withdrawal notice|reviewer acknowledg(?:e)?ment|author index|subject index|journal information|in memoriam|obituary|abstracts of (?:the )?\d+|in this issue|preface|news and views|highlights of (?:the |this )?issue|meet the editor|bioinformatics\.?$|computational biology\.?$|synthetic biology\.?$|food microbiology\.?$)/iu;
const providers = ['europepmc', 'crossref', 'openalex', 'doaj', 'plos'];
export function convertCatalogRow(o, provider, { from = '2000-01-01', through = '2026-12-21' } = {}) {
  let title, doi, pmid, pmcid, date, journal, source = '', key = '';
  if (provider === 'europepmc') {
    if (/retraction|retracted|withdrawn|correction|erratum|corrigendum|editorial|letter|comment|news|biography|interview|expression of concern|obituary/i.test(o.pubType || '')) return;
    ({ title, doi, pmid, pmcid, source, firstPublicationDate: date, journalTitle: journal } = o);
    if (source === 'MED') pmid ||= o.id;
    if (source === 'PMC') pmcid ||= o.id;
    key = o.id === (pmid || pmcid) ? '' : o.id;
  } else if (provider === 'crossref') {
    if (o.type !== 'journal-article') return;
    title = o.title?.[0]; doi = o.DOI;
    date = dateText(o.published?.['date-parts']?.[0]);
    journal = o['container-title']?.[0];
  } else if (provider === 'openalex') {
    if (o.is_retracted) return;
    ({ title, doi, publication_date: date } = o);
    key = o.id?.split('/').pop(); journal = o.primary_location?.source?.display_name;
    pmid = o.ids?.pmid?.split('/').pop();
    pmcid = o.ids?.pmcid?.split('/').pop();
  } else if (provider === 'doaj') {
    const bib = o.bibjson;
    key = o.id; title = bib?.title; date = String(bib?.year || '');
    journal = bib?.journal?.title;
    doi = bib?.identifier?.find(i => i.type === 'doi')?.id;
  } else if (provider === 'plos') {
    doi = o.id; title = o.title; journal = o.journal; date = o.publication_date?.slice(0, 10);
  }
  title = clean(title);
  if (isPlosIssueImage(doi, title) || frontMatter.test(title) || !titleKey(title)) return;
  if (title.length < 18 || title.length > 1250 || /^(?:retracted|retraction|withdrawn|correction|corrigendum|erratum|editorial|contents|addendum|expression of concern)\b/i.test(title)) return;
  if (!date || !/^(?:19|20)\d{2}(?:-\d\d(?:-\d\d)?)?$/.test(date) || date.slice(0,4) < from.slice(0,4) || date > through ||
      (date.length === 10 && date < from)) return;
  if (!validPublicationDate(date)) date = date.slice(0, 4);
  doi = cleanDoi(doi) || '';
  if (doi.length > 350 || /[\p{C}<>"\\]/u.test(doi) || (doi && doi.split('/').some(p => !p || p === '.' || p === '..'))) return;
  pmid = digits(pmid); pmcid = canonicalPmcid(pmcid) || '';
  if (!doi && !pmid && !pmcid) return;
  return [title, doi, pmid, pmcid, date, clean(journal).slice(0, 125), providers.indexOf(provider), source || '', key || ''];
}
