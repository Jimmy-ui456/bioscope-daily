import { dayBefore, beijingDay, cleanDoi, normalizePaper, validPublicationDate } from '../dist/core.js';

const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function publicationDay(value) {
  const match = /^(\d{4}) ([A-Z][a-z]{2}) (\d{1,2})$/.exec(value ?? '');
  if (!match) return null;
  const day = `${match[1]}-${String(months.indexOf(match[2]) + 1).padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  return validPublicationDate(day) ? day : null;
}

export async function collectPubmedCitations(topic, { days = 2, at = new Date(), limit = 50,
  fetchImpl = fetch, wait = () => new Promise(resolve => setTimeout(resolve, 400)) } = {}) {
  const from = dayBefore(days - 1, at);
  const through = beijingDay(at);
  const term = topic.query.replaceAll(/TITLE_ABS:("[^"]+")/g, '$1[Title/Abstract]');
  const query = `(${term}) AND ("${from.replaceAll('-', '/')}"[Date - Publication] : "${through.replaceAll('-', '/')}"[Date - Publication])`;
  async function read(endpoint, parameters) {
    const url = base + endpoint + '?' + new URLSearchParams({ db: 'pubmed', retmode: 'json', tool: 'BioScopeDaily', ...parameters });
    const response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`PubMed 返回 HTTP ${response.status}`);
    return response.json();
  }
  const search = (await read('esearch.fcgi', { term: query, sort: 'pub_date', retmax: String(limit) })).esearchresult;
  const hitCount = Number(search?.count);
  if (!Number.isSafeInteger(hitCount) || hitCount < 0 || !Array.isArray(search.idlist)
    || !search.idlist.every(id => typeof id === 'string' && /^[1-9]\d*$/.test(id))) throw new Error('PubMed 检索响应无法核对');
  const ids = search.idlist.slice(0, limit);
  if (!ids.length) return { papers: [], hitCount, query, truncated: hitCount > 0 };
  await wait();
  const summary = (await read('esummary.fcgi', { id: ids.join(',') })).result;
  if (!summary || !Array.isArray(summary.uids)) throw new Error('PubMed 题录响应无法核对');
  const papers = [];
  for (const id of ids) {
    const item = summary[id];
    const date = publicationDay(item?.epubdate) || publicationDay(item?.pubdate);
    if (!date || date < from || date > through || item.uid !== id || typeof item.title !== 'string' || !item.title.trim()) continue;
    const doi = cleanDoi(item.articleids?.find(value => value.idtype === 'doi')?.value);
    const paper = normalizePaper({
      id, source: 'MED', doi, title: item.title, firstPublicationDate: date,
      authorString: item.authors?.map(author => author.name).filter(Boolean).join(', '),
      journalInfo: { journal: { title: item.fulljournalname } },
      pubTypeList: { pubType: Array.isArray(item.pubtype) ? item.pubtype.filter(type => typeof type === 'string') : [] },
    }, topic.id, at.toISOString());
    if (topic.id === 'bioai' && !paper.topics.includes(topic.id)) continue;
    papers.push({ ...paper, collection: 'PubMed', url: doi ? paper.url : `https://pubmed.ncbi.nlm.nih.gov/${id}/` });
  }
  return { papers, hitCount, query, truncated: hitCount > ids.length };
}
