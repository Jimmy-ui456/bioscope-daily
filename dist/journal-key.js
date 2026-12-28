// Keep distinguishing words, digits and parenthetical locations. In
// particular, an ISSN cannot be reduced to a fuzzy journal title match.
export const publicationKey = value => typeof value === 'string' ? value.normalize('NFKC')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]/gu, '') : '';

export function journalIssn(value) {
  if (typeof value !== 'string') return '';
  const id = value.toUpperCase().trim().replace(/^(\d{4})[- ]?(\d{3}[\dX])$/, '$1$2');
  if (!/^\d{7}[\dX]$/.test(id) || id === '00000000') return '';
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += (8 - i) * (id[i] === 'X' ? 10 : Number(id[i]));
  return sum % 11 === 0 ? id.slice(0, 4) + '-' + id.slice(4) : '';
}

// The history catalog serializes its distinct, normalized ISSNs in one field.
// Preserve every identifier, even when a set cannot be used to show metrics.
export function joinedIssns(value) {
  if (typeof value !== 'string' || (value.length !== 19 && value.length !== 29)) return;
  const ids = value.split(',');
  if (ids.every(id => id && journalIssn(id) === id) && new Set(ids).size === ids.length) return ids;
}
