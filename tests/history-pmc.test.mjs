import test from 'node:test';
import assert from 'node:assert/strict';
import { pmcSelection } from '../scripts/build-history-pmc.mjs';

const original = {
  provider: 'europepmc', source: 'MED', sourceId: '1111', pmid: '1111', pmcid: null,
  doi: '10.1234/abc', title: 'Article', year: '2020', publishedAt: '2020-01-31',
  journal: 'Research, "A"', issn: '2041-6520,2041-6539',
};
const line = '0\t1111\t2222\t10.1234/abc';
const source = '"Research, ""A""",,2041-6539,2020,1,2,3,10.1234/ABC,PMC2222,1111,,live';
const archive = papers => ({ size: papers.length, paper: i => papers[i] });
const start = (item = original, ...other) => pmcSelection([line], archive([item, ...other]));

test('PMC references require unique, complete, matching public source rows', () => {
  const ok = start();
  ok.check(source);
  assert.deepEqual(ok.finish().flat(), [[2222, 0, 1111, '10.1234/abc']]);
  assert.throws(() => ok.check(source));
  assert.throws(() => start().finish());
  for (const row of [
    source.slice(1), source + ',', source.replace('live', '2027-01-01'),
    source.replace('2020', '2021'), source.replace('6539', '6530'),
    source.replace('1111', '3333'), source.replace('PMC2222', 'PMC4444'),
    source.replace('ABC', 'xyz'),
  ]) assert.throws(() => start().check(row), undefined, row);
  for (const keep of ['1111', 'PMC2222', '10.1234/ABC']) {
    const duplicate = source.replace(/1111|PMC2222|10\.1234\/ABC/g, key => key === keep ? key : 'different');
    assert.throws(() => start().check(duplicate));
  }
});

test('PMC references reject crossed positions, reused identifiers and flagged citations', () => {
  const unrelated = { ...original, pmid: '8765', sourceId: '8765', doi: '10.1234/other' };
  for (const fields of [
    { pmcid: 'PMC123' }, { source: 'PMC' }, { sourceId: '1112' }, { pmid: '1112' },
    { doi: '10.1234/other' }, { publishedAt: '2020-02-31' }, { isRetraction: true },
    { title: '[Correction: Article]' },
  ]) assert.throws(() => start({ ...original, ...fields }));
  assert.throws(() => pmcSelection([line.replace(/^0/, '1')], archive([original, unrelated])));
  assert.throws(() => pmcSelection([line, line], archive([original])));
  for (const fields of [{ pmid: original.pmid }, { pmcid: 'PMC2222' }, { doi: original.doi }]) {
    assert.throws(() => start(original, { ...unrelated, ...fields }));
  }
});

test('PMC journal-name fallback needs a matching archive serial and no counterexample', () => {
  const missing = { ...original, issn: '' };
  const other = { ...original, pmid: '1234', sourceId: '1234', doi: '10.1234/not-this' };
  const ok = start(missing, other);
  ok.check(source);
  assert.equal(ok.finish().flat().length, 1);
  assert.throws(() => start(missing).check(source));
  assert.throws(() => start(missing, other).check(source.replace('Research', 'Journal')));
  assert.throws(() => start(missing, other, { ...other, issn: '0028-0836' }).check(source));
});
