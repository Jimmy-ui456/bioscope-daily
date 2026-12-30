import { findPublicationNotice } from './publication-notices.js?v=0.2.205';
import { readingAvailability, sourceFingerprint } from './enrichment.js?v=0.2.205';
import { collectionSourceLabel, validWorkflowRunUrl } from './collection-source.js?v=0.2.205';
import { BIO_AI_TOPIC, matchesBioAI, withBioAITopic } from './bio-ai.js?v=0.2.205';

export const TOPICS = [
  { id: 'synthetic', name: '合成生物学', en: 'Synthetic biology', query: 'TITLE_ABS:"synthetic biology"', words: ['synthetic biology', 'synthetic circuit', 'synthetic gene', 'genome engineering'], color: 'green' },
  { id: 'metabolic', name: '代谢工程', en: 'Metabolic engineering', query: 'TITLE_ABS:"metabolic engineering"', words: ['metabolic engineering', 'metabolic pathway', 'biosynthesis', 'fermentation'], color: 'orange' },
  { id: 'microbial', name: '微生物制造', en: 'Microbial biomanufacturing', query: '(TITLE_ABS:"microbial cell factories" OR TITLE_ABS:"microbial production" OR TITLE_ABS:"biomanufacturing")', words: ['microbial', 'biomanufacturing', 'cell factor', 'bioproduction', 'yeast'], color: 'blue' },
  BIO_AI_TOPIC,
];
export const API_URL = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
export const APP_VERSION = '0.2.205';

