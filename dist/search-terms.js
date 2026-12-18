const groups = [
  ['机器学习', 'machine learning', 'machine-learning'],
  ['深度学习', 'deep learning', 'deep-learning'],
  ['人工智能', 'artificial intelligence'],
  ['神经网络', 'neural network'],
  ['大语言模型', 'large language model'],
  ['基础模型', 'foundation model'],
  ['单细胞', 'single cell', 'single-cell'],
  ['生物信息学', 'bioinformatics'],
  ['酵母', 'yeast'], ['发酵', 'fermentation'], ['微生物学', 'microbiology'],
  ['基因组学', 'genomics'], ['转录组学', 'transcriptomics'],
  ['代谢组学', 'metabolomics'], ['蛋白质组学', 'proteomics'],
  ['合成生物学', 'synthetic biology'], ['代谢工程', 'metabolic engineering'],
  ['生物制造', 'biomanufacturing'], ['生物技术', 'biotechnology'],
  ['微生物制造', 'microbial biomanufacturing'], ['酶学', 'enzymology'],
];

const normalize = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
const lookup = new Map(groups.flatMap(group => group.map(term => [normalize(term), group])));

export function bilingualExpansion(query) {
  if (typeof query !== 'string' || query.length > 100) return null;
  const original = query.trim();
  // Exact lookup only. Quotes, identifiers and compound queries have no entry.
  const key = normalize(original);
  const group = lookup.get(key);
  if (!group) return null;
  const terms = group.filter(term => normalize(term) !== key);
  return { terms, query: `${original}${terms.map(term => ` OR TIAB:"${term}"`).join('')}` };
}
