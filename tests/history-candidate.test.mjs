import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveTitle, historyCandidate, publicationExclusions } from '../scripts/history-candidate.mjs';

const sample = ['41027206', 'MED', '41027206', 'PMC1234567', '10.1016/J.FOODCHEM.2025.146530',
  'Combining untargeted metabolomics and chemometrics to reveal the metabolic profiles of jujube-hawthorn fermented beverages at different fermentation stages.',
  'Xing Z, Belwal T, Huang H, Li X, Han L, Yin Y, Shan C, Fu X, Du Y.',
  'Food Chem', '1873-7072', 'journal article', '2025-09-24', '2025', '', 'N'];
const check = (changes = {}, exclude = () => '') =>
  historyCandidate(Object.assign([...sample], changes), '2025-09-30', exclude, '2025-07-01');

test('historical rows retain verified identifiers, complete date, journal and byline', () => {
  assert.deepEqual(check(), { pmid: 41027206, pmc: 1234567, doi: sample[4].toLowerCase(),
    title: sample[5], key: archiveTitle(sample[5]), authors: sample[6], journal: 'Food Chem',
    date: 20250924, issn: '1873-7072' });
  assert.equal(check({ 2: '', 3: '', 4: 'broken' }).pmid, 41027206);
  assert.equal(check({ 6: 'someone@example.org' }).authors, '');
  assert.equal(check({ 8: '1873-7073' }).issn, '');
  assert.equal(archiveTitle('Bio-films (α)'), archiveTitle('Biofilms α'));
});

test('discard invalid dates, cross-partition metadata, conflicting IDs and notices', () => {
  for (const date of ['2025-06-30', '2025-10-01', '2025-09-31', '2025', '']) assert.equal(check({ 10: date }), 'date');
  for (const change of [{ 1: 'PMC' }, { 0: '0123' }, { 2: '13457' }, { 3: 'PMC9007199254740993' }]) {
    assert.equal(check(change), 'identifier');
  }
  for (const flag of [true, 'Y', 'true']) assert.equal(check({ 12: flag }), 'withdrawn');
  assert.equal(check({ 9: 'journal article; comment' }), 'publicationType');
  assert.equal(check({ 5: 'Correction to ' + sample[5] }), 'metadata');
  assert.equal(check({ 5: 'Study of https://example.org on cheese production' }), 'quality');
});

test('source status excludes matches on a PMID or normalized DOI independently', () => {
  const exclude = publicationExclusions({
    reinstated: { pmid: [], doi: [] }, withdrawn: { pmid: [sample[0]], doi: [] },
    concern: { pmid: [], doi: [sample[4].toLowerCase()] }, notice: { pmid: [], doi: [] },
  });
  assert.equal(check({ 4: '' }, exclude), 'withdrawn');
  assert.equal(check({ 0: '12345', 2: '12345' }, exclude), 'concern');
});
