// Offline-only. Pair NLM's public MedAbbr with its full title, never a
// guessed expansion or a substring. Confirm each pair against identifiers
// from at least two independent MED records before including it.
// https://www.nlm.nih.gov/bsd/serfile_addedinfo.html
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { journalNameKey } from '../dist/library-catalog.js';

function validIssn(value) {
  if (!/^\d{4}-\d{3}[\dX]$/u.test(value)) return false;
  const digits = [...value.replace('-', '')];
  return digits.reduce((sum, n, i) => sum + (8 - i) * (n === 'X' ? 10 : Number(n)), 0) % 11 === 0;
}

export function journalAliases(list, observations) {
  const owner = new Map(), groups = new Map();
  for (const block of list.replaceAll('\r', '').split(/^-{30,}\n/mu).slice(1)) {
    const record = {};
    for (const line of block.split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) record[line.slice(0, i)] = line.slice(i + 1).trim();
    }
    const { NlmId: id, JournalTitle: full, MedAbbr: short, IsoAbbr: iso } = record;
    const keys = [short, full].map(journalNameKey);
    for (const key of [...keys, journalNameKey(iso)]) {
      if (key) owner.set(key, owner.has(key) && owner.get(key) !== id ? null : id);
    }
    const issns = [record['ISSN (Print)'], record['ISSN (Online)']].map(s => s?.toUpperCase()).filter(validIssn);
    if (!id || !/^[0-9A-Za-z]+$/u.test(id) || !issns.length || keys[0] === keys[1] ||
        [short, full].some(s => !s || s.length > 124 || !/\p{L}/u.test(s) || /[<>\p{C}@"]/u.test(s))) continue;
    groups.set(id, { id, keys, short, full, issns, ids: new Set(), conflict: false });
  }
  for (const item of observations) {
    const group = groups.get(item.nlmId);
    if (!group) continue;
    const issns = String(item.journalIssn || '').toUpperCase().match(/\b\d{4}-\d{3}[\dX]\b/gu);
    if (item.source !== 'MED' || !/^[1-9]\d{4,11}$/u.test(item.id) || item.pmid !== item.id ||
        !group.keys.includes(journalNameKey(item.journalTitle)) ||
        !issns?.length || !issns.every(id => group.issns.includes(id))) group.conflict = true;
    group.ids.add(item.pmid);
  }
  return Array.from(groups.values())
    .filter(g => !g.conflict && g.ids.size >= 2 && g.keys.every(key => owner.get(key) === g.id))
    .map(g => [g.short, g.full, g.id]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [list, evidence, dest] = process.argv.slice(2);
  if (!list || !evidence || !dest) throw Error('Expected J_Medline.txt, reviewed MED records with nlmId, and a new output file');
  const rows = journalAliases(readFileSync(list, 'utf8'), JSON.parse(readFileSync(evidence, 'utf8')));
  if (!rows.length) throw Error('Empty journal list');
  const lines = rows.map(row => '  ' + JSON.stringify(row) + ',');
  writeFileSync(dest, '// NLM MedAbbr, JournalTitle and NlmId. See scripts/build-catalog-journals.mjs.\n' +
    'export default [\n' + lines.join('\n') + '\n];\n', { flag: 'wx' });
  console.log('Verified journal pairs:', rows.length);
}
