import { readJson, runPipeline } from '../backend/pipeline.mjs';
import { collectPubmedCitations } from '../backend/pubmed.mjs';

const current = await readJson('dist/library.json', null);
if (!Array.isArray(current?.papers)) throw new Error('需要先加载共享文献库');
const pmids = new Set(current.papers.map(paper => paper.pmid).filter(Boolean));
const dois = new Set(current.papers.map(paper => paper.doi).filter(Boolean));
let serial = Promise.resolve();
const pause = () => new Promise(resolve => setTimeout(resolve, 400));

const library = await runPipeline({
  env: {},
  sourceEnv: {},
  collect(topic, options) {
    const operation = serial.then(async () => {
      const result = await collectPubmedCitations(topic, { at: options.at });
      return { ...result, papers: result.papers.filter(paper => !pmids.has(paper.pmid) && !dois.has(paper.doi)) };
    });
    serial = operation.catch(() => {}).then(pause);
    return operation;
  },
});
const added = library.papers.filter(paper => paper.collection === 'PubMed' && !pmids.has(paper.pmid) && !dois.has(paper.doi));
console.log(JSON.stringify({ fetchedAt: library.fetchedAt, total: library.papers.length, added: added.length,
  topics: library.stats.map(({ topic, count, error }) => ({ topic, count, error })) }));