export function plainText(value = '') {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
export function cleanDoi(value) {
  const doi = String(value || '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').toLowerCase();
  return /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : null;
}
export function canonicalPmcid(value) {
  const match = typeof value === 'string' && /^PMC([1-9]\d*)$/i.exec(value);
  return match ? `PMC${match[1]}` : null;
}
export function paperPmcid(paper) {
  return canonicalPmcid(paper.pmcid) || (paper.collection === 'Europe PMC' && paper.source === 'PMC' ? canonicalPmcid(paper.sourceId) : null);
}
export function publicationNotice(paper) {
  if (!paper || typeof paper !== 'object') return null;
  const med = paper.source === 'MED' && paper.sourceId;
  if (med && paper.pmid && med !== paper.pmid) return null;
  const pmc = paper.source === 'PMC' ? canonicalPmcid(paper.sourceId) : null;
  const pmcid = paper.pmcid ? canonicalPmcid(paper.pmcid) : null;
  if (paper.pmcid && (!pmcid || (pmc && pmc !== pmcid))) return null;
  const doi = paper.doi ? cleanDoi(paper.doi) : null;
  if (paper.doi && !doi) return null;
  return findPublicationNotice(doi, paper.pmid || med, pmc || pmcid);
}
export function holdFromRecommendations(paper) {
  return markedRetraction(paper) || Boolean(publicationNotice(paper)?.hold);
}
export function paperCollectionLabel(paper) {
  return paper.collection === 'PubMed' ? 'PubMed' : 'Europe PMC';
}
export function verifiedAbstractPmid(paper) {
  const source = paper.abstractSource;
  const pubmed = paper.collection === 'PubMed' && paper.source === 'MED' && paper.sourceId === paper.pmid;
  const pmc = paper.collection === 'Europe PMC' && paper.source === 'PMC' && source?.pmcid
    && paper.license === 'cc by' && !paper.isPreprint && !isRetracted(paper)
    && source.pmcid === canonicalPmcid(paper.pmcid) && source.pmcid === paper.sourceId
    && source.license === 'cc by' && validPublicationDate(source.publishedAt)
    && typeof source.authors === 'string' && !!source.authors.trim() && source.authors.length <= 6000;
  if (source?.provider !== 'Europe PMC' || !(pubmed || pmc)
    || typeof paper.pmid !== 'string' || !/^[1-9]\d{0,19}$/.test(paper.pmid)
    || paper.pmid !== source.pmid
    || !source.doi || source.doi !== cleanDoi(paper.doi) || !paper.abstract
    || source.sourceFingerprint !== sourceFingerprint(paper)) return null;
  return paper.pmid;
}
export function reportCollectionLabel(report) {
  if (report.origin === 'sample') return '文献样本或个人导入记录';
  return [...new Set(report.papers.map(paperCollectionLabel))].join('、') || '公开文献库';
}
export function beijingDay(at = new Date()) {
  return new Date(new Date(at).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
export function dayBefore(days, at = new Date()) {
  return beijingDay(new Date(new Date(at).getTime() - days * 86400000));
}
export function validPublicationDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
// Europe PMC FIRST_PDATE can be computed from an incomplete publication
// date. Flag month starts for verification without guessing which were filled.
export function europePmcDateNote(paper) {
  const date = paper.publishedAt;
  if (paper.source !== 'MED' || typeof date !== 'string' || !date.endsWith('-01') || !validPublicationDate(date)) return '';
  const europe = paper.provider ? paper.provider === 'europepmc' : paper.collection ? paper.collection === 'Europe PMC'
    : paper.url === 'https://europepmc.org/article/MED/' + paper.sourceId;
  return europe ? 'Europe PMC 可能补全缺失的月日，具体日期请核对原刊。' : '';
}
export function classify(record, fallback) {
  const text = `${record.title} ${record.abstractText || ''}`.toLowerCase();
  const tags = TOPICS.filter(t => t.id === 'bioai' ? matchesBioAI(record.title, record.abstractText)
    : t.words.some(w => text.includes(w))).map(t => t.id);
  // A broad provider hit alone is insufficient for the combined subject.
  return [...new Set([...tags, ...(fallback && fallback !== 'bioai' ? [fallback] : [])])];
}
export function isRetracted(paper) {
  return markedRetraction(paper) || Boolean(publicationNotice(paper)?.withdrawn);
}
function markedRetraction(paper) {
  if (!paper || typeof paper !== 'object') return false;
  if (paper.isRetraction === true) return true;
  // Only explicit metadata labels count. A title mentioning retraction, or a
  // status such as "未发现撤稿" / "No retraction found", is not a positive signal.
  const positiveLabel = /^(?:撤稿相关|已撤稿|撤稿(?:通知|论文)?|已撤回|撤回通知|retracted(?: publication| article)?|retraction(?: of publication| notice)?|withdrawn(?: publication| article)?|withdrawal notice)(?:$|\s*[(:：（])/i;
  return ['type', 'status'].some(field => typeof paper[field] === 'string'
    && paper[field].split(/[·|/;；,，\n]+/).some(label => positiveLabel.test(label.trim().replace(/\s+/g, ' '))));
}
export function normalizePaper(record, topic, fetchedAt = new Date().toISOString()) {
  const doi = cleanDoi(record.doi);
  const publicationTypes = record.pubTypeList?.pubType || [];
  const joinedTypes = publicationTypes.join(' ').toLowerCase();
  const isPreprint = /preprint/i.test(joinedTypes) || record.source === 'PPR';
  const isRetraction = isRetracted({ type: publicationTypes.join('; ') });
  const journal = plainText(record.journalInfo?.journal?.title || (isPreprint ? '预印本平台' : '期刊信息未提供'));
  const abstract = plainText(record.abstractText || '');
  const title = plainText(record.title || '未提供标题');
  const pmid = record.source === 'MED' ? String(record.id) : null;
  const id = doi ? `doi:${doi}` : pmid ? `pmid:${pmid}` : `epmc:${record.source}:${record.id}`;
  const url = doi ? `https://doi.org/${doi}` : `https://europepmc.org/article/${encodeURIComponent(record.source)}/${encodeURIComponent(record.id)}`;
  const date = validPublicationDate(record.firstPublicationDate) ? record.firstPublicationDate : null;
  const type = isRetraction ? '撤稿相关' : /review/.test(joinedTypes) ? '综述' : isPreprint ? '预印本' : /journal article|research-article/.test(joinedTypes) ? '期刊论文' : '文献记录';
  return { id, title, abstract, authors: plainText(record.authorString || '作者信息未提供'), journal, doi, pmid, pmcid: record.pmcid || null, source: record.source, sourceId: String(record.id), url, publishedAt: date, discoveredAt: fetchedAt, topics: classify(record, topic), type, status: isRetraction ? '撤稿相关' : isPreprint ? '预印本 · 未经同行评审' : '期刊记录 · 待核验', isPreprint, isRetraction, readingScope: abstract ? '仅摘要' : '仅题录', license: record.license || null, version: null, collection: 'Europe PMC' };
}
export function mergePapers(existing, incoming) {
  return mergePapersWithIdMap(existing, incoming).papers;
}
function combineRecords(previous, incoming) {
  const merged = { ...previous, ...incoming, id: previous.id,
    doi: incoming.doi || previous.doi, pmid: incoming.pmid || previous.pmid,
    abstract: incoming.abstract || previous.abstract,
    discoveredAt: previous.discoveredAt < incoming.discoveredAt ? previous.discoveredAt : incoming.discoveredAt,
    topics: [...new Set([...previous.topics, ...incoming.topics])] };
  // A refresh may change the source, title, rights or publication status.
  // Never transfer a recovered abstract when that binding no longer holds.
  if (previous.abstractSource?.pmcid && !incoming.abstractSource && !verifiedAbstractPmid(merged)) {
    if (!incoming.abstract) merged.abstract = '';
    delete merged.abstractSource;
  }
  return merged;
}

// Only the currently retained IDs are lookup keys. Historical IDs are needed
// for bookmarks and imports, but must not absorb a later unrelated record.
export function mergePapersWithIdMap(existing, incoming) {
  const byId = new Map(), byDoi = new Map(), byPmid = new Map();
  let order = 0;
  for (const paper of [...existing, ...incoming]) {
    const doi = cleanDoi(paper.doi);
    const hits = [];
    for (const hit of [byId.get(paper.id), doi && byDoi.get(doi), paper.pmid && byPmid.get(paper.pmid)]) {
      if (hit && !hits.includes(hit)) hits.push(hit);
    }
    // A bridge can match up to three groups. Preserve the previous list's
    // order, including its rule that a merged group moves to the end.
    hits.sort((a, b) => a.order - b.order);
    const matches = hits.map(hit => hit.paper);
    const merged = matches.length
      ? combineRecords(matches.reduce(combineRecords), { ...paper, doi })
      : { ...paper };
    if (matches.length) merged.readingScope = merged.abstract ? '仅摘要' : '仅题录';
    if (isRetracted(paper) || matches.some(isRetracted)) {
      merged.isRetraction = true; merged.type = '撤稿相关'; merged.status = '撤稿相关';
    }

    // Splice input-ID lists in constant time, even for a long duplicate run.
    const head = { id: paper.id, next: null };
    let tail = head;
    for (const hit of hits) {
      byId.delete(hit.paper.id);
      if (hit.doi) byDoi.delete(hit.doi);
      if (hit.paper.pmid) byPmid.delete(hit.paper.pmid);
      tail.next = hit.head;
      tail = hit.tail;
    }
    const row = { paper: merged, doi: doi || cleanDoi(merged.doi), order: order++, head, tail };
    byId.set(merged.id, row);
    if (row.doi) byDoi.set(row.doi, row);
    if (merged.pmid) byPmid.set(merged.pmid, row);
  }
  const papers = [], idMap = new Map();
  for (const { paper, head } of byId.values()) {
    for (let input = head; input; input = input.next) idMap.set(input.id, paper.id);
    papers.push(withBioAITopic(paper));
  }
  papers.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '') || a.title.localeCompare(b.title));
  return { papers, idMap };
}
export function isValidPaper(paper) {
  if (!paper || typeof paper !== 'object') return false;
  if (['isRetraction', 'isPreprint'].some(key => Object.hasOwn(paper, key) && typeof paper[key] !== 'boolean')) return false;
  const strings = ['id', 'title', 'abstract', 'authors', 'journal', 'url', 'status', 'type', 'discoveredAt', 'readingScope'];
  if (!strings.every(k => typeof paper[k] === 'string' && paper[k].length < 100000)) return false;
  if (!Array.isArray(paper.topics) || !paper.topics.every(id => TOPICS.some(t => t.id === id))) return false;
  if (paper.publishedAt !== null && !validPublicationDate(paper.publishedAt)) return false;
  if (!Number.isFinite(Date.parse(paper.discoveredAt))) return false;
  if (paper.doi !== null && typeof paper.doi !== 'string') return false;
  if (paper.pmid !== null && typeof paper.pmid !== 'string') return false;
  const supportedLink = /^https:\/\/(?:doi\.org|europepmc\.org)\//.test(paper.url)
    || (paper.collection === 'PubMed' && /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d*\/$/.test(paper.url));
  return supportedLink && ['仅摘要', '仅题录'].includes(paper.readingScope);
}
export function buildQuery(topic, days = 30, at = new Date()) {
  return `(${topic.query}) AND FIRST_PDATE:[${dayBefore(Math.max(0, days - 1), at)} TO ${beijingDay(at)}] sort_date:y`;
}
class CollectionRequestError extends Error {
  constructor(message, retryable = false) {
    super(message);
    this.retryable = retryable;
  }
}

export function collectionFailureLabel(error) {
  return error instanceof CollectionRequestError ? error.message : '文献采集失败';
}

export function collectionTopicStats(topic, result) {
  if (result.status === 'rejected') return { topic: topic.name, error: collectionFailureLabel(result.reason) };
  const { hitCount, papers, truncated, interrupted } = result.value;
  return { topic: topic.name, hitCount, count: papers.length, truncated,
    ...(interrupted ? { error: `后续分页中断：${interrupted}，已保留前面取得的 ${papers.length} 篇。` } : {}) };
}

async function readCollectionPage(url, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(25000), headers: { Accept: 'application/json' } });
  } catch {
    throw new CollectionRequestError('Europe PMC 连接失败或超时', true);
  }
  if (!response.ok) {
    const status = response.status;
    const label = Number.isInteger(status) && status >= 400 && status <= 599 ? `HTTP ${status}` : '异常状态';
    throw new CollectionRequestError(`Europe PMC 返回 ${label}`, status === 408 || status === 429 || (status >= 500 && status <= 599));
  }
  let data;
  try { data = await response.json(); }
  catch (error) {
    if (error instanceof SyntaxError) throw new CollectionRequestError('Europe PMC 响应格式无效');
    throw new CollectionRequestError('Europe PMC 响应读取失败或超时', true);
  }
  if (!data || data.errCode || !Array.isArray(data.resultList?.result)) throw new CollectionRequestError('Europe PMC 响应格式无效');
  return data;
}

