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
  ['泛酸', '维生素B5', '维生素 B5', 'pantothenic acid', 'vitamin B5', 'vitamin B-5'],
  ['D-泛酸', 'D泛酸', 'D-pantothenic acid'],
  ['泛酸盐', 'pantothenate'], ['泛酸钙', 'calcium pantothenate'],
  ['D-泛酸钙', 'D泛酸钙', 'calcium D-pantothenate', 'D-calcium pantothenate'],
  ['核黄素', '维生素B2', '维生素 B2', 'riboflavin', 'vitamin B2'],
  ['生物素', 'biotin'], ['硫胺素', 'thiamine'], ['钴胺素', 'cobalamin'],
  ['番茄红素', 'lycopene'], ['乳酸', 'lactic acid'], ['琥珀酸', 'succinic acid'],
  ['透明质酸', 'hyaluronic acid'], ['类胡萝卜素', 'carotenoid'],
  ['叶黄素', 'lutein'], ['虾青素', 'astaxanthin'], ['香兰素', 'vanillin'], ['谷胱甘肽', 'glutathione'],
  ['酿酒酵母', 'Saccharomyces cerevisiae'], ['微生物组', 'microbiome'],
  ['生物催化', 'biocatalysis'], ['生物转化', 'biotransformation'],
  ['蛋白质结构', 'protein structure'], ['蛋白质折叠', 'protein folding'],
  ['计算生物学', 'computational biology'], ['系统生物学', 'systems biology'],
  ['宏基因组学', 'metagenomics'], ['多组学', 'multi-omics', 'multiomics'],
  ['氨基酸', 'amino acid'], ['辅酶A', '辅酶 A', 'coenzyme A'],
  ['生物传感器', 'biosensor'], ['食品微生物学', 'food microbiology'],
];

const normalize = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
// D-panthenol (PubChem CID 131204) is a specific isomer. Never treat
// pantothenic acid, unspecified panthenol or DL-panthenol as evidence for D.
const dName = /^(?:d[\s\-‐‑‒–—−]*(?:泛醇|泛酰醇|panthenol|pantothenol)|右(?:旋)?泛醇|右(?:旋)?泛酰醇|dexpanthenol|dexpantenol|(?:cas\s*[:：]?\s*)?81-13-0)$/iu;
const familyName = /^(?:泛醇|泛酰醇|panthenol|pantothenol)$/iu;
const specific = /(?<![a-z0-9])(?:d[\s\-‐‑‒–—−]*(?:panthenol|pantothenol)|dexpanthenol|dexpantenol|81-13-0)(?![a-z0-9])|(?<![a-z0-9])d[\s\-‐‑‒–—−]*泛(?:酰)?醇|右(?:旋)?泛(?:酰)?醇/iu;
const general = /panthenol|pantothenol|dexpantenol|泛(?:酰)?醇|(?<!\d)81-13-0(?!\d)/iu;
const dNames = ['D-泛醇', 'D泛醇', '右泛醇', '右旋泛醇', 'D-panthenol', 'dexpanthenol', 'dexpantenol', 'D-pantothenol', '81-13-0'];
const generalNames = ['泛醇', 'panthenol', 'pantothenol', 'dexpantenol'];
export function productName(value) {
  if (typeof value !== 'string' || value.length > 60) return null;
  const key = normalize(value);
  if (dName.test(key)) return { terms: dNames.slice(), match: specific, online: ['dexpanthenol', 'D-panthenol', 'D-pantothenol', 'dexpantenol'], specific: true };
  if (familyName.test(key)) return { terms: generalNames.slice(), match: general, online: ['panthenol', 'dexpanthenol', 'pantothenol'], specific: false };
  return null;
}

const lookup = new Map(groups.flatMap(group => group.map(term => [normalize(term), group])));

// Acronyms carry multiple meanings. Offer long forms as a separate choice
// and keep this map out of personal topics and automatic interest expansion.
const shortForms = new Map([
  ['ai', ['人工智能', 'artificial intelligence']],
  ['ml', ['机器学习', 'machine learning', 'machine-learning']],
  ['dl', ['深度学习', 'deep learning', 'deep-learning']],
  ['llm', ['大语言模型', 'large language model', 'LLMs']],
  ['llms', ['大语言模型', 'large language model', 'LLM']],
  ['nlp', ['自然语言处理', 'natural language processing']],
  ['gnn', ['图神经网络', 'graph neural network', 'GNNs']],
  ['cnn', ['卷积神经网络', 'convolutional neural network', 'CNNs']],
  ['rnn', ['循环神经网络', 'recurrent neural network', 'RNNs']],
]);

export const shortSearchTerm = term => shortForms.has(term) || /^(?:gnn|cnn|rnn)s$/.test(term);
export function shortFormExpansion(query) {
  if (typeof query !== 'string' || query.length > 24) return null;
  const original = query.trim();
  const terms = shortForms.get(normalize(original));
  return terms ? { terms: [...terms], query: original + terms.map(term => ' OR TIAB:"' + term + '"').join('') } : null;
}

// Render the exact spelling from the matched field. A preceding partial
// occurrence in another word must never be highlighted instead.
export const markSearchTerms = terms => [...new Set(terms)].map(text =>
  shortSearchTerm(text) ? { text, wholeWords: true } : text);

export function bilingualExpansion(query) {
  if (typeof query !== 'string' || query.length > 100) return null;
  const original = query.trim();
  // Exact lookup only. Quotes, identifiers and compound queries have no entry.
  const key = normalize(original);
  const group = productName(key)?.terms || lookup.get(key);
  if (!group) return null;
  const terms = group.filter(term => normalize(term) !== key);
  return { terms, query: `${original}${terms.map(term => ` OR TIAB:"${term}"`).join('')}` };
}
