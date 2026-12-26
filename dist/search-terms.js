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
  ['生物素', 'biotin'],
  ['番茄红素', 'lycopene'], ['乳酸', 'lactic acid'],
  ['透明质酸', 'hyaluronic acid'], ['类胡萝卜素', 'carotenoid'],
  ['叶黄素', 'lutein'], ['虾青素', 'astaxanthin'], ['香兰素', 'vanillin'], ['谷胱甘肽', 'glutathione'],
  ['酿酒酵母', 'Saccharomyces cerevisiae'], ['微生物组', 'microbiome'],
  ['生物催化', 'biocatalysis'], ['生物转化', 'biotransformation'],
  ['蛋白质结构', 'protein structure'], ['蛋白质折叠', 'protein folding'],
  ['计算生物学', 'computational biology'], ['系统生物学', 'systems biology'],
  ['宏基因组学', 'metagenomics'], ['多组学', 'multi-omics', 'multiomics'],
  ['氨基酸', 'amino acid'], ['辅酶A', '辅酶 A', 'coenzyme A'],
  ['生物传感器', 'biosensor'], ['食品微生物学', 'food microbiology'],
  ['微生物', 'microbial', 'microorganism', 'microbe'], ['细菌', 'bacteria', 'bacterium'],
  ['真菌', 'fungal', 'fungi', 'fungus'], ['微藻', 'microalgae', 'microalgal'],
  ['益生菌', 'probiotic'], ['乳酸菌', 'lactic acid bacteria'],
  ['微生物群落', 'microbial community', 'microbial communities'],
  ['肠道菌群', '肠道微生物群', 'gut microbiota'], ['生物膜', 'biofilm'],
  ['谷氨酸', 'glutamic acid'], ['谷氨酸盐', 'glutamate'], ['谷氨酰胺', 'glutamine'],
  ['赖氨酸', 'lysine'], ['精氨酸', 'arginine'], ['组氨酸', 'histidine'],
  ['亮氨酸', 'leucine'], ['异亮氨酸', 'isoleucine'], ['缬氨酸', 'valine'],
  ['丝氨酸', 'serine'], ['苏氨酸', 'threonine'], ['色氨酸', 'tryptophan'],
  ['甘氨酸', 'glycine'], ['丙氨酸', 'alanine'], ['半胱氨酸', 'cysteine'],
  ['甲硫氨酸', '蛋氨酸', 'methionine'], ['苯丙氨酸', 'phenylalanine'],
  ['酪氨酸', 'tyrosine'], ['脯氨酸', 'proline'], ['天冬酰胺', 'asparagine'],
  ['天冬氨酸', 'aspartic acid'], ['维生素', 'vitamin'], ['辅酶', 'coenzyme'],
  ['维生素B1', '维生素 B1', 'vitamin B1', 'vitamin B-1', '硫胺素', 'thiamine'],
  ['维生素B6', '维生素 B6', 'vitamin B6', 'vitamin B-6'],
  ['维生素B12', '维生素 B12', 'vitamin B12', 'vitamin B-12', '钴胺素', 'cobalamin'],
  ['维生素C', '维生素 C', '抗坏血酸', 'ascorbic acid', 'vitamin C'],
  ['叶酸', 'folic acid'], ['辅酶Q10', '辅酶 Q10', 'coenzyme Q10', 'CoQ10'],
  ['赤藓糖醇', 'erythritol'], ['木糖醇', 'xylitol'], ['甘油', 'glycerol'],
  ['苹果酸', 'malic acid'], ['柠檬酸', 'citric acid'], ['丁二酸', '琥珀酸', 'succinic acid'],
  ['乳酸盐', 'lactate'], ['有机酸', 'organic acid'], ['脂肪酸', 'fatty acid'],
  ['多糖', 'polysaccharide'], ['纤维素', 'cellulose'], ['木质素', 'lignin'],
  ['天然产物', 'natural product'], ['次级代谢产物', 'secondary metabolite'],
  ['类黄酮', '黄酮类', 'flavonoid'], ['白藜芦醇', 'resveratrol'],
  ['蛋白质工程', '蛋白工程', 'protein engineering'], ['蛋白质设计', '蛋白设计', 'protein design'],
  ['酶工程', 'enzyme engineering'], ['酶活性', 'enzyme activity'],
  ['生物反应器', 'bioreactor'], ['生物降解', 'biodegradation'], ['生物修复', 'bioremediation'],
  ['生物质', 'biomass'], ['生物燃料', 'biofuel'], ['代谢通路', 'metabolic pathway'],
  ['代谢网络', 'metabolic network'], ['代谢流分析', 'metabolic flux analysis'],
  ['分子动力学', 'molecular dynamics'], ['分子对接', 'molecular docking'],
  ['基因组', 'genome'], ['转录组', 'transcriptome'], ['代谢组', 'metabolome'],
  ['基因表达', 'gene expression'], ['基因测序', 'gene sequencing'],
  ['生物大分子', 'biomacromolecule'], ['生物材料', 'biomaterial'], ['食品科学', 'food science'],
  ['自然语言处理', 'natural language processing'], ['图神经网络', 'graph neural network'],
  ['生成式人工智能', 'generative artificial intelligence', 'generative AI'],
  ['语言模型', 'language model'], ['计算机视觉', 'computer vision'], ['数据挖掘', 'data mining'],
];