export async function collectTopic(topic, { days = 30, maxPages = 2, pageSize = 25, at = new Date(), fetchImpl = fetch, onProgress = () => {},
  background = false,
  retryDelay = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  const delays = background ? [2000, 12000, 45000] : [1200];
  const records = [];
  let cursor = '*';
  const seenCursors = new Set([cursor]);
  let hitCount = null;
  let truncated = false;
  let interrupted = null;
  for (let page = 0; page < maxPages; page++) {
    const params = new URLSearchParams({ query: buildQuery(topic, days, at), format: 'json', resultType: 'core', pageSize: String(pageSize), cursorMark: cursor, sort_date: 'y' });
    const url = `${API_URL}?${params}`;
    let data;
    try {
      for (let attempt = 0; ; attempt++) {
        try { data = await readCollectionPage(url, fetchImpl); break; }
        catch (error) {
          if (!(error instanceof CollectionRequestError) || !error.retryable || attempt >= delays.length) throw error;
          await retryDelay(delays[attempt] * (1 + Math.random() * 0.25));
        }
      }
    } catch (error) {
      if (!records.length) throw error;
      interrupted = collectionFailureLabel(error);
      truncated = true;
      break;
    }
    const count = typeof data.hitCount === 'string' && /^\d+$/.test(data.hitCount) ? Number(data.hitCount) : data.hitCount;
    if (Number.isSafeInteger(count) && count >= 0) hitCount = count;
    const batch = data.resultList.result.map(r => normalizePaper(r, topic.id, new Date().toISOString()));
    records.push(...batch);
    onProgress({ topic: topic.name, page: page + 1, count: records.length });
    const next = data.nextCursorMark;
    if (hitCount !== null && records.length >= hitCount) break;
    const stalled = !batch.length || typeof next !== 'string' || !next.trim() || /[\p{Cc}]/u.test(next) || seenCursors.has(next);
    if (stalled) {
      if (hitCount === null) break;
      const message = 'Europe PMC 分页未推进，仍有未读取的命中记录';
      if (!records.length) throw new CollectionRequestError(message);
      interrupted = message;
      truncated = true;
      break;
    }
    seenCursors.add(next);
    cursor = next;
    if (page === maxPages - 1) truncated = true;
  }
  const accepted = topic.id === 'bioai' ? records.filter(paper => paper.topics.includes(topic.id)) : records;
  return { papers: mergePapers([], accepted), hitCount, truncated, query: buildQuery(topic, days, at), ...(interrupted ? { interrupted } : {}) };
}
export function chooseReportPapers(papers, selectedIds, { days = 7, at = new Date(), limit = 10 } = {}) {
  const start = dayBefore(Math.max(0, days - 1), at);
  const end = beijingDay(at);
  return papers.filter(p => selectedIds.includes(p.id) && !isRetracted(p) && p.publishedAt && p.publishedAt >= start && p.publishedAt <= end).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
}
function markdownText(value) { return String(value || '').replace(/[\[\]<>]/g, '').replace(/\r?\n/g, ' '); }
function markdownHtmlText(value) { return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
export function paperStatusLabel(paper) {
  if (isRetracted(paper)) return '撤稿相关';
  if (paper.isPreprint) return '预印本 · 同行评审前';
  if (paper.status === '期刊记录 · 待核验' || paper.status === '期刊记录') return '期刊记录';
  return '文献记录';
}
function appendCollectionMarkdown(lines, source) {
  if (!source) return;
  const failed = Array.isArray(source.failedTopics) ? source.failedTopics.filter(topic => typeof topic === 'string').slice(0, 20) : [];
  const status = source.status === 'partial' || failed.length ? `部分方向未更新${failed.length ? '：' + failed.map(markdownText).join('、') : ''}` : source.status === 'complete' ? '各方向已更新' : '完整性未记录';
  lines.push(`本期采集：${status}`, `触发方式：${collectionSourceLabel(source)}`);
  if (validWorkflowRunUrl(source.runUrl)) lines.push(`本期采集运行：${source.runUrl}`);
  lines.push('');
}
function appendInterpretationMarkdown(lines, item) {
  lines.push('### 基于摘要的中文解读', '');
  const fields = [['question', '研究问题'], ['methods', '研究方法'], ['findings', '主要结果']];
  const claims = [...fields.filter(([key]) => item[key]).map(([key, label]) => [label, item[key]]), ...item.limitations.map((claim, i) => [`摘要提到的局限 ${i + 1}`, claim])];
  for (const [label, claim] of claims) {
    const source = claim.source === 'title' ? '原文题名' : '原文摘要';
    lines.push(`**${label}**：${markdownHtmlText(claim.text)}`, '', `原文依据（${source}）：`, ...markdownHtmlText(claim.evidence).split(/\r?\n/).map(line => `> ${line}`), '');
  }
  lines.push(`模型：${markdownText(item.model || '记录未注明')} · 生成时间：${markdownText(item.createdAt || '记录未注明')}`, '');
}
export function knownRetraction(paper, currentPapers = []) {
  if (isRetracted(paper)) return paper;
  const doi = cleanDoi(paper.doi);
  return currentPapers.find(current => isRetracted(current) && (current.id === paper.id
    || (doi && cleanDoi(current.doi) === doi)
    || (paper.pmid && current.pmid && paper.pmid === current.pmid))) || null;
}
export function reportMarkdown(report, catalog = {}, currentPapers = []) {
  const isPublic = report.kind === 'public_daily';
  const lines = [`# 生研观察 · ${report.date} ${isPublic ? '公共文献简报' : '日报'}`, '', `生成时间：${new Date(report.createdAt).toISOString()}（UTC）`, `数据：${reportCollectionLabel(report)}`, `覆盖：${report.windowStart} 至 ${report.date} 发表、${isPublic ? '按主题覆盖与发表日期规则自动整理' : '由使用者手动精选'}的文献（最多 10 条）`, ...(isPublic ? ['从当前文献库按研究方向整理，优先收录近期发表的论文。'] : []), ''];
  if (isPublic) appendCollectionMarkdown(lines, report.sourceCollection);
  report.papers.forEach((p, i) => {
    const { hasAbstract, bilingual, cited, translation: t, interpretation } = readingAvailability(p, catalog);
    const translatedTitle = t?.titleZh.trim();
    const pmcid = paperPmcid(p);
    const retraction = knownRetraction(p, currentPapers);
    lines.push(`## ${i + 1}. ${markdownText(translatedTitle || p.title)}`, '');
    if (translatedTitle) lines.push(`**English title**: ${markdownText(p.title)}`, '');
    else if (hasAbstract) lines.push('**中文对照：待翻译**', '');
    lines.push(`- 出处：${markdownText(p.journal)} · ${p.publishedAt || '日期未知'}`, `- 作者：${markdownText(p.authors)}`,
      `- 类型／状态：${p.type}／${paperStatusLabel(p)}`, `- 阅读范围：${hasAbstract ? '仅摘要' : '仅题录'}`,
      `- DOI：${p.doi || '接口未提供'}`, `- PMID：${p.pmid || '不适用／未提供'}`);
    if (pmcid) lines.push(`- PMCID：${pmcid}`);
    lines.push(`- 原文：${p.url}`, '');
    for (const item of publicationNotice(p)?.items || []) {
      lines.push(`**${item.label}** [${item.action}](${item.url})`, '');
    }
    if (t?.sourceNote) lines.push(`**原文来源提示：${markdownText(t.sourceNote)}**`, '');
    if (bilingual) lines.push(`**中文摘要（辅助译文）**\n\n${t.abstractZh}`, '');
    else if (hasAbstract) lines.push('中文摘要：待翻译。', '');
    lines.push(hasAbstract ? `**原文摘要**\n\n${p.abstract}` : '摘要暂缺，可查看原文。', '');
    if (retraction) lines.push(`**撤稿相关提醒** 可打开原文查看公告：${retraction.url}`, '');
    if (cited) appendInterpretationMarkdown(lines, interpretation);
  });
  if (!report.papers.length) lines.push(isPublic ? '本期没有符合规则的自动整理文献。' : '本期没有符合条件的人工精选文献。');
  return lines.join('\n');
}
