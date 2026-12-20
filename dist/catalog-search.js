const targets = Object.freeze({
  nature: ['Nature', 'https://www.nature.com/search', 'q'],
  springer: ['Springer Nature Link', 'https://link.springer.com/search', 'query'],
  plos: ['PLOS ONE', 'https://journals.plos.org/plosone/search', 'q'],
  pubmed: ['PubMed', 'https://pubmed.ncbi.nlm.nih.gov/', 'term'],
});
export const CATALOGS = Object.freeze(Object.fromEntries(Object.entries(targets).map(([key, row]) => [key, row[0]])));

export function catalogSearchUrl(key, terms) {
  if (typeof key !== 'string' || !Object.hasOwn(targets, key) || typeof terms !== 'string' ||
      !terms.trim() || terms.length > 160 || /[\p{Cc}\p{Cf}]/u.test(terms)) throw new Error('请核对来源和检索词。');
  const [, address, field] = targets[key];
  const url = new URL(address);
  url.searchParams.set(field, terms.trim());
  return url.href;
}
