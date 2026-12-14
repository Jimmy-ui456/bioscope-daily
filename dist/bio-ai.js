// Build the two provider clauses and the local matcher from the same phrases.
// In particular, substrings such as "chain" are not evidence of AI.
const methods = [
  'artificial intelligence', 'machine learning', 'deep learning', 'neural network', 'neural networks',
  'language model', 'language models', 'foundation model', 'foundation models',
  'AI assisted', 'AI driven', 'AI based', 'AI guided', 'AI powered', 'AI for', 'AI in',
];
const subjects = [
  'biology', 'biological', 'bioinformatics', 'biotechnology', 'biochemistry', 'microbiology',
  'microbial', 'biomanufacturing', 'metabolic engineering', 'genome', 'genomics', 'proteomics',
  'protein', 'proteins', 'enzyme', 'enzymes', 'transcriptomics', 'metabolomics', 'single cell',
];
const clause = terms => '(' + terms.map(term => `TITLE_ABS:"${term}"`).join(' OR ') + ')';
export const BIO_AI_TOPIC = {
  id: 'bioai', name: '生物 + AI', en: 'AI for Biology', color: 'violet',
  query: clause(methods) + ' AND ' + clause(subjects),
};
const method = new RegExp('\\b(?:' + methods.join('|') + ')\\b|人工智能|机器学习|深度学习|神经网络|大语言模型|基础模型', 'iu');
const subject = new RegExp('\\b(?:' + subjects.join('|') + ')\\b|生物|生命科学|蛋白质?|基因组|代谢组|转录组|单细胞|酶学', 'iu');

export function matchesBioAI(title, abstract = '') {
  const text = `${title || ''}\n${abstract || ''}`.normalize('NFKC').replace(/[‐‑‒–—-]/gu, ' ').replace(/[ \t]+/g, ' ');
  return (method.test(text) || /\bAI\b/u.test(title || '')) && subject.test(text);
}

// Derive the extra tag on copies from older snapshots. Keep original topics,
// publication data and archived issues intact.
export function withBioAITopic(paper) {
  if (!Array.isArray(paper?.topics) || paper.topics.includes('bioai') || !matchesBioAI(paper.title, paper.abstract)) return paper;
  return { ...paper, topics: [...paper.topics, 'bioai'] };
}