const normalize = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
// D-panthenol (PubChem CID 131204) is a specific isomer. Never treat
// pantothenic acid, unspecified panthenol or DL-panthenol as evidence for D.
const dName = /^(?:d[\s\-‐‑‒–—−]*(?:泛醇|泛酰醇|panthenol|pantothenol|pantothenyl[ -]alcohol|\(\+\)[ -]*panthenol)|右(?:旋)?泛醇|右(?:旋)?泛酰醇|dexpanthenol|dexpantenol|(?:cas\s*[:：]?\s*)?81-13-0)$/iu;
const familyName = /^(?:泛醇|泛酰醇|panthenol|pantothenol)$/iu;
const specific = /(?<![a-z0-9])(?:d[\s\-‐‑‒–—−]*(?:panthenol|pantothenol|pantothenyl[ -]alcohol|\(\+\)[ -]*panthenol)|dexpanthenol|dexpantenol|81-13-0)(?![a-z0-9])|(?<![a-z0-9])d[\s\-‐‑‒–—−]*泛(?:酰)?醇|右(?:旋)?泛(?:酰)?醇/iu;
const general = /panthenol|pantothenol|pantothenyl[ -]alcohol|dexpantenol|泛(?:酰)?醇|(?<!\d)81-13-0(?!\d)/iu;
const dNames = ['D-泛醇', 'D泛醇', '右泛醇', '右旋泛醇', 'D-panthenol', 'dexpanthenol', 'dexpantenol', 'D-pantothenol', 'D-pantothenyl alcohol', 'D(+)-panthenol', '81-13-0'];
const generalNames = ['泛醇', 'panthenol', 'pantothenol', 'dexpantenol', 'pantothenyl alcohol'];
export function productName(value) {
  if (typeof value !== 'string' || value.length > 60) return null;
  const key = normalize(value);
  if (dName.test(key)) return { terms: dNames.slice(), match: specific, online: ['dexpanthenol', 'D-panthenol', 'D-pantothenol', 'dexpantenol', 'D-pantothenyl alcohol'], specific: true };
  if (familyName.test(key)) return { terms: generalNames.slice(), match: general, online: ['panthenol', 'dexpanthenol', 'pantothenol', 'pantothenyl alcohol'], specific: false };
  return null;
}

const lookup = new Map(groups.flatMap(group => group.map(term => [normalize(term), group])));
// Offline title indexing uses the same curated spellings as the reader.
// Keep ambiguous acronyms outside automatic expansion.
export const bilingualGroups = () => groups.map(group => group.slice());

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

// Preserve word edges for similar compound names. A family term such as
// "vitamin" remains a substring query. B1 and B12 are distinct nutrients.
export const chemicalBoundary = term => /^(?:(?:vitamin |维生素 ?)(?:b-?\d+|[acde])|leucine|alanine|serine|proline|thiamine)$/i.test(term);
export function compoundText(text, term) {
  if (term !== '亮氨酸' && term !== '丙氨酸' && term !== '丝氨酸') return text.includes(term);
  const prefix = term === '亮氨酸' ? '异' : term === '丙氨酸' ? '苯' : '高';
  let at = text.indexOf(term);
  while (at >= 0) {
    if (!at || text[at - 1] !== prefix) return true;
    at = text.indexOf(term, at + 1);
  }
  return false;
}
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
  shortSearchTerm(text) || chemicalBoundary(text) ? { text, wholeWords: true } : text);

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
