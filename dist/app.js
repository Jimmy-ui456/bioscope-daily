import { evidenceField, discussion } from './catalog-names.js?v=0.2.204';
import { createJournalBadges } from './journal-badges.js?v=0.2.204';
import nlmInfo from './catalog-nlm-info.js?v=0.2.204';
import { createTopicSearch } from './topic-results.js?v=0.2.204';
import { retainPublicLibrary } from './public-fallback.js?v=0.2.204';
import { onPublishedSite, fetchReaderJson, startWebUpdates } from './web-updates.js?v=0.2.204';
import { CATALOGS, catalogSearchUrl } from './catalog-search.js?v=0.2.204';
import { journalIndex, appendReaderSource, loadReaderSources, saveReaderSources } from './reader-sources.js?v=0.2.204';
import { prepareBackupImport, sharedLibraryPapers } from './backup.js?v=0.2.204';
import { collectionHealth } from './health.js?v=0.2.204';
import { snapshotCoverage, snapshotDirections, snapshotTime } from './snapshot-coverage.js?v=0.2.204';
import { indexSharedRecords, sharedReportChanges } from './report-comparison.js?v=0.2.204';
import { createReaderTransferBlob, readReaderTransferFile, prepareReaderTransfer, checkReaderTransferStorage, persistReaderTransfer } from './reader-transfer.js?v=0.2.204';
import { collectionSourceLabel, validWorkflowRunUrl } from './collection-source.js?v=0.2.204';
import { evidenceContext } from './evidence.js?v=0.2.204';
import { readingHit, readingHitContext } from './reading-hit.js?v=0.2.204';
import { searchPreferences, catalogInterest, interestLabel, confirmedTerms, onlineTerms, searchScores } from './search-interests.js?v=0.2.204';
import { reportLocation, sharedReportLocation } from './report-navigation.js?v=0.2.204';
import { incomingPaperNavigation, resolveSharedPaper, pendingSharedPaper, sharedPaperLocation, consumePaperLocation, pmcCompanion, recordLinks } from './paper-navigation.js?v=0.2.204';
import { fetchSharedLibrary, planSharedRefresh } from './shared-refresh.js?v=0.2.204';
import { archivedSinceCheckpoint, compareCheckpoint, makeCheckpoint, readCheckpoint, saveCheckpoint } from './library-checkpoint.js?v=0.2.204';
import { manualCollectionOutcome } from './manual-collection.js?v=0.2.204';
import { indexPaperReferences, togglePaperReference } from './paper-references.js?v=0.2.204';
import { indexEarlierPapers, parseEarlierPapers, savedPaperSignals } from './earlier-papers.js?v=0.2.204';
import { ONLINE_LIMIT, ONLINE_SAVE_LIMIT, ONLINE_SOURCES, ONLINE_TEXT_LIMIT, onlineDraftFromReader, onlineRequest, fetchOnlineCitations, onlineCitation } from './online-search.js?v=0.2.204';
import { RECOMMENDATION_VOTE_LIMIT, RECOMMENDATION_PAGE_SIZE, recommendationFeed, firstPageImpact, recommendationId, excludedRecommendationIds, changeRecommendationVote, pmcVoteView } from './recommendations.js?v=0.2.204';
import { LOCAL_TOPIC_LIMIT, localTopicSnapshot, restoreLocalTopics, localTopicMatches, localTopicTerms, localTopicHighlights, localTopicPreview, localTopicOnlineChoices } from './local-topics.js?v=0.2.204';
import { createComparison } from './comparison.js?v=0.2.204';
import { comparisonBookmark, comparisonBookmarks, comparisonCitations, comparisonRows } from './compare-selection.js?v=0.2.204';
import { readingShortlist, SHORTLIST_DAYS, SHORTLIST_LIMIT } from './shortlist.js?v=0.2.204';
import { catalogCrossref, catalogHistoryView } from './catalog-supplement.js?v=0.2.204';
import { DISCOVERY_SOURCES, DISCOVERY_TOPICS, discoveryView, discoveryIdResults } from './discovery.js?v=0.2.204';
import { CROSSREF_RECORD_LIMIT, CROSSREF_ROWS, crossrefSupplementView } from './crossref-supplement.js?v=0.2.204';
import { reportRis } from './report-ris.js?v=0.2.204';
import { createJournalBrowser, journalCoverage, nlmJournals } from './journal-directory.js?v=0.2.204';
import volumeInfo from './catalog-volume-info.js?v=0.2.204';
import { volumeLibrary, readVolume, deferCatalogVolumes } from './catalog-volumes.js?v=0.2.204';
import { catalogBatches, catalogFile } from './catalog-export.js?v=0.2.204';
import { alternativeVersion, pairedPreprints, versionFor } from './catalog-versions.js?v=0.2.204';
import { prepareCatalogArrivals, recentCatalogMatches, resumeCatalogArrivals, catalogFiltersLabel, catalogSavedPanel, catalogWatchStore, tracksArrivals } from './catalog-saved.js?v=0.2.204';
import { preparePublicArchive, publicArchiveNotice } from './public-archive.js?v=0.2.204';
import { readLocalReaderState, persistLocalRecovery, persistReaderPresets, persistReadMarks, persistOnlineCitations, persistRecommendationVotes, persistLocalTopics, persistPaperReferences, readerPresetSnapshot, READER_PRESET_LIMITS, READER_DEFAULTS as readerDefaults } from './local-state.js?v=0.2.204';
import { READ_MARK_LIMIT, readMarkFor, indexReadMarks, matchingReadMarks, filterByReadProgress } from './read-progress.js?v=0.2.204';
import { paperKind, journalName, filterReadingPapers, readingBasePapers, bilingualTabCount, incompleteTranslations, createSearchInputController, papersForDownloadRanking, readingSearchResults, suggestAndSearch, discoveryDay } from './reader.js?v=0.2.204';
import { focusSnapshot, restoreFocus, applyNavigationState, waitForControlRelease, trapFocus, focusNewResults, shouldFocusSearchShortcut } from './accessibility.js?v=0.2.204';
import { withBioAITopic } from './bio-ai.js?v=0.2.204';
import { productName, shortFormExpansion } from './search-terms.js?v=0.2.204';
import { canReopenAbstract, createAbstractReader } from './catalog-abstract.js?v=0.2.204';
import historyEdition from './history-info.js?v=0.2.204';
import { historyPanel } from './history-panel.js?v=0.2.204';
import { createBookmarkExport } from './bookmark-export.js?v=0.2.204';
import { emptyReaderLookup, suggestHistory } from './history-search.js?v=0.2.204';
import { canFindSimilar, similarTitleIndex } from './catalog-similar.js?v=0.2.204';
import { catalogAccess, catalogFromHash, catalogDefaults, catalogCitation, catalogWithdrawal, catalogIndex, catalogRanking, catalogSearch, personalCatalogScope, savedCatalogScope, catalogSources, decodeCatalog, decodeCatalogExtension, decodeBylines, needsBylines, readablePapers, readableCatchup } from './library-catalog.js?v=0.2.204';
import { noticeMarkup } from './publication-notices.js?v=0.2.204';
import { TOPICS, paperPmcid, publicationNotice, holdFromRecommendations, verifiedAbstractPmid, APP_VERSION, collectTopic, beijingDay, dayBefore, chooseReportPapers, reportMarkdown, paperCollectionLabel, reportCollectionLabel, knownRetraction, isRetracted, paperStatusLabel } from './core.js?v=0.2.204';

import { translationCatalogItems, attachEnrichment, readingAvailability, metricGroup, metricLabel, metricCoverageLabel, metricFetchedAtLabel, rankDownloads, validateDownloadMetric, rankableDownloadMetric, downloadRefreshLabel, downloadRefreshSummaryLabel } from './enrichment.js?v=0.2.204';

const $ = (s, root = document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const storageKey = 'bioscope.v1.';
function read(key, fallback) { try { return JSON.parse(localStorage.getItem(storageKey + key)) ?? fallback; } catch { return fallback; } }


const localState = readLocalReaderState({ getItem: key => localStorage.getItem(key) }, storageKey);
const protectedStorageKeys = new Set(localState.protectedKeys);
const paperReferenceRaw = { bookmarks: localState.rawRecords.bookmarks ?? null, selected: localState.rawRecords.selected ?? null };
const browserStorage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value), removeItem: key => localStorage.removeItem(key) };
let readerSources = loadReaderSources(browserStorage, storageKey + 'readerSources');
const interests = searchPreferences(browserStorage, storageKey + 'searchInterests');
let pendingSearch = false, pendingDiscovery = null, scopeSearch = null;
let checkpoint = readCheckpoint(browserStorage), checkpointUndo, changeCache;
let readerPresets = localState.readerPresets;
let readerPresetRaw = localState.rawRecords.readerPresets ?? null;
let readMarks = localState.readMarks;
let readMarksRaw = localState.rawRecords.readMarks ?? null;
let readMarksIndex = indexReadMarks(readMarks);
let readerPresetName = '';
let readerPresetId = readerPresets[0]?.id ?? '';
let composingPresetName = false;
let composingSearch = false;
let pendingReadingRender = false;
let onlineCitations = localState.onlineCitations;
let onlineCitationsRaw = localState.rawRecords.onlineCitations ?? null;
let readerReturnContext = null;
let recommendationVotes = localState.recommendationVotes;
let recommendationTopicsOnly = false;
let recommendationBilingual = false;
let quickReading = false, shortlistUndo = null;
let recommendationProgress = 'unread';
let recommendationVotesRaw = localState.rawRecords.recommendationVotes ?? null;
let localTopics = localState.localTopics, localTopicsRaw = localState.rawRecords.localTopics ?? null;
let topicDraft = { id: null, name: '', phrases: '' };
let viewedLocalTopic = null, localTopicPage = 1, personalTopicMode = 'manage';
const online = { fields: {}, provider: 'europepmc', items: [], hitCount: null, status: 'idle', message: '', request: null, submittedUrl: null };
const lastOnlineRequestAt = new Map();
const onlineFields = [['terms', '关键词'], ['title', '题名'], ['author', '作者'], ['journal', '期刊'], ['doi', '完整 DOI'],
  ['from', '最早发表日', 'date'], ['to', '最晚发表日', 'date']];
let readerTransferPreview = null, readerTransferMessage = '', readerTransferRequest = 0;
let localRecoveryMessage = '';
function write(key, value) {
  if (protectedStorageKeys.has(key)) { toast('该本机记录需要核对，原始内容尚未覆盖；请先处理页面上的本机数据恢复提示，本次改动仅保留在当前页面。'); return false; }
  try { localStorage.setItem(storageKey + key, JSON.stringify(value)); return true; }
  catch { toast('浏览器存储空间不足或未允许保存，本次内容仅保留在当前页面。'); return false; }
}
const settings = localState.settings;
const cache = localState.cache;
const readerFilters = localState.readerFilters;
const state = { view: 'overview', checkpointScope: '', topic: 'all', filter: 'all', search: '', page: 1, readerFilters, filtersOpen: Object.keys(readerDefaults).some(key => readerFilters[key] !== readerDefaults[key]), papers: cache?.papers?.map(withBioAITopic) || [], origin: cache?.origin || 'sample', containsImported: cache?.containsImported === true, updatedAt: cache?.updatedAt || null, bookmarks: localState.bookmarks, selected: localState.selected, reports: localState.reports, reportId: null, busy: false, progress: '', error: '', settings, stats: cache?.stats || [] };
let sample = null;
let publicReports = [];
let publicArchive = { reports: [], status: 'unavailable', skipped: 0 };
let publicArchiveBusy = false;
function allReports() { return [...publicReports, ...state.reports]; }
let translations = {};
let earlierPapers = null, earlierStatus = 'idle', earlierIndex = null;
let earlierRequest = 0;
const citationSources = { ...ONLINE_SOURCES, ...DISCOVERY_SOURCES, doaj: 'DOAJ' };
let earlierReturn = null, discoveryReturn = null;
let scopePreviewOpen = false;
let readerTitleFirst = false;
let translationStatus = 'idle', readerReady = false;
let libraryMeta = null;
let displayMode = localState.displayMode;
let downloadGroup = '';
let backendStatus = null;
let sharedAvailable = false;
let sharedSnapshotStatus = 'unavailable';
let sharedRefreshJob = null;
const appliedPublicLists = new WeakSet();
const publishedWeb = onPublishedSite(window);
let publicCopySaved = false;
async function getSharedSnapshot(previous) {
  const incoming = await fetchSharedLibrary(previous);
  if (!publishedWeb || (previous && (!incoming || incoming === previous))) return { library: incoming };
  let storage;
  try { storage = window.indexedDB; } catch {}
  const result = await retainPublicLibrary(incoming, storage);
  publicCopySaved = result.stored;
  return result;
}
let samplePinned = false;
let runtimeRefreshBusy = false;
// Cache source markup; DOM serialization normalizes SVG tags and would repeat live announcements.
const healthMarkupByNode = new WeakMap();
const coverageMarkupByNode = new WeakMap();
const sharedRecordIndexes = new WeakMap();
let toastTimer;
const navigationMedia = window.matchMedia('(max-width: 760px)');
let mobileMenuOpen = false;
let dialogPaper = null, dialogResultIndex = null;
let dialogRecommendationOpener = false, dialogRecommendationIndex = null;
let dialogReturnFocus = null;
let dialogPaperId = null;
let dialogReadOnly = false;
let paperLinkStatus = null;
let pendingPaperRequest = null;
const INITIAL_LIBRARY_ERROR = '文献数据载入失败。可点击更新文献重试。';

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  flame: '<path d="M13 3c1 5-3 5-1 9 1-2 3-3 4-3 3 4 4 6 3 9-1 3-4 4-7 4S5 20 5 16c0-4 5-7 5-11 0-1 0-2 1-3z"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>',
  settings: '<path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  arrow: '<path d="M4 12h16m-5-5 5 5-5 5"/>',
  external: '<path d="M14 3h7v7m0-7L10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  leaf: '<path d="M20 3C9 2 2 7 4 15c2 8 16 7 16-12zM5 19 15 8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  book: '<path d="M12 5v16M3 3c4-1 7 0 9 2 2-2 5-3 9-2v16c-4-1-7 0-9 2-2-2-5-3-9-2z"/>',
  filter: '<path d="M4 5h16l-6 7v7l-4 2v-9z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',
  inbox: '<path d="M5 4h14l3 11v5H2v-5zM2 15h6l1 3h6l1-3h6"/>',
  network: '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="m7 7 4 9M17 7l-4 9M7 6h10"/>',
  printer: '<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/>'
};
function icon(name, size = 16, cls = '') { return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.file}</svg>`; }
function topicOf(id) { return TOPICS.find(t => t.id === id) || TOPICS[0]; }
function shortDate(value) { return value ? value.replaceAll('-', '.') : '日期未提供'; }
function originLabel() { return state.containsImported ? '含个人导入的文献库' : state.origin === 'sample' ? '文献样本' : '已发布文献库'; }
function activePapers(papers = state.papers) { return papers.filter(p => p.topics.some(t => state.settings.topics.includes(t))); }
function topicTag(id) { const t = topicOf(id); return `<span class="tag ${t.color}">${t.name}</span>`; }
function toast(message) {
  const dialog = $('#paper-dialog');
  const node = dialog?.open ? $('#dialog-status', dialog) : $('#toast');
  if (!node) return;
  if (dialog?.open) { $('#toast').textContent = ''; $('#toast').classList.remove('show'); }
  node.textContent = message; node.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.classList.remove('show'); if (node.id === 'dialog-status') node.textContent = ''; }, 4500);
}
function cacheValue() { return { papers: state.papers, origin: state.origin, containsImported: state.containsImported === true, updatedAt: state.updatedAt, stats: state.stats }; }
function cacheActive() { return write('cache', cacheValue()); }
function translationNotice() {
  if (!['failed', 'retrying'].includes(translationStatus) || ['settings', 'online'].includes(state.view)) return '';
  const retrying = translationStatus === 'retrying';
  return `<div class="reading-status reading-status-title" role="status">
    <strong>补充译文未能加载。原文和已载入的译文仍可阅读。</strong>
    <button class="button small" data-action="retry-translations" aria-disabled="${retrying}">${retrying ? '正在重试…' : '重新加载译文'}</button></div>`;
}
function localRecoveryMarkup() {
  if (!protectedStorageKeys.size) return '';
  const issues = localState.issues.filter(issue => protectedStorageKeys.has(issue.key));
  const labels = { settings: '监控设置', cache: '文献缓存', readerFilters: '阅读筛选', readerPresets: '搜索预设', onlineCitations: '在线收藏', recommendationVotes: '推荐偏好', localTopics: '本机关注主题', readMarks: '已读标记', bookmarks: '收藏', selected: '精选', reports: '个人简报', displayMode: '中英显示' };
  return '<section class="report-warning" role="status" aria-live="polite" aria-label="本机数据恢复提示"><strong>部分本机数据需要核对</strong><p>已恢复可读内容，异常原始记录尚未覆盖。建议先导出原始副本，再用恢复后的内容继续保存。从恢复提示出现起，相关修改只保留在当前页面。</p><details><summary>查看恢复情况</summary><ul>' + issues.map(issue => '<li><strong>' + esc(labels[issue.key] || '本机记录') + '：</strong>' + esc(issue.message) + '</li>').join('') + '</ul></details>' + (localRecoveryMessage ? '<p>' + esc(localRecoveryMessage) + '</p>' : '') + '<div class="settings-buttons"><button class="button small" data-action="export-local-recovery">导出原始副本</button><button class="button small" data-action="resume-local-storage">用恢复内容替换异常记录</button></div></section>';
}


function manualCollectionOnly() { return typeof backendStatus?.modelConfigured !== 'boolean' && libraryMeta?.automation?.collectionSource?.trigger === 'workflow_dispatch' && libraryMeta.automation.modelConfigured === false && libraryMeta.automation.modelRunLimit !== 1; }
function automaticModelPaused() { return typeof backendStatus?.modelConfigured !== 'boolean' && libraryMeta?.automation?.modelStatus === 'automatic_paused'; }
function matchedText(text, field, hit, compact = false) {
  const context = hit?.source === field && readingHitContext(text, hit, compact);
  if (!context) return esc(text);
  const { before, match, after, truncatedBefore, truncatedAfter } = context;
  return `${truncatedBefore ? '…' : ''}${esc(before)}<mark class="reading-hit">${esc(match)}</mark>${esc(after)}${truncatedAfter ? '…' : ''}`;
}
function paperHeading(p, reading = readingAvailability(p, translations), hit) {
  const titleZh = reading.translation?.titleZh.trim();
  const original = matchedText(p.title, 'title', hit);
  return displayMode === 'bilingual' && titleZh ? '<span class="zh-title" lang="zh-CN">' + matchedText(titleZh, 'titleZh', hit) + '</span><span class="en-title" lang="en">' + original + '</span>' : '<span lang="en">' + original + '</span>';
}
function readMarkButton(paper, detail = false) {
  const mark = readMarkFor(paper);
  if (!mark) return '';
  const isRead = Boolean(matchingReadMarks(readMarksIndex, mark).size);
  const label = isRead ? '取消已读' : '标为已读';
  return `<button class="${detail ? 'button' : 'paper-action'}${isRead ? ' on' : ''}" data-action="toggle-read" data-read-mark="${esc(JSON.stringify(mark))}" aria-label="${label}：${esc(paper.title)}">${icon('book', 13)}${label}</button>`;
}
function paperAbstract(p, reading, compact = false, hit) {
  const t = reading.translation;
  const sourceHint = t?.sourceNote ? '<p class="source-note" lang="zh-CN"><strong>原文来源提示：</strong>' + esc(t.sourceNote) + '</p>' : '';
  if (!reading.hasAbstract) return sourceHint;
  const cls = field => compact && hit?.source === field ? 'match-context' : '';
  const original = matchedText(p.abstract, 'abstract', hit, compact);
  if (displayMode === 'en' || !reading.bilingual) return sourceHint + '<p class="' + (compact ? 'paper-abstract ' + cls('abstract') : 'original-abstract') + '" lang="en">' + original + '</p>';
  return sourceHint + `<div class="bilingual-abstract ${compact ? 'compact' : ''}">
    <section><span class="language-label">中文 · 辅助译文</span><p class="${cls('abstractZh')}" lang="zh-CN">${matchedText(t.abstractZh, 'abstractZh', hit, compact)}</p></section>
    <section><span class="language-label">ENGLISH · 原文摘要</span><p class="${cls('abstract')}" lang="en">${original}</p></section></div>`;
}
function evidenceBlock(paper, claim, expanded = false) {
  const context = evidenceContext(paper, claim);
  if (!context) return '';
  const label = '查看原文依据 · ' + (context.source === 'title' ? '原文题名' : '原文摘要');
  const quote = '<blockquote lang="en">' + (context.truncatedBefore ? '…' : '') + esc(context.before) + '<mark>' + esc(context.match) + '</mark>' + esc(context.after) + (context.truncatedAfter ? '…' : '') + '</blockquote>';
  return expanded ? '<div class="evidence-context"><span class="help">' + label + '</span>' + quote + '</div>' : '<details><summary>' + label + '</summary>' + quote + '</details>';
}
function interpretationBlock(p, reading, { report = false } = {}) {
  if (!reading.hasAbstract) return '';
  const t = reading.interpretation;
  if (!reading.cited) return '';
  const fields = [['question', '研究问题'], ['methods', '研究方法'], ['findings', '主要结果']];
  const rows = fields.filter(([key]) => t[key]).map(([key, label]) => '<div class="interpretation-row"><strong>' + label + '</strong><p>' + esc(t[key].text) + '</p>' + evidenceBlock(p, t[key], report) + '</div>').join('');
  const limitations = t.limitations.length ? '<div class="interpretation-row"><strong>摘要提到的局限</strong>' + t.limitations.map(item => '<p>' + esc(item.text) + '</p>' + evidenceBlock(p, item, report)).join('') + '</div>' : '';
  const generatedAt = t.createdAt ? esc(formatReaderTime(t.createdAt)) + '（北京）' : '记录未注明';
  return '<section class="interpretation"><h3>自动中文解读 <span class="tag warn">基于摘要</span></h3>' + rows + limitations + '<div class="help">模型：' + esc(t.model || '记录未注明') + ' · 生成：' + generatedAt + '</div></section>';
}

const views = {
  library: { name: '文献总库', en: 'LITERATURE SEARCH', subtitle: '合并检索近期、往期、补充来源和历史文献。' },
  recommendations: { name: '为你推荐', en: 'FOR YOU', subtitle: '根据近期检索、关注主题和阅读反馈排序。' },
  online: { name: '在线检索', en: 'ONLINE SEARCH', subtitle: '选择 Europe PMC、PubMed、PLOS、OpenAIRE、Crossref 或 DataCite 检索题录。' },
  overview: { name: '研究雷达', en: 'YOUR RESEARCH, IN FOCUS', subtitle: '从海量文献里，发现与你的研究有关的新线索。' },
  earlier: { name: '往期文献', en: 'EARLIER PAPERS', subtitle: '查阅已移出当前库的公开记录。每篇都标明最后一次收录它的快照日期。' },
  hot: { name: '文献下载量', en: 'PUBLISHER DOWNLOADS', subtitle: '按原出版平台的真实下载量，观察文献的使用情况。' },
  daily: { name: '每日简报', en: 'THE DAILY EDITION', subtitle: '浏览按主题整理的每日文献，也可生成自己的简报。' },
  bookmarks: { name: '我的收藏', en: 'YOUR READING SHELF', subtitle: '值得细读的研究，留在你的书架上。' },
  topics: { name: '研究主题', en: 'FOLLOW YOUR CURIOSITY', subtitle: '从研究方向出发，建立自己的文献视野。' },
  sources: { name: '信源管理', en: 'TRACE EVERY FINDING', subtitle: '每一条研究，都应该能回到它的出处。' },
  settings: { name: '监控设置', en: 'MAKE IT YOURS', subtitle: '调整研究方向与采集范围，让信息与你相关。' }
};
function bookmarkCount() {
  const resolve = paperReferenceLookup('bookmarks');
  const pending = state.bookmarks.filter(ref => !resolve(ref)).length;
  return boundPaperIds('bookmarks').size + pending + onlineCitations.length;
}
function bookmarkNavLabel(count) { return count ? `我的收藏，${count} 条收藏记录` : '我的收藏'; }
function updateBookmarkNav() {
  const button = $('#primary-navigation [data-view="bookmarks"]');
  if (!button) return;
  const count = bookmarkCount();
  const badge = button.querySelector('.nav-count');
  button.setAttribute('aria-label', bookmarkNavLabel(count));
  badge.textContent = count || '';
  badge.hidden = !count;
}
function navItem(view, name, symbol, count, label) { return `<button class="nav-link ${state.view === view ? 'active' : ''}" data-view="${view}" ${label ? `aria-label="${label}"` : ''} ${state.view === view ? 'aria-current="page"' : ''}>${icon(symbol, 17)}<span>${name}</span>${count != null ? `<span class="nav-count"${count === 0 ? ' hidden' : ''}>${count || ''}</span>` : ''}</button>`; }
function personalTopicsNav() {
  const items = localTopics.map(topic => {
    const current = personalTopicMode === 'results' && topic.id === viewedLocalTopic;
    return `<button type="button" class="personal-link" data-action="open-personal-topic" data-local-topic="${esc(topic.id)}"
      aria-current="${current ? 'page' : 'false'}" title="${esc(topic.name)}"><span aria-hidden="true" class="personal-dot"></span>
      <span class="personal-name">${esc(topic.name)}</span>${topic.enabled ? '' : '<small>已停用</small>'}</button>`;
  }).join('');
  return `<section class="personal-nav" aria-label="我的主题">
    <button type="button" class="personal-create" data-action="new-personal-topic"><span aria-hidden="true">＋</span>自定义主题</button>
    ${items ? `<div class="personal-links">${items}</div>` : ''}
  </section>`;
}
function sidebar() {
  const savedCount = bookmarkCount();
  return `<div class="mobile-shade" data-action="close-menu" aria-hidden="true"></div><aside id="primary-navigation" class="sidebar" aria-label="主要导航"><button class="icon-button sidebar-close" data-action="close-menu" aria-label="关闭导航">${icon('close', 20)}</button><a href="./#overview" class="brand" data-view="overview" aria-label="生研观察首页"><img src="./icon.svg" alt=""><div><div class="brand-name">生研观察</div><div class="brand-sub">BIOSCOPE DAILY</div></div></a><div class="sidebar-label">DISCOVER / 发现</div><nav>${navItem('overview', '研究雷达', 'grid')}${navItem('library', '文献总库', 'book')}${navItem('recommendations', '为你推荐', 'layers')}${navItem('online', '在线检索', 'search')}${navItem('hot', '文献下载量', 'download')}${navItem('daily', '每日简报', 'file', allReports().length || undefined)}${navItem('bookmarks', '我的收藏', 'bookmark', savedCount, bookmarkNavLabel(savedCount))}</nav><div class="sidebar-label">RESEARCH / 研究方向</div><div class="sidebar-topics">${TOPICS.map(t => `<button class="topic-nav" data-topic="${t.id}" aria-current="${state.view === 'overview' && state.topic === t.id}"><span class="dot ${t.color}"></span>${t.name}</button>`).join('')}</div>${personalTopicsNav()}<div class="sidebar-label">WORKSPACE / 工作台</div><nav>${navItem('topics', '研究主题', 'layers')}${navItem('sources', '信源管理', 'globe')}${navItem('settings', '监控设置', 'settings')}</nav><div class="sidebar-bottom"><div class="local-note"><strong>${icon('leaf', 13)} 为好奇心留一点时间</strong><p>记录证据，保留疑问。<br>让每天的阅读，都更接近研究本身。</p></div><div class="user-row"><span class="user-avatar">研</span><div>个人科研工作台</div><span>V${APP_VERSION}</span></div></div></aside>`;
}
function masthead() {
  const v = personalTopicMode === 'results' ? { name: '我的主题', en: 'MY TOPICS', subtitle: '按你保存的关键词查找文献。' }
    : personalTopicMode === 'editor' ? { name: topicDraft.id ? '编辑主题' : '自定义主题', en: 'MY TOPICS', subtitle: '主题只保存在当前浏览器，不改变公共研究方向。' }
    : views[state.view];
  const today = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
  const week = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', weekday: 'long' }).format(new Date());
  return `<header class="masthead"><div><div class="eyebrow"><span class="line"></span>${v.en}</div><h1>${v.name}${state.view === 'overview' ? '<span style="color:#a9b69b;font-weight:400">.</span>' : ''}</h1><p>${v.subtitle}</p></div><div class="masthead-date"><strong>${today}</strong><span>${week} <i>·</i> ${state.view === 'earlier' ? '往期公开记录' : originLabel()}</span></div></header>`;
}
function hero() { return `<section class="hero"><div class="hero-text"><div class="hero-kicker"><span></span> CURATED BY YOU. GROUNDED IN SCIENCE.</div><h2>把值得读的研究，<br>留给今天。</h2><p>跟踪生物科研进展，沉淀有价值的发现。<br>从一篇论文开始，看见下一步研究的可能。</p><div class="hero-actions"><button class="button primary" data-action="collect" ${state.busy ? 'disabled' : ''}>${icon('refresh', 13, state.busy ? 'spin' : '')}${state.busy ? '正在采集' : '更新文献'} ${icon('arrow', 12)}</button><button class="button quiet" data-view="daily">阅读每日简报 ${icon('arrow', 13)}</button></div></div><div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="orbit two"></div><div class="orbit three"></div><div class="art-core">β</div><div class="art-dot"></div><div class="art-dot d2"></div><div class="art-dot d3"></div><div class="art-cross">+</div><div class="art-label">FOLLOW THE SCIENCE</div></div></section>`; }
function metrics() {
  const papers = activePapers();
  const values = [
    { label: '近期收录', n: papers.length, unit: '条', caption: state.containsImported ? '含个人导入，来源请核对' : state.origin === 'sample' ? '已验证的真实文献样本' : '近期记录 · 总库另计', icon: 'book' },
    { label: '人工精选', n: papers.filter(p => boundPaperIds('selected').has(p.id)).length, unit: '篇', caption: '由你判断研究的阅读价值', icon: 'check' },
    { label: '追踪主题', n: state.settings.topics.length, unit: '个', caption: '围绕你的研究兴趣', icon: 'layers' },
    { label: '可读摘要', n: papers.filter(p => p.abstract).length, unit: '篇', caption: '保留原文 · 方便追溯', icon: 'file' }
  ];
  return `<section class="metrics" aria-label="文献库概况">${values.map(v => `<div class="metric"><div><div class="metric-name">${v.label}</div><div class="metric-value">${v.n}<small>${v.unit}</small></div><div class="metric-caption">${v.caption}</div></div><span class="metric-symbol">${icon(v.icon, 15)}</span></div>`).join('')}</section>`;
}
function isEarlier(paper) { return earlierIndex?.byId.get(paper.id) === paper; }
function earlierLabel(paper) {
  return '往期记录 · ' + beijingDay(new Date(paper.lastSeenAt)) + ' 快照';
}
function visibleHit(paper, reading, terms) {
  if (!terms?.length) return null;
  if (displayMode === 'en') return readingHit(paper, null, terms) || readingHit(paper, reading.translation, terms);
  return readingHit(paper, reading.translation, terms);
}
function locateAction(paper, hit) {
  if (!hit) return '';
  if (displayMode === 'en' && hit.source.endsWith('Zh')) return ' · 命中辅助译文，切换中英对照可查看';
  if (!hit.source.startsWith('abstract')) return '';
  const source = hit.source === 'abstract' ? '原文摘要' : '辅助译文';
  return ` <button class="locate-hit" data-action="locate-hit" data-paper-id="${esc(paper.id)}">定位${source}片段 ${icon('arrow', 12)}</button>`;
}
function versionLink(paper) {
  const link = versionFor(paper);
  if (!link) return '';
  const label = link.isPreprint ? '关联期刊版' : '关联预印本';
  const href = 'https://doi.org/' + link.other.split('/').map(encodeURIComponent).join('/');
  return `<a class="catalog-version-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="${esc(link.proof)}">${label} ↗ <span>${esc(link.other)}</span></a>`;
}
function paperCard(p, recommendationReason, terms, extraAction = '') {
  const earlier = isEarlier(p);
  const discovered = state.readerFilters.dateBasis === 'discovered' ? discoveryDay(p) : null;
  const reading = readingAvailability(p, translations);
  const hit = visibleHit(p, reading, terms);
  const linkedAbstract = !earlier && !reading.hasAbstract && companionRecord(p)
    ? `<button class="paper-action pmc-preview" data-action="pmc-preview" data-paper-id="${esc(p.id)}">查看同编号记录的摘要 ${icon('arrow', 12)}</button>` : '';
  const select = earlier ? '' : `<button class="paper-action ${boundPaperIds('selected').has(p.id) ? 'on' : ''}" data-select="${esc(p.id)}" ${isRetracted(p) ? 'disabled' : ''} aria-pressed="${boundPaperIds('selected').has(p.id)}" aria-label="${boundPaperIds('selected').has(p.id) ? '取消精选' : '加入精选'}：${esc(p.title)}">${icon('check', 13)}${boundPaperIds('selected').has(p.id) ? '已精选' : '精选'}</button>`;
  const saved = boundPaperIds('bookmarks').has(p.id);
  const bookmark = shelfAliasControl(saved) || `<button class="paper-action ${saved ? 'on' : ''}" data-bookmark="${esc(p.id)}" aria-pressed="${saved}" aria-label="${saved ? '取消收藏' : '收藏'}：${esc(p.title)}">${icon('bookmark', 13)}</button>`;
  return `<article class="paper-card"><div class="paper-top"><div class="tags">${p.topics.filter((id, i) => i < 2 || id === state.topic).map(topicTag).join('')}<span class="tag ${p.isPreprint || isRetracted(p) ? 'warn' : 'outline'}">${esc(isRetracted(p) ? '撤稿相关' : p.type)}</span></div></div>${badges.line(p, paperCollectionLabel(p))}<button class="paper-title" data-paper="${esc(p.id)}">${paperHeading(p, reading, hit)}</button><p class="reading-availability">${reading.label}${earlier ? ' · ' + earlierLabel(p) : ''}${locateAction(p, hit)}${comparison.button(p)}</p>${noticeMarkup(publicationNotice(p), esc)}${linkedAbstract}${versionLink(p)}${paperAbstract(p, reading, true, hit)}${typeof recommendationReason === 'string' ? `<p class="reading-availability">${esc(recommendationReason)}</p>` : ''}${voteButtons(p)}<div class="paper-bottom"><div class="paper-meta"><span>发表 ${shortDate(p.publishedAt)}</span>${discovered ? `<span class="sep">/</span><span>发现 ${shortDate(discovered)}</span>` : ''}</div><div class="paper-actions">${extraAction}${readMarkButton(p)}${select}${bookmark}<button class="paper-action" data-paper="${esc(p.id)}" aria-label="查看论文详情">${icon('arrow', 14)}</button></div></div></article>`;
}
let indexedPapers = null, indexedEarlier = null, resolvePaperReference;
const boundReferenceLists = new Map();
function paperReferenceLookup(field) {
  if (indexedPapers !== state.papers || indexedEarlier !== earlierPapers) {
    indexedPapers = state.papers;
    indexedEarlier = earlierPapers;
    resolvePaperReference = indexPaperReferences(indexedPapers);
    earlierIndex = earlierPapers && indexEarlierPapers(indexedPapers, earlierPapers);
    boundReferenceLists.clear();
  }
  return field === 'bookmarks' && earlierIndex ? earlierIndex.resolve : resolvePaperReference;
}
function boundPaperIds(field) {
  const resolve = paperReferenceLookup(field), references = state[field];
  const previous = boundReferenceLists.get(field);
  if (previous?.references === references) return previous.ids;
  const ids = new Set(references.map(resolve).filter(id => id !== null));
  boundReferenceLists.set(field, { references, ids });
  return ids;
}
function browsingUnfollowedTopic() {
  return ['overview', 'earlier'].includes(state.view) && state.topic !== 'all' && !state.settings.topics.includes(state.topic);
}
function readerBasePapers(view = state.view) {
  const topics = browsingUnfollowedTopic() ? [state.topic] : state.settings.topics;
  const bookmarks = boundPaperIds('bookmarks');
  return readingBasePapers(state.papers, { view, topics, bookmarks, earlier: earlierIndex?.papers });
}
function readerResults(view = state.view) {
  const base = readerBasePapers(view);
  let papers = filterByReadProgress(filterReadingPapers(base, state.readerFilters), state.readerFilters.progress, readMarksIndex);
  if (view === 'overview' && state.checkpointScope) {
    const ids = currentChanges()?.[state.checkpointScope];
    papers = ids ? papers.filter(paper => ids.has(paper.id)) : [];
  }
  if (state.topic !== 'all') papers = papers.filter(p => p.topics.includes(state.topic));
  if (state.filter === 'translated') papers = papers.filter(p => readingAvailability(p, translations).bilingual);
  if (state.filter === 'cited') papers = papers.filter(p => readingAvailability(p, translations).cited);
  if (view !== 'earlier' && state.filter === 'selected') papers = papers.filter(p => boundPaperIds('selected').has(p.id));
  if (state.filter === 'preprint') papers = papers.filter(p => p.isPreprint);
  if (state.filter === 'research') papers = papers.filter(p => p.type === '期刊论文');
  const results = readingSearchResults(papers, state.search, translations, { suggestBilingual: true, locate: true,
    titleFirst: readerTitleFirst && view === state.view });
  if (view === 'overview' || view === 'earlier') results.papers = readablePapers(results.papers);
  const suggestion = results.papers.length || results.error || results.compound ? null : suggestAndSearch(papers, state.search, translations);
  // Only a text search can gain new matches from translated fields.
  const needsCatalog = (papers.length && results.matchedTerms) || state.filter === 'translated' || state.filter === 'cited';
  const incomplete = !results.error && needsCatalog && base.length
    ? incompleteTranslations(translationStatus, results.papers.length) : null;
  return { base, ...results, suggestion, incomplete };
}
function empty(title, copy, button = '') { return `<div class="empty"><div class="empty-icon">${icon('inbox', 30)}</div><h3>${title}</h3><p>${copy}</p>${button}</div>`; }
function tabs(base) {
  const count = bilingualTabCount(base, state.topic, translations);
  const badge = incompleteTranslations(translationStatus, count)?.count ?? count;
  return `<div class="tabs-row"><div class="tabs" role="group" aria-label="文献筛选">${[['all', '全部研究'], ['translated', '中英对照'], ['cited', '附原文引文'], ['selected', '人工精选'], ['research', '期刊论文'], ['preprint', '预印本']].filter(([id]) => state.view !== 'earlier' || id !== 'selected').map(([id, label]) => `<button class="tab ${state.filter === id ? 'active' : ''}" data-filter="${id}" aria-pressed="${state.filter === id}">${label}${id === 'translated' ? `<span class="reader-tab-count">${badge}</span>` : ''}</button>`).join('')}</div><label class="topic-selector" for="topic-filter"><span>方向</span><select id="topic-filter"><option value="all">全部方向</option>${TOPICS.map(t => `<option value="${t.id}" ${state.topic === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label></div>`;
}
function activeReaderLabels() {
  const filters = state.readerFilters;
  const labels = [];
  if (state.view === 'overview' && state.checkpointScope) labels.push(state.checkpointScope === 'added' ? '自上次记录后新收录' : '自上次记录后补齐摘要');
  if (filters.journal !== 'all') labels.push(filters.journal);
  if (filters.days) labels.push(`${filters.dateBasis === 'discovered' ? '发现' : '发表'} · ${filters.days === 1 ? '今天' : `最近 ${filters.days} 个日历日`}`);
  else if (filters.dateBasis === 'discovered') labels.push('按收录日期排序');
  if (filters.kind !== 'all') labels.push(({ article: '期刊研究论文', review: '综述', preprint: '预印本', other: '其他记录' })[filters.kind]);
  if (filters.abstract !== 'all') labels.push(filters.abstract === 'available' ? '有摘要' : '仅题录');
  if (filters.progress !== 'all') labels.push(filters.progress === 'read' ? '已读' : '待读');
  return labels;
}
function hasReaderConditions() { return activeReaderLabels().length || state.topic !== 'all' || state.filter !== 'all' || state.search.trim(); }
function readerScopeFiltered() {
  return activeReaderLabels().length > 0 || state.topic !== 'all' || state.filter !== 'all';
}
function readerLookup(results) {
  if (state.view !== 'overview' || !historyEdition || !state.search) return null;
  return emptyReaderLookup(state.search, { filtered: readerScopeFiltered(),
    hasMatches: results.papers.length > 0, error: results.error });
}
function readerLookupNotice(results) {
  const lookup = readerLookup(results);
  if (!lookup) return '';
  const label = lookup.within ? '历史快搜 · ' + esc(lookup.query) + ' + ' + esc(lookup.within) : '历史快搜';
  return `<span>${results.incomplete ? '' : '当前范围无匹配，'}回车查综合检索</span>
    <button type="button" class="reader-expand" data-action="reader-history-lookup">${label}</button>`;
}
function scopePreview(results) {
  if (state.view !== 'overview' || !state.search.trim() || results.error) return '';
  const toggle = `<button class="reader-expand" id="scope-preview-toggle" data-action="scope-preview" aria-expanded="${scopePreviewOpen}" aria-controls="scope-counts">${scopePreviewOpen ? '收起跨库结果' : '查看三库命中数'}</button>`;
  const filtered = readerScopeFiltered();
  const useCatalog = !results.papers.length && (productName(state.search) || !filtered);
  const label = useCatalog ? (results.incomplete ? '按回车查总库' : '近期没有匹配，按回车查总库') + (productName(state.search) ? '及英文别名' : '')
    : '带入当前检索词，打开综合检索';
  const quick = historyEdition && suggestHistory(state.search, { filtered, hasMatches: Boolean(results.papers.length) });
  const actions = quick
    ? `<button type="button" class="reader-expand" data-action="history-from-reader">历史快搜</button>
       <button type="button" class="reader-expand" data-action="catalog-from-reader">综合检索${useCatalog ? ' · 回车' : ''}</button>`
    : `<button class="reader-expand" data-action="catalog-from-reader">${label}</button>`;
  return `<div class="reader-scopes">${actions}${toggle}</div><div id="scope-counts" aria-live="polite" aria-atomic="true">${scopePreviewOpen ? scopeCounts(results) : ''}</div>`;
}
function discoveryDateNote() {
  const current = snapshotTime(libraryMeta?.fetchedAt);
  const day = current && beijingDay(current);
  if (!day || !discovery || discovery.through === day) return '';
  return `<p class="help" role="status">两库更新日期不同。当前库 ${day}，扩展来源 ${esc(discovery.through)}。速览本次只采用当前库。</p>`;
}
function scopeCounts(results) {
  function link(name, action, status, count) {
    if (status === 'failed') return `<button class="button small" data-action="preview-retry">${name}暂不可用 · 重试</button>`;
    if (status !== 'ready') return `<span>${name}读取中…</span>`;
    return `<button class="button small" data-action="${action}">${name} ${count} 条 ${icon('arrow', 12)}</button>`;
  }
  const previous = earlierStatus === 'ready' ? readerResults('earlier') : null;
  const earlier = previous?.incomplete?.count ?? previous?.papers.length;
  const topic = discoverySearchTopic();
  const extras = discoveryStatus === 'ready' ? discoveryMatches({ topic, query: state.search }).papers.length : null;
  return `<div class="scope-count-links"><strong>当前库 ${results.incomplete?.count ?? results.papers.length} 条</strong>
    ${link('往期', 'preview-earlier', earlierStatus, earlier)}
    ${link('扩展来源', 'preview-discovery', discoveryStatus, extras)}</div>
    ${discoveryStatus === 'ready' ? discoveryDateNote() : ''}
    <p class="reader-condition-text">往期沿用阅读筛选，排除当前库专属条件。扩展来源仅沿用检索词和所选方向。各库分开计数。</p>`;
}
function refreshScopeCounts() {
  refreshPersonalScopes();
  const panel = $('#scope-counts');
  if (!scopePreviewOpen || !panel || state.view !== 'overview') return;
  const action = panel.contains(document.activeElement) && document.activeElement.dataset.action;
  panel.innerHTML = scopeCounts(readerResults());
  if (action) (panel.querySelector('[data-action="' + action + '"]') || $('#scope-preview-toggle'))?.focus({ preventScroll: true });
}
function loadScopeCounts() {
  if (!['loading', 'ready'].includes(earlierStatus)) void loadEarlierPapers(false);
  if (!['loading', 'ready'].includes(discoveryStatus)) void loadDiscoveries();
  refreshScopeCounts();
}
function readerSummaryContent(results) {
  const { expansion, originalTerm } = results;
  const bilingual = expansion
    ? `<button class="reader-expand" data-action="search-bilingual" data-query="${esc(expansion.query)}">题名和摘要也查 ${esc(expansion.terms.join('、'))} <strong>多 ${expansion.extra} 篇</strong></button>`
    : originalTerm ? `<button class="reader-expand" data-action="search-bilingual" data-query="${esc(originalTerm)}">恢复原检索「${esc(originalTerm)}」</button>` : '';
  const conditions = [state.topic !== 'all' ? topicOf(state.topic).name : '', ({ translated: '中英对照', cited: '附原文引文', selected: '人工精选', research: '期刊论文', preprint: '预印本' })[state.filter] || '', ...activeReaderLabels(), state.search.trim() ? `搜索：${state.search.trim()}` : ''].filter(Boolean);
  const scope = state.view === 'earlier' ? '往期范围' : state.view === 'bookmarks' ? '当前站内收藏'
    : browsingUnfollowedTopic() ? '当前临时浏览方向' : '当前关注方向';
  const privacy = results.matchedTerms && results.papers.length ? '<span class="interest-hint">检索权重可在「为你推荐」调整</span>' : '';
  const titleOrder = results.matchedTerms && (results.papers.length > 1 || readerTitleFirst)
    ? `<button type="button" class="reader-expand" id="title-first" data-action="title-first" aria-pressed="${readerTitleFirst}"
        aria-controls="feed-list">题名命中且有摘要优先${readerTitleFirst ? `<strong>${results.titleFirstCount} 篇 · 恢复日期排序</strong>` : ''}</button>` : '';
  const status = results.error ? '检索式需要修改'
    : results.incomplete ? `${scope} · ${results.base.length} 条题录`
    : `找到 <strong>${results.papers.length}</strong> 篇 / ${scope} ${results.base.length} 篇`;
  return `<div><span class="reader-result-count" role="status" aria-live="polite">${status}</span>${privacy}${conditions.length ? `<p class="reader-condition-text">筛选：${conditions.map(esc).join(' · ')}</p>` : '<p class="reader-condition-text">组合检索可用 AND、OR、NOT，例如 (酵母 OR yeast) AND 代谢。</p>'}${bilingual}${titleOrder}${scopePreview(results)}</div>${hasReaderConditions() ? '<button class="reader-reset" data-action="reset-filters">清除筛选</button>' : ''}`;
}
function readerListHeading(results) {
  const byDate = state.readerFilters.dateBasis === 'discovered' ? '按收录日期排序' : '按发表日期排序';
  const order = results.titleFirstCount ? '题名命中且有摘要优先 · 组内' + byDate : byDate;
  return results.incomplete ? order : `${order} · ${results.papers.length} 篇`;
}
function readerPresetTools() {
  const disabled = readerPresets.length ? '' : 'disabled';
  return `<section class="reader-presets" aria-labelledby="reader-presets-title"><h3 id="reader-presets-title">搜索预设</h3>
    <form id="reader-preset-form" class="reader-preset-row">
      <label for="reader-preset-name">预设名称 <input id="reader-preset-name" maxlength="${READER_PRESET_LIMITS.name}" value="${esc(readerPresetName)}" required></label>
      <button type="submit" class="button small">保存当前筛选</button>
    </form>
    <div class="reader-preset-row">
      <label for="reader-preset-select">已保存预设 <select id="reader-preset-select" ${disabled}>${readerPresets.length ? readerPresets.map(({ id, name }) => `<option value="${esc(id)}" ${id === readerPresetId ? 'selected' : ''}>${esc(name)}</option>`).join('') : '<option>暂无预设</option>'}</select></label>
      <button id="apply-reader-preset" class="button small" data-action="apply-reader-preset" ${disabled}>应用</button>
      <button class="button small" data-action="delete-reader-preset" ${disabled}>删除</button>
    </div>
    <p>预设仅保存在此浏览器。</p>
  </section>`;
}
function readerTools(results) {
  const filters = state.readerFilters;
  const counts = new Map();
  for (const paper of results.base) { const journal = journalName(paper); counts.set(journal, (counts.get(journal) || 0) + 1); }
  if (filters.journal !== 'all' && !counts.has(filters.journal)) counts.set(filters.journal, 0);
  const journals = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, 'en'));
  const activeCount = activeReaderLabels().length;
  return `<label class="reader-date-basis" for="reader-date-basis"><span>日期与排序</span><select id="reader-date-basis" aria-describedby="reader-date-help"><option value="published">发表日期</option><option value="discovered" ${filters.dateBasis === 'discovered' ? 'selected' : ''}>收录日期</option></select></label><p class="reader-date-help" id="reader-date-help">${filters.dateBasis === 'discovered' ? '按记录首次进入文献库的时间查找，也能看到较早发表的论文。' : '按文献来源提供的发表日期查找。'}</p><details id="reading-filters" class="reading-filters" ${state.filtersOpen ? 'open' : ''}><summary id="reading-filters-summary">${icon('filter', 13)}精细筛选 <span>${activeCount ? `已应用 ${activeCount} 项` : '期刊 · 日期 · 类型 · 摘要 · 阅读进度'}</span></summary><div class="reader-filter-grid"><label for="reader-journal"><span>期刊 / 来源</span><select id="reader-journal"><option value="all">全部期刊与来源（${journals.length}）</option>${journals.map(([journal, count]) => `<option value="${esc(journal)}" ${filters.journal === journal ? 'selected' : ''}>${esc(journal)} · ${count} 篇</option>`).join('')}</select></label><label for="reader-days"><span>日期范围（北京时间）</span><select id="reader-days">${[[0, '全部已载入文献'], [1, '今天'], [7, '最近 7 个日历日'], [30, '最近 30 个日历日'], [90, '最近 90 个日历日']].map(([value, label]) => `<option value="${value}" ${filters.days === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label for="reader-kind"><span>内容类型</span><select id="reader-kind">${[['all', '全部类型'], ['article', '期刊研究论文'], ['review', '综述'], ['preprint', '预印本'], ['other', '其他文献记录']].map(([value, label]) => `<option value="${value}" ${filters.kind === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label for="reader-abstract"><span>可阅读内容</span><select id="reader-abstract">${[['all', '摘要与题录均显示'], ['available', '只看有摘要的文献'], ['missing', '只看没有摘要的题录']].map(([value, label]) => `<option value="${value}" ${filters.abstract === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label for="reader-progress"><span>阅读进度</span><select id="reader-progress">${[['all', '全部'], ['unread', '待读'], ['read', '已读']].map(([value, label]) => `<option value="${value}" ${filters.progress === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><p class="reader-filter-help">筛选适用于当前载入的文献。日期范围按上方所选日期计算。</p></div></details><div id="reader-summary" class="reader-summary" tabindex="-1">${readerSummaryContent(results)}</div>`;
}
function formatReaderTime(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '暂无记录';
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value));
}
function collectionStatusMarkup() {
  const health = collectionHealth({ library: libraryMeta, backend: backendStatus, sharedAvailable, sharedSnapshotStatus });
  const usingLocalCopy = publishedWeb && !sharedAvailable && publicCopySaved && libraryMeta && !samplePinned && !state.containsImported;
  const healthMessage = usingLocalCopy && sharedSnapshotStatus === 'unavailable'
    ? '正在阅读上次保存的公开主库。联网后会自动重试。' : health.message;
  const time = health.snapshotAt ? '<time datetime="' + esc(health.snapshotAt) + '">文献更新于 ' + esc(formatReaderTime(health.snapshotAt)) + '（北京）</time>' : '';
  const source = libraryMeta?.automation?.collectionSource;
  const runUrl = validWorkflowRunUrl(source?.runUrl) ? source.runUrl : null;
  const link = runUrl || 'https://github.com/Jimmy-ui456/bioscope-daily/actions/workflows/pages.yml';
  const diagnostics = downloadRefreshSummaryLabel(libraryMeta?.automation?.downloadRefresh);
  const copyNote = !publishedWeb ? '' : publicCopySaved
    ? '<p>已在此浏览器保留一份公开主库，文献下载失败时可继续阅读。</p>'
    : '<p>此浏览器暂未保存公开主库副本，重新打开时需要联网。</p>';
  const modelHistory = health.analysisFailures ? '<p>历史翻译请求中，' + health.analysisFailures + ' 次未成功或结果待确认。</p>' : '';
  return '<section class="collection-health ' + health.level + '" aria-label="后台采集状态"><div class="collection-health-title">' + icon(health.level === 'running' ? 'refresh' : health.level === 'ok' ? 'check' : 'info', 14, health.level === 'running' ? 'spin' : '') + '<strong>' + esc(health.label) + (libraryMeta?.stats?.some?.(row => row?.fallback === 'PubMed') ? ' · 含 PubMed 补充题录' : '') + '</strong>' + time + '</div>' + (healthMessage ? '<p>' + esc(healthMessage) + '</p>' : '')
    + '<p class="help">' + (source ? esc(collectionSourceLabel(source)) + ' · ' : '') + '<a id="collection-health-history" href="' + esc(link)
    + '" target="_blank" rel="noopener noreferrer">查看更新记录 ↗</a></p>'
    + '<details id="collection-health-details" class="help"><summary id="collection-health-summary">更新详情</summary><p>' + esc(diagnostics) + '</p>' + copyNote + modelHistory + '</details></section>';
}
function updateHealthDisplay() {
  const node = $('#collection-health');
  if (node) {
    const markup = collectionStatusMarkup();
    if (healthMarkupByNode.get(node) !== markup) {
      const focus = focusSnapshot(node);
      const detailsOpen = $('#collection-health-details', node)?.open;
      node.innerHTML = markup;
      if (detailsOpen) $('#collection-health-details', node).open = true;
      healthMarkupByNode.set(node, markup);
      restoreFocus(node, focus);
    }
  }
  if (state.view === 'daily') updateReportComparisons();
  const coverage = $('#shared-coverage');
  if (!coverage) return;
  const markup = state.view === 'sources' ? sourceCoverageContent() : sharedCoverageContent();
  if (coverageMarkupByNode.get(coverage) !== markup) {
    coverage.innerHTML = markup;
    coverageMarkupByNode.set(coverage, markup);
  }
}
function sharedSnapshotNote(asOf) {
  const availability = sharedAvailable ? '文献库更新' : '上次文献库更新';
  return `${availability} · ${asOf ? `<time datetime="${esc(asOf)}">${esc(formatReaderTime(asOf))}（北京）</time>` : '时间暂无记录'}`;
}
function currentChanges() {
  if (!checkpoint.value || !libraryMeta || samplePinned || state.containsImported || state.origin !== 'live') return null;
  if (changeCache?.library !== libraryMeta || changeCache.papers !== state.papers || changeCache.value !== checkpoint.value) {
    changeCache = { library: libraryMeta, papers: state.papers, value: checkpoint.value,
      result: compareCheckpoint(checkpoint.value, libraryMeta, state.papers) };
  }
  return changeCache.result;
}
function catchupButton() {
  if (!currentChanges() || Date.parse(libraryMeta.fetchedAt) <= Date.parse(checkpoint.value.fetchedAt)) return '';
  return '<button class="button small" id="checkpoint-catchup" data-action="checkpoint-catchup" title="查找两次主库之间新收录、后来转入往期的论文">往期补读</button>';
}
function catchupHeader(comparable) {
  const back = `<div class="shortlist-actions">
    ${comparable ? '<button type="button" class="button" data-action="checkpoint-shortlist">返回变化速览</button>' : ''}
    <button type="button" class="button" data-view="recommendations">返回推荐</button></div>`;
  const message = !comparable ? '暂时无法核对两次进度，原记录已保留。'
    : earlierStatus === 'failed' ? '未能读取往期，原进度不变。<button class="button small" data-action="load-earlier">重试</button>'
    : earlierStatus !== 'ready' ? '正在查看往期文献…'
    : `${formatReaderTime(checkpoint.value.fetchedAt)} 至 ${formatReaderTime(libraryMeta.fetchedAt)}${sharedAvailable ? '' : '（上次可用数据）'}，曾经收录、现已移至往期的论文。仅显示关注方向和本机主题，阅读不会推进进度。`;
  return `<div class="shortlist-toggle" id="catchup-panel">
    <div><strong>往期补读</strong><p role="status">${message}</p></div>${back}</div>`;
}
function shortlistUndoButton() {
  return shortlistUndo ? '<button class="button small" id="shortlist-undo" data-action="shortlist-undo">撤销上次标为已读</button>' : '';
}
function checkpointPanel() {
  if (state.view !== 'overview' || samplePinned || state.containsImported || state.origin !== 'live' || checkpoint.status === 'failed') return '';
  const undo = checkpointUndo !== undefined ? '<button class="paper-action" id="checkpoint-undo" data-action="checkpoint-undo">撤销</button>' : '';
  const clear = '<button class="paper-action" id="checkpoint-clear" data-action="checkpoint-clear">移除记录</button>';
  const ready = sharedAvailable && libraryMeta?.papers?.length && snapshotTime(libraryMeta.fetchedAt);
  const save = ready ? `<button class="button small" id="checkpoint-save" data-action="checkpoint-save" title="记录整个公开库，不改变已读状态">${checkpoint.value ? '更新进度' : '记下当前库'}</button>` : '';
  if (checkpoint.status === 'invalid') return `<div class="checkpoint">本机进度无法读取，原记录已保留。${clear}</div>`;
  if (!checkpoint.value) return ready ? `<div class="checkpoint"><span>下次只看新收录和补齐摘要的论文 · 仅本机</span>${save}${undo}</div>` : '';
  const changes = currentChanges();
  const time = formatReaderTime(checkpoint.value.savedAt);
  if (!changes) return `<div class="checkpoint"><span>进度已保留 · 暂无可比较的文献库</span>${undo}${clear}</div>`;
  const base = readerBasePapers().filter(p => state.topic === 'all' || p.topics.includes(state.topic));
  const range = state.topic === 'all' ? '关注方向' : topicOf(state.topic).name;
  const shortlist = !hasReaderConditions() && base.some(p => changes.added.has(p.id) || changes.restored.has(p.id))
    ? '<button class="button small" data-action="checkpoint-shortlist">变化速览</button>' : '';
  const choice = (key, label) => {
    const n = base.filter(p => changes[key].has(p.id)).length;
    const active = state.checkpointScope === key;
    return `<button class="button small${active ? ' dark' : ''}" id="checkpoint-${key}" data-action="checkpoint-filter" data-scope="${key}" aria-controls="feed-list" aria-pressed="${active}" ${n || active ? '' : 'disabled'}>${label} ${n}</button>`;
  };
  return `<div class="checkpoint"><span>自 ${esc(time)} 记录后 · ${esc(range)}${sharedAvailable ? '' : '（上次可用数据）'}</span>
    <div class="checkpoint-actions">${choice('added', '新收录')}${choice('restored', '补齐摘要')}${shortlist}${!hasReaderConditions() ? catchupButton() : ''}${save}${undo}${clear}</div></div>`;
}

function changeCheckpoint(action) {
  if (state.view !== 'overview') return;
  const undo = action === 'checkpoint-undo';
  let next = undo ? checkpointUndo : null;
  if (action === 'checkpoint-save') {
    if (!sharedAvailable || samplePinned || state.containsImported || state.origin !== 'live' || checkpoint.status !== 'ok') return;
    next = makeCheckpoint(libraryMeta);
    if (!next || (checkpoint.value && !currentChanges())) { toast('当前公开库无法核对，原记录未改动。'); return; }
  }
  if (next === undefined) return;
  const result = saveCheckpoint(browserStorage, next, checkpoint.raw);
  if (result.status !== 'saved') {
    toast(result.status === 'changed' ? '其他页面已更改进度，请刷新后再试。' : '本机进度保存失败，原记录未改动。');
    return;
  }
  checkpointUndo = undo || checkpoint.status !== 'ok' ? undefined : checkpoint.value;
  checkpoint = { status: 'ok', raw: result.raw, value: next };
  if (state.checkpointScope) { state.checkpointScope = ''; state.page = 1; }
  renderReaderControl(checkpointUndo !== undefined ? 'checkpoint-undo' : 'checkpoint-save');
  toast(undo ? '已撤销上次进度更改。' : next ? '已记下整个公开库，已读标记不变。' : '已移除本机进度。');
}

function sharedCoverageContent() {
  const { asOf, total, days } = snapshotCoverage(libraryMeta);
  if (total === null) return '<h2>文献库概览</h2><p>暂无共享文献数据。</p>';
  return `<h2>文献库概览</h2><p>${sharedSnapshotNote(asOf)}</p><dl class="reader-update-times">
    <div><dt>已收录</dt><dd>${total} 篇</dd></div>
    ${days.map(({ date, count }, i) => `<div><dt>${i === 0 ? '今天' : '昨天'} ${date} 新收录</dt><dd>${count === null ? '未知' : `${count} 篇`}</dd></div>`).join('')}
    </dl>${checkpointPanel()}`;
}
function directionRows(rows) {
  const labels = { failed: '采集失败', partial: '部分完成', capped: '本轮收录已达上限', complete: '已更新', unknown: '采集状态未知' };
  return rows.map(({ topic, hits, received, status, error }) => `<div class="source-card"><div><h3>${esc(topic)}</h3>
    <p>本轮收录 ${received === null ? '待确认' : `${received} 篇`} · 来源匹配 ${hits === null ? '待确认' : `${hits} 条`}</p>
    ${error ? `<p>${esc(error)}</p>` : ''}</div><span class="source-state ${status === 'complete' ? '' : 'off'}">${labels[status]}</span></div>`).join('');
}
function sharedDirectionsContent() {
  const rows = snapshotDirections(libraryMeta?.stats);
  return `<h2>各研究方向的更新情况</h2>${libraryMeta ? `<p>${sharedSnapshotNote(snapshotCoverage(libraryMeta).asOf)}</p>` : ''}
    ${rows.length ? '<p>各方向可能收录同一篇文献。</p>' + directionRows(rows) : '<p>尚无可用的分方向采集记录。</p>'}`;
}
function localDirectionsContent() {
  if (JSON.stringify(state.stats) === JSON.stringify(libraryMeta?.stats)) return '';
  const rows = snapshotDirections(state.stats);
  return rows.length ? '<section class="settings-panel"><h2>本次阅读会话的更新情况</h2>' + directionRows(rows) + '</section>' : '';
}
function sourceCoverageContent() {
  return `<section class="settings-panel">${sharedDirectionsContent()}</section>${crossrefSupplementContent()}${localDirectionsContent()}`;
}
function crossrefSupplementContent() {
  const data = crossrefSupplementView(libraryMeta?.crossrefSupplement);
  if (!data) return '<section class="settings-panel"><h2>Crossref 补充文献</h2><p>暂无补充文献。可用在线检索查找 Crossref 文献。</p></section>';
  const labels = { failed: '读取失败', limited: '接口限流', skipped: '本轮暂缓' };
  return `<section class="settings-panel"><h2>Crossref 补充文献</h2>
    <p>${sharedSnapshotNote(snapshotCoverage(libraryMeta).asOf)} · 发表日期 ${data.from} 至 ${data.through}（北京时间）</p>
    <details><summary>收录规则</summary><p>每个方向从首批最多 ${CROSSREF_ROWS} 条期刊记录中筛选，展示最多 ${CROSSREF_RECORD_LIMIT} 篇文献库之外的论文。同一篇论文只展示一次。</p></details>
    ${data.directions.map(row => `<article class="source-card"><div><h3>${esc(topicOf(row.id).name)} · ${esc(row.phrase)}</h3>
      <p>${row.status === 'ok' ? `展示 ${row.records.length} 篇补充文献` : labels[row.status]}</p>
      ${row.records?.length ? `<ul>${row.records.map(item => {
        const doi = encodeURIComponent(item.doi);
        return `<li><a href="https://doi.org/${doi}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a> · ${item.date} · <a href="https://api.crossref.org/works/${doi}" target="_blank" rel="noopener noreferrer">来源题录 ↗</a></li>`;
      }).join('')}</ul>` : ''}</div></article>`).join('')}</section>`;
}
function readingStatus() {
  const papers = activePapers();
  const translatedCount = papers.filter(p => readingAvailability(p, translations).bilingual).length;
  const automation = libraryMeta?.automation;
  const label = incompleteTranslations(translationStatus, translatedCount)?.label ||
    `${translatedCount} / ${papers.length} 篇可中英对照阅读`;
  return `<section class="reading-status" aria-label="当前文献库与译文状态"><div class="reading-status-title"><strong>${label}</strong><button class="button small" data-filter="translated" ${translatedCount ? '' : 'disabled'}>只看中英对照 ${icon('arrow', 11)}</button></div><dl class="reader-update-times"><div><dt>${state.containsImported ? '个人合并库更新时间' : state.origin === 'sample' ? '样本采集时间' : '当前库更新时间'}</dt><dd>${formatReaderTime(state.updatedAt)}（北京）</dd></div><div><dt>最近后台完成</dt><dd>${automation?.completedAt ? `${formatReaderTime(automation.completedAt)}（北京）` : '尚无完成记录'}</dd></div></dl></section>`;
}
function feedList({ base, papers, suggestion, incomplete, error, compound, matchedTerms }) {
  if (error) return empty('检索式需要修改', esc(error),
    '<button class="button small" data-action="edit-query">返回搜索框</button>');
  if (!papers.length) {
    const noBookmarks = state.view === 'bookmarks' && !base.length;
    if (noBookmarks) {
      if (state.bookmarks.length || onlineCitations.length) return '';
      return empty('书架，等着你的第一篇研究', '点击论文旁的书签，即可留待稍后阅读。', '<button class="button small" data-view="overview">浏览全部研究</button>');
    }
    const canSearchOnline = state.view === 'overview' && Boolean(state.search.trim());
    const alternative = suggestion ? `<button class="button dark" data-action="search-all-terms" data-query="${esc(suggestion.query)}">同时包含这些词 · ${suggestion.count} 篇</button>` : '';
    const fallbackTitle = suggestion ? '未找到完整短语' : '没有符合这些条件的文献';
    return empty(incomplete ? '检索结果尚不完整' : fallbackTitle,
      incomplete ? incomplete.hint : suggestion ? '保留当前筛选，试试分别匹配每个词。'
        : canSearchOnline ? '当前文献库没有匹配结果。可沿用关键词查找扩展来源或往期文献。' : state.view === 'earlier' ? '往期文献中没有匹配结果。可调整条件或返回当前库。' : '当前载入的文献中没有匹配结果。试试放宽日期或类型，或清除筛选条件。',
      `<div class="empty-actions">${alternative}<button class="button small" data-action="reset-filters">清除筛选</button>
      ${canSearchOnline ? `<button class="button small" data-action="search-discovery">在扩展来源查找</button><button class="button small" data-action="search-earlier">在往期文献中查找</button><button class="button small" data-action="online-from-reader" data-compound="${Boolean(compound)}">在线检索</button>` : ''}</div>`);
  }
  return `${papers.slice(0, state.page * 8).map(paper => paperCard(paper, null, matchedTerms?.(paper))).join('')}${papers.length > state.page * 8 ? `<button class="load-more" data-action="more">再看 8 篇研究 ${icon('arrow', 12)} <span>(${Math.min(state.page * 8, papers.length)} / ${papers.length})</span></button>` : `<div class="help" style="text-align:center;padding:20px">已展示 ${papers.length} 篇 · 每个发现，都有出处</div>`}`;
}
function sampleNotice() { return state.containsImported ? '<div class="sample-notice">' + icon('info', 12) + ' <strong>含个人导入记录</strong> · 你的导入文献会随个人文献库保留。</div>' : state.origin === 'sample' ? `<div class="sample-notice">${icon('info', 12)} <strong>文献样本</strong> · 采集于 ${shortDate(state.updatedAt?.slice(0, 10))}。点击「更新文献」查找近期论文。</div>` : `<div class="sample-notice">${icon('check', 12)} <strong>${state.papers.some(p => p.collection === 'PubMed') ? 'Europe PMC、PubMed' : 'Europe PMC'}</strong> · 按关键词归入研究方向。</div>`; }
function topicPanel(papers = activePapers()) {
  return `<section class="side-panel"><div class="panel-kicker">RESEARCH LANDSCAPE</div><h2 class="panel-title">研究视野</h2><p class="panel-copy">${state.view === 'earlier' ? '往期文献的主题覆盖' : '当前文献库的主题覆盖'}</p>${TOPICS.map(t => { const n = papers.filter(p => p.topics.includes(t.id)).length; return `<div class="topic-row"><span><i class="dot ${t.color}"></i>${t.name}</span><em>${n} 篇</em></div><div class="track"><i class="${t.color}" style="width:${papers.length ? Math.round(n / papers.length * 100) : 0}%"></i></div>`; }).join('')}<div class="panel-foot">一篇研究可属于多个方向。</div></section>`;
}
function aside() { const n = activePapers().filter(p => boundPaperIds('selected').has(p.id)).length; return `<aside class="aside" aria-label="研究概览">${topicPanel()}<section class="side-panel daily-panel"><div class="edition">THE DAILY EDITION / 每日一读</div><h2 class="panel-title">将发现，<br>整理成今天的简报。</h2><p class="panel-copy">${n ? `已有 ${n} 篇人工精选。` : '挑选值得读的论文，'}<br>保留原文摘要与出处，随时导出。</p><button class="button small" data-action="generate-report">生成简报 ${icon('arrow', 12)}</button></section><section class="side-panel"><div class="panel-kicker">CONNECTED TO THE SOURCE</div><h2 class="panel-title">信源状态</h2><div class="source-line"><span><i class="status-dot"></i>Europe PMC</span><small>已接入</small></div><div class="source-line planned"><span><i class="status-dot"></i>bioRxiv 直接接口</span><small>待接入</small></div><div class="source-line planned"><span><i class="status-dot"></i>原平台下载量</span><small>按来源可用性</small></div><div class="panel-foot">更新文献后会显示采集结果。<br>已部署云端任务后，关闭网页仍可采集。</div></section></aside>`; }
function overview() {
  const results = readerResults();
  const destination = quickCatalog ? '历史快搜 · ' + historyEdition.size.toLocaleString('en-US') + ' 条题录'
    : catalogState === 'review' ? '已存检索 · 核对近期与往期' : '综合检索 · 近期、摘要与作者';
  return `<div id="reader-lookup" aria-live="polite">${readerLookupNotice(results)}</div>` +
    `${hero()}${metrics()}<button class="catalog-entry" data-view="library"><strong>文献总库</strong><span>${esc(destination)}</span>${icon('arrow', 16)}</button>${catalogRadarNotice()}<div id="paper-link-notice">${paperLinkNotice()}</div><div class="content-grid"><section><div class="section-head"><div class="section-title">最新研究 <span class="en">LATEST RESEARCH</span></div><div class="scope-switch"><span class="minor">${readerListHeading(results)}</span><button class="button small" data-action="search-discovery">查扩展来源</button><button class="button small" data-action="search-earlier">查往期文献 ${icon('arrow', 13)}</button></div></div><section id="shared-coverage" class="reading-status shared-coverage">${sharedCoverageContent()}</section>${readingStatus()}${tabs(results.base)}${sampleNotice()}${readerTools(results)}${readerPresetTools()}<div id="feed-list" tabindex="-1">${feedList(results)}</div></section>${aside()}</div>`; }
function earlierNotice() {
  const resolve = paperReferenceLookup('bookmarks');
  const missing = state.bookmarks.filter(ref => !resolve(ref)).length;
  const found = earlierIndex ? [...boundPaperIds('bookmarks')].filter(id => earlierIndex.byId.has(id)).length : 0;
  if (!found && !missing) return '';
  const progress = found ? '已找回 ' + found + ' 篇往期收藏。' : '';
  const message = earlierStatus === 'loading' ? '正在核对往期公开记录…'
    : earlierStatus === 'failed' ? '暂时无法读取往期记录，原收藏已保留。'
    : !missing ? '' : earlierIndex ? '还有 ' + missing + ' 条未匹配，已保留收藏编号。'
    : '有 ' + missing + ' 条收藏不在当前文献库，可在本机核对往期公开记录。';
  const action = earlierStatus === 'failed' ? '重试' : earlierIndex ? '重新核对' : '查找往期收藏';
  return `<div class="earlier-notice" role="status" tabindex="-1"><span>${progress}${message}</span>${missing ? `<button class="button small" data-action="load-earlier" ${earlierStatus === 'loading' ? 'disabled' : ''}>${action}</button>` : ''}</div>`;
}
let earlierLoading;
function loadEarlierPapers(paint = true, refresh = false) {
  if (earlierStatus === 'loading' && !refresh) return earlierLoading;
  earlierLoading = requestEarlierPapers(paint, refresh);
  return earlierLoading;
}
async function requestEarlierPapers(paint, refresh) {
  const currentRequest = ++earlierRequest;
  const retrying = refresh || earlierStatus === 'failed';
  earlierStatus = 'loading';
  if (paint) render();
  const papers = parseEarlierPapers(await fetchJson('./earlier-papers.json', retrying));
  if (currentRequest !== earlierRequest) return;
  if (papers) earlierPapers = papers.map(withBioAITopic);
  earlierStatus = papers ? 'ready' : 'failed';
  if (pendingPaperRequest) refreshPaperLinkNotice();
  finishScopeSearch('earlier');
  refreshScopeCounts();
  if (state.view === 'sources' && journalReading) {
    const switchView = journalReading.loading && document.activeElement === $('#journal-earlier');
    if (switchView && papers) { journalReading.earlier = true; journalReading.limit = 8; }
    journalReading.loading = false;
    updateJournal(switchView ? 'journal-earlier' : null);
  }
  if (state.view === 'library' && refresh && catalogState !== 'loading') {
    // The current snapshot can settle before its earlier records. A saved
    // search must be compared again once both have arrived.
    pendingReadingRender = true;
    flushReadingRender();
    return;
  }
  if (!['bookmarks', 'earlier', 'recommendations'].includes(state.view)) return;
  const focus = document.activeElement === document.body;
  pendingReadingRender = true;
  flushReadingRender();
  if (focus && !pendingReadingRender) $('.earlier-notice, #earlier-status')?.focus({ preventScroll: true });
}
const catalogWatches = catalogWatchStore(browserStorage);
let catalogOnlyNew = '', catalogSaveName = '', catalogSaveMessage = '', catalogWatchOpen = false;
let watchRadarCache = null;

function catalogPublicTime() {
  return sharedAvailable && state.origin === 'live' && !state.containsImported && !samplePinned
    ? snapshotTime(libraryMeta?.fetchedAt)?.toISOString() || null : null;
}

function catalogWatchTime(filters) {
  if (!tracksArrivals(filters) || (filters.section !== 'current' && (!earlierPapers || earlierStatus !== 'ready'))) return null;
  return catalogPublicTime();
}

// The overview checks at most the recent collection. It must not import
// either archive file or count an automatic comparison as search feedback.
function catalogRadarNotice() {
  const through = catalogPublicTime();
  const list = catalogWatches.items;
  if (!through || !list.length || catalogWatches.problem) return '';
  if (watchRadarCache?.current !== state.papers || watchRadarCache.through !== through ||
      watchRadarCache.list !== list || watchRadarCache.translations !== translations ||
      watchRadarCache.checkpoint !== checkpoint.value) {
    const matches = recentCatalogMatches({ current: state.papers, through, list, translations,
      recordedAt: checkpoint.value?.fetchedAt, restored: currentChanges()?.uniqueRestored });
    watchRadarCache = { current: state.papers, through, list, translations, matches, checkpoint: checkpoint.value,
      restored: matches.filter(item => item.restored).length };
  }
  const count = watchRadarCache.matches.length;
  // The recent snapshot cannot rule out matches that have rolled into the archive.
  if (!count) return `<button type="button" class="catalog-saved-link" data-action="catalog-watch-open">查看已存检索（${list.length} 组）${icon('arrow', 14)}</button>`;
  const { restored } = watchRadarCache;
  const summary = restored
    ? `已存检索 · ${count > restored ? `${count - restored} 篇近期新增，` : ''}${restored} 篇补齐摘要`
    : `${count} 篇近期新增符合已存检索`;
  const open = $('#catalog-recent')?.open;
  return `<details id="catalog-recent" ${open ? 'open' : ''}>
    <summary class="catalog-watch-radar" id="catalog-recent-toggle">${summary}</summary>
    <div id="catalog-recent-matches">${open ? catalogRecentList() : ''}</div>
  </details>`;
}

function catalogRecentList() {
  if (watchRadarCache.markup) return watchRadarCache.markup;
  const rows = watchRadarCache.matches.map(({ paper, names, restored }) => `<li><div>
    <button type="button" data-paper="${esc(paper.id)}" data-recent-match>${esc(paper.title)}</button>
    <span>${restored ? '补齐摘要 · ' : ''}匹配 ${esc(names.join('、'))}</span>
    <small>收录于 ${esc(formatReaderTime(paper.discoveredAt))}（北京时间）</small>
  </div></li>`).join('');
  watchRadarCache.markup = `<ul class="catalog-watch-list${watchRadarCache.matches.length <= 6 ? ' show-all' : ''}">${rows}</ul>
    ${watchRadarCache.restored ? `<p>与记下的公开库（${esc(formatReaderTime(watchRadarCache.checkpoint.fetchedAt))}，北京时间）相比，补齐摘要的论文单列，不计入新增。更新进度后不再显示这批提醒。</p>` : ''}
    <p>打开论文可阅读和收藏，不会标为已核对。</p>
    <button class="button small" data-action="catalog-watch-open">管理检索与核对往期</button>`;
  return watchRadarCache.markup;
}

function catalogWatchSummary() {
  const cache = catalogCache;
  const list = catalogWatches.items;
  if (!list.length) return [];
  const times = [catalogPublicTime(), earlierStatus, earlierPapers];
  if (cache.watch?.list === list && times.every((v, i) => v === cache.watch.times[i])) return cache.watch.summary;
  const arrivals = prepareCatalogArrivals(cache.records);
  const summary = list.map(item => {
    const through = catalogWatchTime(item.filters);
    return { item, through, result: arrivals(item, through) };
  });
  summary.sort((a, b) => (b.result?.papers.length || 0) - (a.result?.papers.length || 0));
  cache.watch = { list, times, summary };
  return summary;
}

function paintCatalogWatches(message) {
  catalogSaveMessage = message;
  catalogWatchOpen = true;
  render();
  focusCatalogWatches();
}
function focusCatalogWatches() {
  $('#catalog-saved summary')?.focus({ preventScroll: true });
  $('#catalog-saved')?.scrollIntoView({ block: 'nearest' });
}
function saveCatalogWatch() {
  if (catalogFormChanged() || !$('#catalog-result') || catalogOnlyNew) {
    paintCatalogWatches('请先提交普通检索，再保存本次条件。');
    return;
  }
  const fallback = catalogFiltersLabel(catalogFilters).slice(0, 60).replace(/[\uD800-\uDBFF]$/u, '').trimEnd();
  const through = catalogWatchTime(catalogFilters);
  const problem = catalogWatches.add(($('#catalog-save-name')?.value || '').trim() || fallback, catalogFilters, through);
  if (!problem) catalogSaveName = '';
  paintCatalogWatches(problem || (through ? '已保存。此后新收录的匹配文献会在此显示。' : '已保存检索条件。'));
}
function handleCatalogWatch(action, target) {
  const name = target.dataset.name;
  const item = catalogWatches.items.find(p => p.name === name);
  if (action === 'open') {
    if (quickCatalog) historyReader.stop();
    quickCatalog = false;
    catalogRelated = null;
    catalogWatchOpen = true;
    // Arrival checks need the rolling public snapshots, not the full archives.
    if (catalogState === 'idle' || catalogState === 'review') {
      catalogState = 'review';
      catalogOnlyNew = '';
      if (earlierStatus !== 'ready') loadEarlierPapers(false).then(() => {
        if (state.view !== 'library' || quickCatalog || catalogState !== 'review') return;
        render();
        if (catalogWatchOpen) focusCatalogWatches();
      });
    }
    navigate('library');
    focusCatalogWatches();
    return;
  }
  if (action === 'expand') {
    catalogWatchOpen = false;
    runCatalog(catalogFilters);
    return;
  }
  if (action === 'apply' || action === 'new') {
    if (!item) return;
    catalogWatchOpen = false;
    runCatalog(item.filters, false, action === 'new' ? name : '');
    const result = $('#catalog-arrivals') || $('#catalog-result');
    result?.focus({ preventScroll: true });
    result?.scrollIntoView({ block: 'center' });
    return;
  }
  let message = '';
  if (action === 'reload') { catalogWatches.refresh(); message = '已重新载入列表。'; }
  if (action === 'delete') message = catalogWatches.remove(name) || '已移除此检索。';
  if (action === 'undo') message = catalogWatches.undo() || '已撤销上次更改。';
  if (action === 'mark') {
    const through = item && catalogWatchTime(item.filters);
    if (!through || target.dataset.through !== through || (item.checkedAt && (catalogOnlyNew !== name || catalogFormChanged()))) {
      paintCatalogWatches('资料或条件已变化，请重新查看新增后再核对。');
      return;
    }
    const problem = catalogWatches.acknowledge(name, through);
    if (problem) { paintCatalogWatches(problem); return; }
    message = '已核对至 ' + formatReaderTime(through) + '（北京时间）。';
  }
  if (action === 'mark' || action === 'reload' || (action === 'delete' && name === catalogOnlyNew)) {
    catalogOnlyNew = '';
    catalogCache.filters = null;
    catalogPageNumber = 1;
  }
  paintCatalogWatches(message);
}
let catalogFilters = { ...catalogDefaults }, catalogPageNumber = 1, catalogVisible = [];
const archive = volumeLibrary(volumeInfo);
// The installed reader serves only its signed code and five snapshot files.
// Its larger, immutable public metadata uses the same signed digests.
const installedArchive = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
  /^\/bioscope\/[a-f0-9]{24}\//.test(location.pathname);
const badges = createJournalBadges({
  storage: browserStorage, key: storageKey + 'journalMetrics', esc, download, notify: toast,
  fetchDirectory: async () => nlmJournals(await readVolume(nlmInfo, { remote: archiveRemote })),
});
const periodicals = createJournalBrowser({
  esc, remote: () => archiveRemote,
  inCatalog: () => state.view === 'library' && Boolean($('#catalog-query')?.value || $('#catalog-within')?.value),
  saved: name => readerSources.items.some(v => v.kind === 'journal' && name.toLowerCase() === v.name.toLowerCase()),
  save: name => updateReaderSources({ name, kind: 'journal' }),
  openVenue(name, narrow) {
    const form = $('#catalog-form');
    const fields = narrow && form ? catalogFormFields(form) : {};
    runCatalog({ ...fields, journal: '=' + name });
    $('#catalog-result')?.scrollIntoView({ block: 'center' });
  },
});
let archiveRows = [], archiveJob = null, archiveStatus = 'idle', archiveRemote = installedArchive;
let archiveProgress = '', archiveRefresh = false, archiveAttempt = 0;
const megabytes = n => Math.ceil(n / 1000000) + ' MB';
const namesPending = () => (!catalogBylines && catalogBaseRows) || archive.needsAuthors;
const deferVolumes = () => deferCatalogVolumes(navigator.connection?.saveData);
const needsNames = row => (!catalogBylines && needsArchiveBylines(row)) || archive.needsByline(row);
function volumePanel() {
  if (archiveStatus === 'ready') return '';
  const loading = archiveStatus === 'loading';
  const paused = archiveStatus === 'paused';
  const smallHeap = !loading && deferVolumes() === 'memory';
  const hint = smallHeap
    ? '本页内存有限，载入全部分卷可能使页面失去响应。' +
      (historyReader && !catalogOrigin ? '可先用历史快搜按需查题名和编号。' : '可先查已载入部分。')
    : '可先查已载入部分。';
  const status = loading ? archiveProgress : archiveStatus === 'failed'
    ? '还有 ' + archive.missing + ' 个分卷未载入。已保留通过校验的题录。'
    : (paused ? '已暂停。' : '') + '扩展题录共 ' + archive.count.toLocaleString('en-US') + ' 条。';
  const remote = archiveStatus === 'failed' && !archiveRemote && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return `<div class="catalog-volume" data-state="${archiveStatus}">
    <div><strong id="catalog-volume-progress" role="status">${esc(status)}</strong>
      <span>${hint}首次${archiveRemote ? '从 BioScope 官网' : ''}载入约 ${megabytes(archive.bytes)}，检索词留在本机。</span></div>
    <button type="button" class="button small" data-action="${loading ? 'volume-pause' : 'volume-load'}">${loading ? '暂停' : paused ? '继续载入' : '载入扩展题录'}</button>
    ${remote ? '<button type="button" class="button small" data-action="volume-remote">从 BioScope 官网补载</button>' : ''}
  </div>`;
}
function refreshArchive() {
  archiveRefresh = Boolean(catalogExportJob || catalogRelated);
  if (!archiveRefresh && state.view === 'library') {
    const open = $('#catalog-advanced')?.open;
    const focus = document.activeElement;
    const id = focus?.form?.id === 'catalog-form' && focus.id;
    render();
    if (open && $('#catalog-advanced')) $('#catalog-advanced').open = true;
    if (id) {
      const input = document.getElementById(id);
      input?.focus({ preventScroll: true });
      if (input?.setSelectionRange) input.setSelectionRange(focus.selectionStart, focus.selectionEnd);
    }
  }
}
async function loadVolumes(remote = false) {
  if (archiveJob || archive.complete) return;
  const job = archiveJob = new AbortController();
  archiveStatus = 'loading';
  archiveRemote ||= remote;
  archiveProgress = '正在载入 ' + archive.count.toLocaleString('en-US') + ' 条扩展题录…';
  if (state.view === 'library') render();
  try {
    await archive.load({ signal: job.signal, remote: archiveRemote, retry: ++archiveAttempt > 1,
      progress(done, total) {
        archiveProgress = '扩展题录已核对 ' + done + ' / ' + total + ' 卷' + (done === total ? '，正在合并…' : '');
        const label = $('#catalog-volume-progress');
        if (label) label.textContent = archiveProgress;
      } });
    archiveStatus = 'ready';
  } catch {
    archiveStatus = job.signal.aborted ? 'paused' : 'failed';
  } finally {
    if (archive.complete) archiveStatus = 'ready';
    archiveRows = archive.ready;
    archiveJob = null;
    if (archive.needsAuthors && bylineStatus === 'ready') bylineStatus = 'idle';
    refreshArchive();
  }
}
let catalogState = 'idle', catalogRows = null, catalogCache = null;
let catalogBaseRows = null, catalogExtension = null, catalogAttempt = 0, extensionAttempt = 0;
let catalogPendingInterest = false;
let catalogDraft = null, catalogBylines = null, bylineCount = 0, extensionBylineCount = 0;
let bylineStatus = 'idle', bylineAttempt = 0;
const catalogPageSize = 20;
const catalogAbstracts = createAbstractReader({
  esc, notify: toast, compare: p => comparison.button(p),
  repaint(item, focus) {
    if (!focus) comparison.refresh();
    const label = quickCatalog && $('#history-export-label');
    if (label) {
      const text = historyReader.exportLabel();
      if (label.textContent !== text) label.textContent = text;
    }
    const saved = state.view === 'bookmarks';
    if (saved ? !onlineCitations.includes(item)
      : state.view !== 'library' || !catalogVisible.some(p => p.id === item.id && p.title === item.title)) return;
    const root = saved ? '#online-saved' : '#catalog-cards';
    const box = [...document.querySelectorAll(root + ' .catalog-abstract')].find(el => el.dataset.id === item.id);
    if (!box) return;
    const keep = focus || box.contains(document.activeElement);
    box.innerHTML = catalogAbstracts.markup(item);
    comparison.syncOpened();
    if (keep) box.querySelector('button')?.focus({ preventScroll: true });
  },
});
async function loadCatalog() {
  if (catalogState === 'loading') return;
  const first = catalogState === 'idle';
  catalogState = 'loading';
  if (!first && state.view === 'library') render();
  const { rows, more } = await catalogSources({
    async archive() {
      if (catalogBaseRows) return catalogBaseRows;
      const attempt = ++catalogAttempt;
      const retry = attempt > 1 ? '&retry=' + attempt : '';
      const pack = await import('./catalog-pack.js?v=' + APP_VERSION + retry);
      return decodeCatalog(pack.default);
    },
    async extension() {
      if (catalogExtension) return catalogExtension;
      const attempt = ++extensionAttempt;
      const retry = attempt > 1 ? '&retry=' + attempt : '';
      const pack = await import('./catalog-extension.js?v=' + APP_VERSION + retry);
      return decodeCatalogExtension(pack.default);
    },
    async earlier() {
      if (!earlierPapers) await loadEarlierPapers(false);
      return earlierPapers;
    },
    async extra() {
      if (!discovery || discovery.history === null) await loadDiscoveries();
      return discovery?.history === null ? null : discovery;
    },
  }, () => first && navigator.onLine !== false && state.view === 'library');
  catalogBaseRows = rows;
  if (catalogExtension !== more) extensionBylineCount = more?.filter(row => row[9]).length || 0;
  catalogExtension = more;
  catalogRows = rows && more ? rows.concat(more) : rows || more;
  catalogState = rows && more && earlierPapers && discovery && discovery.history !== null ? 'ready' : 'failed';
  if (state.view === 'library' && !quickCatalog && archiveStatus === 'idle' && !deferVolumes()) loadVolumes();
  else if (state.view === 'library') render();
  if (first && state.view === 'library' && catalogWatchOpen) focusCatalogWatches();
}
let authorDataPromise;
function needsArchiveBylines(row) {
  return catalogBaseRows && row.section === 'archive' && row.archivePosition < catalogBaseRows.length;
}
function catalogAuthorData() {
  if (authorDataPromise) return authorDataPromise;
  const retry = ++bylineAttempt > 1 ? '&retry=' + bylineAttempt : '';
  authorDataPromise = import('./catalog-authors.js?v=' + APP_VERSION + retry)
    .then(pack => decodeBylines(pack.default, catalogBaseRows))
    .catch(error => { authorDataPromise = null; throw error; });
  return authorDataPromise;
}
async function loadCatalogAuthors(visible) {
  if (!namesPending() || bylineStatus === 'loading') return;
  bylineStatus = 'loading';
  try {
    if (catalogBaseRows && !catalogBylines && (!visible || visible.some(needsArchiveBylines))) catalogBylines = await catalogAuthorData();
    if (archive.needsAuthors) await archive.load({ authors: true, remote: archiveRemote, rows: visible });
    bylineCount = catalogBylines?.filter(Boolean).length || 0;
    bylineStatus = namesPending() ? 'idle' : 'ready';
  } catch {
    bylineStatus = 'failed';
  }
  if (state.view !== 'library') return;
  const active = document.activeElement;
  const restore = active?.form?.id === 'catalog-form' && active.type !== 'checkbox' && active.id;
  render();
  if (restore) {
    const input = document.getElementById(restore);
    input?.focus({ preventScroll: true });
    if (input?.setSelectionRange) input.setSelectionRange(active.selectionStart, active.selectionEnd);
  }
}

function catalogAuthorNotice() {
  if (bylineStatus === 'failed') {
    return '<div class="earlier-notice" role="alert">作者索引未载入。可重试，或去掉作者条件继续检索。<button class="button small" data-action="catalog-authors-retry">重试作者索引</button></div>';
  }
  return '<div class="reading-status" role="status">正在载入公开作者索引，完成后将自动显示结果。</div>';
}

// Opening a shelf, saved topic or journal is a temporary view. Keep the reader's
// existing catalog, draft filters and saved searches independent of it.
let catalogOrigin = null;
function openPersonalCatalog(target) {
  const topic = state.view === 'topics' && personalTopicMode === 'results' && localTopics.find(t => t.id === viewedLocalTopic);
  const source = state.view === 'sources' && readerSources.items[Number(target.dataset.sourceIndex)];
  const shelf = state.view === 'bookmarks' && target.id === 'shelf-catalog' && bookmarkCount() > 0;
  if (!shelf && !topic && source?.kind !== 'journal') return;
  const query = topic || shelf ? state.search.trim() : '';
  const previous = { catalogFilters, catalogPageNumber, catalogDraft, catalogOnlyNew, catalogOrder, catalogFoldVersions, catalogSaveMessage };
  catalogOrigin = {
    shelf, topic, journal: source?.name, term: source && sourceTerm, previous, refine: Boolean(query),
    search: state.search, journalReading, sourceTerm, discoveryReturn, opener: target.id, top: window.scrollY,
  };
  catalogOrder = 'date';
  runCatalog({ query });
}

function restoreCatalog() {
  if (!catalogOrigin) return;
  ({ catalogFilters, catalogPageNumber, catalogDraft, catalogOnlyNew, catalogOrder, catalogFoldVersions, catalogSaveMessage } = catalogOrigin.previous);
  catalogOrigin = null;
  catalogPendingInterest = false;
  if (catalogCache) catalogCache.selection = null;
}

function returnFromCatalog() {
  const origin = catalogOrigin;
  if (!origin) return;
  restoreCatalog();
  state.search = origin.search;
  if (origin.shelf) navigate('bookmarks', { reset: false });
  else if (origin.topic) navigate('topics', { personal: 'results', reset: false });
  else {
    ({ journalReading, sourceTerm, discoveryReturn } = origin);
    navigate('sources', { reset: false, reuseDiscovery: true });
  }
  (document.getElementById(origin.opener) || $('#main'))?.focus({ preventScroll: true });
  window.scrollTo(0, origin.top);
}

// If a different provider supplied the same paper, manage its original
// bookmark on the shelf instead of offering to save a second copy here.
function shelfAliasControl(saved, detail) {
  if (saved || state.view !== 'library' || !catalogOrigin?.shelf || catalogRelated) return '';
  if (detail) return catalogCache?.selection?.rows.some(row => row.paper.id === detail.id)
    ? '<span class="help">已通过其他记录收藏，可回到我的收藏管理。</span>' : '';
  return '<button class="button small" data-action="catalog-origin-back">管理原收藏</button>';
}
function shelfMatchNote() {
  const selection = catalogCache?.selection;
  if (selection?.origin !== catalogOrigin) return '在本机核对收藏的文献编号';
  const { total, rows, merged, missing } = selection;
  return [total + ' 条收藏匹配 ' + rows.length + ' 篇', merged && '合并同文 ' + merged + ' 条',
    missing && missing + ' 条未匹配，仍保留在收藏页'].filter(Boolean).join(' · ');
}

function catalogOriginPanel(total, partial) {
  const { shelf, topic, journal, term, refine } = catalogOrigin;
  const label = shelf ? '我的收藏' : topic ? '我的主题' : '我的信源';
  const note = shelf ? shelfMatchNote() : topic
    ? [topic.bilingual ? '中英联查' : '原词匹配', topic.wholeWords && '英文整词', '匹配任一词组'].filter(Boolean).join(' · ')
    : '完整刊名及已核实的缩写' + (term ? ' · 限定「' + esc(term) + '」' : '');
  const count = total == null ? '' : ` · <span id="catalog-total" data-total="${total}" data-complete="${!partial}">${partial ? '已载入' : '总库'} ${total.toLocaleString('en-US')}</span>`;
  const active = catalogFiltersLabel({ ...catalogFilters, section: '' });
  return `<div class="catalog-origin" id="catalog-origin">
    <button type="button" class="button small" data-action="catalog-origin-back">← 返回${label}</button>
    <div><h2>${esc(shelf ? label : topic ? topic.name : journal)}</h2><p>${note}${count}</p>
      ${active ? `<p class="catalog-origin-filter">当前筛选 · ${esc(active)}</p>` : ''}</div>
    ${total == null ? '' : `<button type="button" class="button small dark" id="catalog-refine" data-action="catalog-refine" aria-expanded="${refine}" aria-controls="catalog-form">${refine ? '收起筛选' : '范围内筛选'}</button>`}
    <button type="button" class="button small" data-action="catalog-unrestrict">解除${shelf ? '收藏' : topic ? '主题' : '本刊'}限定</button>
  </div>`;
}

function refineCatalog(expanded) {
  const button = $('#catalog-refine');
  if (!button || !catalogOrigin) return;
  catalogOrigin.refine = expanded;
  $('#catalog-form').hidden = !expanded;
  button.setAttribute('aria-expanded', String(expanded));
  button.textContent = expanded ? '收起筛选' : '范围内筛选';
  if (expanded) $('#catalog-query')?.focus();
}

function catalogSelection() {
  if (!catalogOrigin) return catalogCache.records;
  const { titleOnly } = catalogFilters;
  const selected = catalogCache.selection;
  if (catalogOrigin.shelf) {
    if (selected?.origin !== catalogOrigin || selected.bookmarks !== state.bookmarks || selected.online !== onlineCitations) {
      const shelf = { bookmarks: state.bookmarks, online: onlineCitations };
      const matches = savedCatalogScope(catalogCache.records, shelf, catalogCache.companions);
      catalogCache.selection = { origin: catalogOrigin, ...shelf, ...matches };
    }
  } else if (selected?.origin !== catalogOrigin || selected.titleOnly !== titleOnly) {
    const rows = personalCatalogScope(catalogCache.records, catalogOrigin, titleOnly);
    catalogCache.selection = { origin: catalogOrigin, titleOnly, rows };
  }
  return catalogCache.selection.rows;
}

function prepareCatalogIndex(review) {
  paperReferenceLookup('bookmarks');
  const earlier = review && earlierStatus !== 'ready' ? null : earlierIndex;
  const deps = [state.papers, earlier, discovery, libraryMeta?.crossrefSupplement, catalogRows, translations, archiveRows, review];
  if (!catalogCache || deps.some((value, i) => value !== catalogCache.deps[i])) {
    const sources = review ? {} : {
      supplements: catalogCrossref(libraryMeta?.crossrefSupplement).concat(discovery?.history || []),
      extras: discovery?.items || [], rows: catalogRows || [], volumes: archiveRows,
    };
    catalogCache = { deps, ...catalogIndex({ current: state.papers, earlier: earlier?.papers || [], translations, ...sources }) };
  }
}
function catalogResult() {
  if (catalogOnlyNew) {
    const entry = catalogWatchSummary().find(row => row.item.name === catalogOnlyNew);
    catalogCache.filters = null;
    catalogCache.results = entry?.result || { papers: [], counts: {}, error: '当前无法比较收录时间。可返回全部命中，稍后再试。' };
    return catalogCache.results;
  }
  if (namesPending() && needsBylines(catalogFilters)) {
    if (bylineStatus === 'idle') queueMicrotask(loadCatalogAuthors);
    return { papers: [], counts: {}, bylinesPending: true };
  }
  if (catalogBylines && !catalogCache.hasBylines) {
    for (const row of catalogCache.records) {
      if (needsArchiveBylines(row)) row.paper.authors = catalogBylines[row.archivePosition];
    }
    catalogCache.hasBylines = true;
    catalogCache.filters = null;
  }
  const rows = catalogSelection();
  if (catalogCache.filters !== catalogFilters || catalogCache.searched !== rows) {
    catalogCache.searched = rows;
    catalogCache.filters = catalogFilters;
    const result = catalogSearch(rows, catalogFilters);
    if (catalogOrigin && result.matchedTerms) {
      const { topic, term } = catalogOrigin;
      const terms = topic ? localTopicHighlights(topic) : term ? [term] : [];
      const highlight = result.matchedTerms;
      if (terms.length) result.matchedTerms = row => [...highlight(row), ...terms];
    }
    catalogCache.results = result;
  }
  const { results } = catalogCache;
  if (catalogPendingInterest && archiveStatus !== 'loading' && catalogBaseRows && catalogExtension && earlierPapers && discovery && discovery.history !== null) {
    catalogPendingInterest = false;
    if (results.evidence?.size && interests.read().weight) {
      const change = catalogInterest(results, translations, feedbackBlocked);
      if (change) interests.update(change);
    }
  }
  return results;
}
let catalogOrder = 'date', catalogFoldVersions = false;
function presentedCatalog() {
  const source = catalogResult();
  if (catalogCache.presentation?.source !== source || catalogCache.presentation.fold !== catalogFoldVersions) {
    const pairs = pairedPreprints(source.papers);
    const hidden = catalogFoldVersions ? pairs.size : 0;
    const visible = hidden ? { ...source, papers: source.papers.filter(row => !pairs.has(row)) } : source;
    const rank = catalogRanking(visible, catalogFilters);
    const choices = [['date', '发表日期 · 从新到旧']];
    if (rank.title && rank.title < visible.papers.length) {
      choices.push(['title', '题名优先 · ' + rank.title.toLocaleString('en-US') + ' 篇']);
    }
    if (rank.readable && rank.readable < rank.title) {
      choices.push(['readable', '题名命中且有摘要优先 · ' + rank.readable.toLocaleString('en-US') + ' 篇']);
    }
    const localLabel = rank.bilingual ? '中英对照优先' : '站内摘要优先';
    if (rank.canGroupReading) {
      choices.push(['local', localLabel + ' · ' + (rank.bilingual || rank.abstracts).toLocaleString('en-US') + ' 篇']);
    }
    catalogCache.presentation = { source, rank, choices, localLabel, paired: pairs.size, hidden, fold: catalogFoldVersions };
  }
  const view = catalogCache.presentation;
  const mode = view.choices.some(([key]) => key === catalogOrder) ? catalogOrder : 'date';
  if (view.mode !== mode) {
    view.mode = mode;
    view.results = view.rank.ordered(mode);
  }
  return view;
}
function catalogAccessPanel(view) {
  if (catalogOnlyNew || catalogOrigin || view.hidden) return '';
  if (!Object.hasOwn(view, 'access')) view.access = catalogAccess(view.results.papers, catalogFilters);
  if (!view.access) return '';
  const { active, pmc, title, sourceOnly } = view.access;
  const note = sourceOnly ? '<span>题名命中 ' + title.toLocaleString('en-US') + ' 篇，另有 ' +
    sourceOnly.toLocaleString('en-US') + ' 篇仅在来源摘要、关键词或物质名中命中。卡片注明命中字段。</span>' : '';
  const label = active ? '取消 PMC 限定' : (pmc && pmc < view.results.papers.length
    ? '只看有 PMC 全文入口的 ' + pmc.toLocaleString('en-US') + ' 篇' : '');
  if (!note && !label) return '';
  return '<div class="catalog-options help" id="catalog-access">' + note + (label
    ? '<button type="button" class="button small" data-action="catalog-access">' + label + '</button>' : '') + '</div>';
}
function catalogVersionTools(view) {
  if (!view.paired) return '';
  return `<div class="catalog-versions"><label><input type="checkbox" id="catalog-fold" aria-controls="catalog-cards" aria-describedby="catalog-fold-note" ${view.hidden ? 'checked' : ''}>
    折叠重复命中的预印本（${view.paired} 对）</label>
    <span id="catalog-fold-note">${view.hidden ? '已保留每对的期刊版，导出不含折叠的预印本。' : '只影响两版都命中的结果，其他题录不变。'}</span></div>`;
}
function catalogAlternative() {
  return !catalogOnlyNew && alternativeVersion(catalogSelection(), catalogFilters);
}
function catalogEmpty(partial) {
  const withdrawn = !catalogOnlyNew && catalogWithdrawal(catalogFilters);
  if (withdrawn) {
    return empty('已撤稿，建议先核对公告', `DOI ${esc(withdrawn.doi)} · PMID ${esc(withdrawn.pmid)}。已从常规结果和题录导出中排除。`,
      noticeMarkup(withdrawn, esc));
  }
  if (partial) return empty('已载入部分暂无结果', '仍有来源未载入，可重试后再核对。');
  if (catalogOrigin?.shelf && !catalogCache.selection?.rows.length) {
    return empty('暂无可核对的收藏', '仅显示能与总库记录核对的文献，其他收藏仍可回到原处查看。');
  }
  const link = catalogAlternative();
  if (link) {
    const label = link.isPreprint ? '期刊版' : '预印本';
    return empty('这个 DOI 没有直接命中', `库中另有对应的${label}，它使用不同的 DOI。<br>${esc(link.other)}`,
      `<button class="button small" data-action="catalog-alternate">查找关联${label}</button>`);
  }
  return empty('当前条件没有命中', '可以去掉限定词、换用英文关键词，或核对检索范围。', '<button class="button small" data-view="online">在线检索</button>');
}
function catalogOrderTools(view) {
  if (view.choices.length < 2) return '';
  let note = '切换排序不改变检索范围。';
  if (view.mode === 'local') {
    const { bilingual, abstracts } = view.rank;
    const groups = [bilingual && '中英对照', abstracts > bilingual && (bilingual ? '其他站内摘要' : '站内摘要'),
      view.results.papers.length > abstracts && '仅题录'].filter(Boolean);
    note = groups.join(' → ') + '，组内从新到旧。';
    if (bilingual && displayMode === 'en') note += '切换到中英对照可查看译文。';
  } else if (view.mode !== 'date') {
    note = '前 ' + view.rank[view.mode].toLocaleString('en-US') + ' 篇' +
      (view.mode === 'readable' ? '题名命中且有站内摘要' : '题名命中') + '，组内按发表日期排列。';
  }
  return `<div class="catalog-order">
    <label>排序<select id="catalog-order" aria-controls="catalog-cards" aria-describedby="catalog-order-note">
      ${view.choices.map(([key, text]) => `<option value="${key}" ${view.mode === key ? 'selected' : ''}>${text}</option>`).join('')}
    </select></label>
    <span id="catalog-order-note" role="status">${note}</span>
  </div>`;
}

function catalogExpansion(field, value) {
  const base = value.split(' OR TIAB:')[0];
  const choice = shortFormExpansion(base);
  if (!choice || (value !== base && value !== choice.query)) return '';
  const current = value === base;
  const label = current ? '同时查 ' + choice.terms.join('、') : '恢复原检索「' + base + '」';
  return `<button type="button" class="reader-expand" data-action="catalog-expand" data-field="${field}" data-query="${esc(current ? choice.query : base)}">${esc(label)}</button>`;
}
let catalogExportJob;
function catalogExportControls(papers, hits, partial, hidden) {
  if (!papers.length) return '';
  const count = n => n.toLocaleString('en-US');
  const scope = catalogRelated ? '相似题名' : hidden ? (partial ? '已载入且未折叠' : '折叠后全部结果') : partial ? '已载入范围' : catalogOnlyNew ? '全部新增' : '全部命中';
  const fetchNames = papers.some(needsNames);
  const batches = catalogBatches(papers.length);
  return `<details class="catalog-download" id="catalog-download">
    <summary>导出题录 <span>RIS · CSV</span></summary>
    <div class="catalog-download-actions">
      <label>导出范围
        <select id="catalog-download-range">
          ${papers.length > hits.length ? `<option value="page">第 ${catalogPageNumber} 页 · ${hits.length} 篇</option>` : ''}
          <option value="all">${scope} · ${count(papers.length)} 篇</option>
          ${batches.map(b => `<option value="${b.key}">分批 · 第 ${count(b.start + 1)}–${count(b.end)} 篇</option>`).join('')}
        </select>
      </label>
      <button type="button" class="button small dark" data-action="catalog-export" data-format="ris">导出 RIS</button>
      <button type="button" class="button small" data-action="catalog-export" data-format="csv">导出 CSV</button>
      <button type="button" class="button small" data-action="catalog-export-cancel" hidden>取消导出</button>
    </div>
    ${fetchNames ? '<label class="catalog-export-authors"><input id="catalog-export-authors" type="checkbox" checked> 包含历史署名（仅载入所选题录涉及的分卷）</label>' : ''}
    <p>RIS 可导入 Zotero，CSV 用于表格核对。仅导出公开题录，缺失字段留空。${batches.length ? '可按每批 25,000 篇分段导出，分批时请保持筛选和排序不变。' : ''}${partial ? '来源尚未全部载入，文件名会标记 partial。' : ''}</p>
    <div role="status" aria-live="polite" id="catalog-export-status"></div>
  </details>`;
}
function catalogFormChanged() {
  const form = $('#catalog-form');
  return !form || Object.entries(catalogFormFields(form)).some(([key, value]) =>
    (typeof value === 'string' ? value.trim() : value) !== catalogFilters[key]);
}

async function exportCatalog(format) {
  const panel = $('#catalog-download'), status = $('#catalog-export-status');
  if (!panel || !status || panel.getAttribute('aria-busy') === 'true') return;
  const related = catalogRelated;
  const changed = () => related ? catalogRelated !== related : catalogFormChanged();
  if (changed()) { status.textContent = '检索条件已改动，请先重新检索再导出。'; return; }
  const rows = related ? related.papers : catalogCache?.presentation?.results?.papers;
  if (!rows?.length) return;
  const range = $('#catalog-download-range').value;
  const pageOnly = range === 'page';
  const batch = catalogBatches(rows.length).find(b => b.key === range);
  if (!pageOnly && range !== 'all' && !batch) { status.textContent = '请重新选择导出范围。'; return; }
  const start = (catalogPageNumber - 1) * catalogPageSize;
  const selected = batch ? rows.slice(batch.start, batch.end) : pageOnly ? rows.slice(start, start + catalogPageSize) : rows;
  const partial = $('#catalog-result').dataset.complete !== 'true';
  const skipNames = $('#catalog-export-authors')?.checked === false && selected.some(row => row.section === 'archive');
  const cancel = panel.querySelector('[data-action="catalog-export-cancel"]');
  const controls = panel.querySelectorAll('input, select, [data-action="catalog-export"]');
  catalogExportJob?.abort();
  const job = catalogExportJob = new AbortController();
  function active() {
    if (!panel.isConnected || changed()) job.abort();
    job.signal.throwIfAborted();
  }
  panel.setAttribute('aria-busy', 'true');
  controls.forEach(button => { button.disabled = true; });
  cancel.hidden = false;
  let loadingNames = false;
  try {
    let bylines = catalogBylines;
    if (!skipNames && !bylines && selected.some(needsArchiveBylines)) {
      loadingNames = true;
      status.textContent = '正在读取历史署名…';
      bylines = await Promise.race([
        catalogAuthorData(),
        new Promise((_, reject) => job.signal.addEventListener('abort', () => reject(job.signal.reason), { once: true })),
      ]);
      loadingNames = false;
    }
    if (!skipNames && selected.some(row => archive.needsByline(row))) {
      loadingNames = true;
      status.textContent = '正在读取扩展题录的署名…';
      await archive.load({ authors: true, rows: selected, signal: job.signal, remote: archiveRemote });
      loadingNames = false;
    }
    active();
    const result = await catalogFile(selected, {
      format, bylines, offset: batch?.start || 0, skipArchiveAuthors: skipNames, signal: job.signal,
      progress(end, total) {
        active();
        status.textContent = '正在整理 ' + end + ' / ' + total + ' 篇…';
      },
    });
    active();
    const flags = [related ? 'similar' : catalogOnlyNew && 'new', partial && 'partial', !related && catalogCache.presentation.hidden && 'folded', pageOnly && 'p' + catalogPageNumber, batch?.key, skipNames && 'no-archive-authors'].filter(Boolean);
    const fileName = ['BioScope', beijingDay(), ...flags, result.count].join('-') + '.' + format;
    download(result.file, fileName);
    status.textContent = '已生成 ' + result.count.toLocaleString('en-US') + ' 篇题录' +
      (result.missingAuthors ? '，其中 ' + result.missingAuthors + ' 篇未附署名' : '') + '。';
  } catch {
    status.textContent = job.signal.aborted ? '导出已取消。' : loadingNames
      ? '历史署名未载入。可重新导出，或取消勾选“包含历史署名”再试。'
      : '未能生成文件，请核对题录或改为导出当前页。';
  } finally {
    if (catalogExportJob === job) catalogExportJob = null;
    panel.removeAttribute('aria-busy');
    controls.forEach(button => { button.disabled = false; });
    cancel.hidden = true;
    if (archiveRefresh) refreshArchive();
  }
}

let catalogRelated = null, catalogPageRows = [];
function catalogItem(row) {
  return row.section === 'archive' ? catalogCitation(row.paper) : row.paper;
}
function pmcEntry(paper) {
  const id = paperPmcid(paper);
  return id ? `<a class="help" href="https://pmc.ncbi.nlm.nih.gov/articles/${id}/" target="_blank" rel="noopener noreferrer">PMC 全文入口 ↗</a>` : '';
}
function catalogCard(row, highlights, index) {
  const { paper, section } = row;
  const action = index !== undefined && canFindSimilar(row)
    ? `<button type="button" class="paper-action catalog-find-similar" data-action="catalog-similar" data-index="${index}" aria-label="查找相似题名：${esc(paper.title)}">相似题名</button>` : '';
  if (section === 'current' || section === 'earlier') return paperCard(paper, null, highlights, pmcEntry(paper) + action);
  const item = catalogItem(row);
  if (!item) return '';
  catalogVisible.push(item);
  const terms = row.evidence || row.texts.slice(5).filter(term => term && highlights.some(h => String(h?.text || h).toLowerCase() === term));
  const evidence = terms.length && (row.evidence || !catalogFilters.titleOnly)
    ? '<span class="help">' + esc([...new Set(terms.map(t => evidenceField(item.pmid, t)))].join('、')) + '含 ' + esc(terms.join('、')) + '</span>' : '';
  const counterpart = item.pmid === discussion.about ? discussion.comment : item.pmid === discussion.comment ? discussion.about : '';
  const link = counterpart && '<a class="help" href="https://pubmed.ncbi.nlm.nih.gov/' + counterpart +
    '/" target="_blank" rel="noopener noreferrer">' + (item.pmid === discussion.about ? '同题评论' : '所评原文') + ' ↗</a>';
  const pmc = section === 'archive' && /^PMC[1-9]\d{0,11}$/.test(row.mappedPmc)
    ? '<a class="help" href="https://pmc.ncbi.nlm.nih.gov/articles/' + row.mappedPmc +
      '/" target="_blank" rel="noopener noreferrer" title="NCBI 编号对照表 · ' + esc(row.pmcDate) +
      '，由 PMID 和 DOI 核对">' + row.mappedPmc + ' · NCBI 编号对照 ↗</a>' : '';
  return onlineCitationCards([item], () => highlights, section === 'archive', evidence + link + pmc + action);
}

async function openSimilarTitles(target) {
  if (catalogExportJob) { toast('请等题录导出完成或取消导出。'); return; }
  const index = Number(target.dataset.index), seed = catalogPageRows[index];
  if (!canFindSimilar(seed) || catalogRelated || state.view !== 'library') return;
  const shown = catalogCache.presentation.results.papers;
  const scope = shown.length > 1 && shown.length < catalogCache.records.length && (catalogOrigin || catalogOnlyNew || Object.values(catalogFilters).some(Boolean))
    ? new Set(shown) : null;
  const view = catalogRelated = { seed, index, records: catalogCache.records, top: target.getBoundingClientRect().top,
    scope, limited: Boolean(scope) };
  render({ keepScroll: false, preserveFocus: false });
  const back = $('#catalog-return');
  back?.focus({ preventScroll: true });
  back?.scrollIntoView({ block: 'start' });
  try {
    view.lookup = await similarTitleIndex(view.records);
  } catch {
    view.failed = true;
  }
  if (catalogRelated === view && state.view === 'library') {
    const focused = document.activeElement === back;
    render();
    if (focused) $('#catalog-return')?.scrollIntoView({ block: 'start' });
  }
}

function closeSimilarTitles() {
  const view = catalogRelated;
  if (!view) return;
  catalogRelated = null;
  archiveRefresh = false;
  render({ preserveFocus: false });
  const button = document.querySelector('[data-action="catalog-similar"][data-index="' + view.index + '"]');
  if (button && catalogPageRows[view.index] === view.seed) {
    window.scrollBy(0, button.getBoundingClientRect().top - view.top);
    button.focus({ preventScroll: true });
  } else $('#catalog-result')?.focus();
}

function similarTitlePage(view, partial) {
  const denied = new Set(activeFeedback().votes.filter(v => v.choice < 0).map(v => v.id));
  const results = view.lookup?.(view.seed, row => {
    if (view.limited && !view.scope.has(row)) return true;
    const item = catalogItem(row);
    return !item || denied.has(recommendationId(item)) || feedbackBlocked(item);
  }) || [];
  const papers = view.papers = results.map(item => item.row);
  catalogVisible = [];
  const status = view.failed ? '暂时无法查找，请返回后重试。'
    : !view.lookup ? '正在本机比对题名…'
      : results.length ? '找到 ' + results.length + ' 篇相似题名'
        : '共同词不足或相似度较低，暂无合适的题名。';
  const scope = view.scope ? `<div class="catalog-scopes similar-scopes" role="group" aria-label="相似题名范围">
    <button type="button" class="button small" data-action="similar-scope" data-scope="matches" aria-pressed="${view.limited}" aria-controls="catalog-cards">原检索结果 · ${view.scope.size.toLocaleString('en-US')}</button>
    <button type="button" class="button small" data-action="similar-scope" data-scope="all" aria-pressed="${!view.limited}" aria-controls="catalog-cards">${partial ? '已载入' : '总库'} · ${view.records.length.toLocaleString('en-US')}</button>
  </div>` : '';
  const cards = results.map(({ row, words }) =>
    `<div class="similar-entry"><p class="similar-words">共同词${words.map(w => `<span>${esc(w)}</span>`).join('')}</p>${catalogCard(row, [])}</div>`
  ).join('');
  return `<section class="catalog catalog-similar">
    <button type="button" class="button small" id="catalog-return" data-action="catalog-return">← 返回检索结果</button>
    <div class="similar-seed"><h2>相似题名</h2><p dir="auto">${esc(view.seed.paper.title)}</p></div>
    <p class="help">${partial ? '只比较已载入的题名。' : !view.scope ? '在总库中查找。' : ''}至少两个共同词，优先考虑少见词，最多显示 5 篇。题名相近不代表结论一致。</p>
    ${scope}
    <p id="catalog-result" data-complete="${!partial}" data-count="${papers.length}" role="status" tabindex="-1">${status}</p>
    ${catalogExportControls(papers, papers, partial, false)}
    <div id="catalog-cards">${cards}</div>
    ${papers.length ? '<button type="button" class="button small" data-action="catalog-return">← 返回检索结果</button>' : ''}
  </section>`;
}

let quickCatalog = Boolean(historyEdition);
let historyReturnWatch = null;
function cachedEarlierPapers() {
  if (earlierStatus !== 'ready') return null;
  paperReferenceLookup('bookmarks');
  return earlierIndex?.papers;
}
const historyReader = historyEdition && historyPanel({
  edition: historyEdition, esc, card: catalogCard, remote: () => archiveRemote, download, notify: toast,
  historyByline: catalogAbstracts.historyByline,
  // A link to a public group must never resolve against a personal import.
  current: fromLink => fromLink && (state.origin !== 'live' || state.containsImported || samplePinned) ? [] : state.papers,
  currentStatus: () => state.containsImported || samplePinned ? 'local'
    : !sharedAvailable ? 'unavailable'
    : state.origin === 'live' && appliedPublicLists.has(state.papers) ? 'ready' : 'local',
  reloadCurrent: () => refreshSharedData(),
  earlier: cachedEarlierPapers,
  readEarlier: async () => { await loadEarlierPapers(false); return cachedEarlierPapers(); },
  render: () => { if (state.view === 'library' && quickCatalog) render(); },
});
function showHistory(fields, { fromLink = false, identifiers = false } = {}) {
  if (!historyReader || catalogOrigin || catalogExportJob) return;
  historyReturnWatch = !fromLink && state.view === 'library' && !quickCatalog && catalogOnlyNew && !catalogFormChanged()
    ? catalogWatches.items.find(item => item.name === catalogOnlyNew) : null;
  quickCatalog = true;
  catalogPendingInterest = false;
  catalogAbstracts.reset();
  archiveJob?.abort();
  const search = historyReader.enter(fields, identifiers);
  if (state.view !== 'library') navigate('library');
  return search;
}
function openCatalogLink({ quick, query, within, identifiers = false }) {
  if (quick && historyReader && catalogExportJob) {
    history.replaceState(history.state, '', '#' + state.view);
    toast('请等题录导出完成或取消导出。');
    return;
  }
  restoreCatalog();
  history.replaceState(history.state, '', '#library');
  if (quick && historyReader) {
    catalogRelated = null;
    return showHistory({ query, within }, { fromLink: true, identifiers });
  } else if (identifiers) {
    navigate('library');
    toast('此版本无法成组查编号，请使用支持历史快搜的阅读器。');
  } else runCatalog({ query, within });
}
function catalogPage() {
  if (quickCatalog && !catalogOrigin) {
    catalogVisible = [];
    catalogPageRows = [];
    return historyReader.markup();
  }
  if (catalogState === 'idle') queueMicrotask(loadCatalog);
  const review = catalogState === 'review';
  if (review && earlierStatus === 'loading') return '<div class="reading-status" role="status">正在核对近期和往期的收录记录…</div>';
  const loading = ['idle', 'loading'].includes(catalogState);
  if (loading) return (catalogOrigin ? catalogOriginPanel() : '') + '<div class="reading-status" role="status">正在载入约 5 MB 的基础题录。可先返回研究雷达。</div>';
  prepareCatalogIndex(review);
  const summary = catalogOrigin ? [] : catalogWatchSummary();
  const active = catalogOnlyNew && summary.find(row => row.item.name === catalogOnlyNew);
  const saved = catalogOrigin ? '' : catalogSavedPanel({ store: catalogWatches, summary, open: catalogWatchOpen,
    message: catalogSaveMessage, draft: catalogSaveName, esc, time: formatReaderTime, active, review });
  const historyButton = historyReader && !catalogOrigin
    ? '<button type="button" class="button small" data-action="history-open">历史快搜 · ' + historyEdition.size.toLocaleString('en-US') + ' 条题录</button>' : '';
  const reviewNotice = earlierStatus === 'ready' ? ''
    : '<p class="earlier-notice" role="alert">往期暂时无法载入。仅能核对保存时已限定“近期”的检索，其他组保留上次核对时间。<button type="button" class="button small" data-action="catalog-watch-open">重试往期</button></p>';
  if (review && !active) return `<section class="catalog">
    ${reviewNotice}${saved}
    <button type="button" class="button small" data-action="catalog-watch-expand">打开综合检索</button>
    ${historyButton}
  </section>`;
  const view = presentedCatalog();
  const { papers, counts, error, matchedTerms, bylinesPending } = view.results;
  const total = catalogCache.records.length;
  const { query, within, titleOnly, abstracts, author, journal, fromYear, toYear } = catalogDraft || catalogFilters;
  const { section } = catalogFilters;
  const names = bylineCount + extensionBylineCount + archive.named;
  const authorNote = !catalogBaseRows ? '当前只检索已载入的署名。' : !namesPending()
    ? '历史题录中有 ' + names.toLocaleString('en-US') + ' 条提供署名，缺失 ' + (catalogRows.length + archiveRows.reduce((n,rows) => n + rows.length, 0) - names).toLocaleString('en-US') + ' 条。'
    : '按作者检索时另载入公开署名，完整署名包约 ' + megabytes(2500000 + archive.authorBytes) + '。';
  const scopes = [['', '全部'], ['current', '近期'], ['earlier', '往期'], ['extra', '补充来源'], ['archive', '历史题录']];
  const missing = review ? [] : [!catalogBaseRows && '基础历史题录', !catalogExtension && '新增历史题录',
    !earlierPapers && '往期', !discovery && '扩展文献',
    discovery?.history === null && '往期补充题录'].filter(Boolean);
  const partial = !review && (missing.length > 0 || archiveStatus !== 'ready');
  if (catalogRelated?.records !== catalogCache.records) catalogRelated = null;
  if (catalogRelated) return similarTitlePage(catalogRelated, partial);
  const last = Math.max(1, Math.ceil(papers.length / catalogPageSize));
  catalogPageNumber = Math.min(last, Math.max(1, catalogPageNumber));
  const start = (catalogPageNumber - 1) * catalogPageSize;
  const hits = papers.slice(start, start + catalogPageSize);

  catalogVisible = [];
  catalogPageRows = hits;
  const cards = hits.map((row, index) => catalogCard(row, matchedTerms(row), index)).join('');
  const { abstracts: nAbstracts, bilingual } = view.rank;
  const orderLabel = { date: '按发表日期排列', title: '题名优先', readable: '题名命中且有摘要优先', local: view.localLabel }[view.mode];
  const banner = missing.length ? `<div class="earlier-notice" role="alert">${missing.join('、')}未载入，下方只统计可用记录。<button class="button small" data-action="catalog-retry">重试加载</button></div>` : '';
  const pager = last > 1 ? `<nav class="catalog-pager" aria-label="总库检索结果翻页">
    <button class="button small" data-action="catalog-prev" ${catalogPageNumber === 1 ? 'disabled' : ''}>上一页</button>
    <span>第 ${catalogPageNumber} / ${last} 页</span>
    <button class="button small" data-action="catalog-next" ${catalogPageNumber === last ? 'disabled' : ''}>下一页</button></nav>` : '';
  return `<section class="catalog">
    ${historyButton}
    ${review ? reviewNotice : banner + volumePanel()}
    ${catalogOrigin ? catalogOriginPanel(total, partial) : ''}
    <form id="catalog-form" ${catalogOrigin && !catalogOrigin.refine ? 'hidden' : ''}>
      ${review ? '' : `<div class="catalog-head"><strong ${catalogOrigin ? '' : 'id="catalog-total"'} data-total="${total}" data-complete="${!partial}">${partial ? '已载入 ' : ''}${total.toLocaleString('en-US')} 篇${partial ? ' · 范围不全' : '可查'}</strong><span>${orderLabel} · 跨库去重</span></div>`}
      <div class="catalog-fields">
        <label>产品名、关键词或文献编号<input type="search" id="catalog-query" name="query" value="${esc(query)}" placeholder="例如 番茄红素、PMID、DOI 或论文链接" maxlength="512"></label>
        <label>同时包含<input type="search" id="catalog-within" name="within" value="${esc(within)}" placeholder="例如 大肠杆菌" maxlength="512"></label>
        <button class="button dark" type="submit">${catalogOrigin ? '范围内检索' : '检索总库'}</button>
      </div>
      <div class="catalog-options">
        <label><input type="checkbox" name="titleOnly" ${titleOnly ? 'checked' : ''}> 仅查题名</label>
        <label><input type="checkbox" name="abstracts" ${abstracts ? 'checked' : ''}> 仅看站内有摘要</label>
        <button class="button small" type="button" data-action="catalog-ecoli">限定大肠杆菌</button>
        <button class="reader-reset" type="button" data-action="catalog-clear">${catalogOrigin ? '清空筛选' : '清空条件'}</button>
      </div>
      <details id="catalog-advanced" ${author || journal || fromYear || toYear || catalogDraft?.advanced ? 'open' : ''}>
        <summary>按作者、期刊或发表年份筛选</summary>
        <div class="catalog-fields catalog-metadata">
          <label>作者<input type="search" id="catalog-author" name="author" value="${esc(author)}" placeholder="例如 Li" maxlength="100"></label>
          <label>期刊<input type="search" id="catalog-journal" name="journal" value="${esc(journal)}" placeholder="例如 Metab Eng" maxlength="160"></label>
          <label>起始年份<input type="text" id="catalog-from" name="fromYear" value="${esc(fromYear)}" inputmode="numeric" maxlength="4" placeholder="不限"></label>
          <label>结束年份<input type="text" id="catalog-to" name="toYear" value="${esc(toYear)}" inputmode="numeric" maxlength="4" placeholder="不限"></label>
        </div>
        <p>年份包含首尾两年，可只填一端。期刊可用全称或标准缩写，前置等号可精确匹配单刊。也可在上方写 AUTH:Li AND JOURNAL:"Metab Eng"。</p>
        <p>${authorNote} 按署名文字检索，同名作者需核对原文。</p>
        <button class="button small" type="button" data-action="catalog-apply">应用筛选</button>
      </details>
      ${[query, within].some(v => productName(v)?.specific) ? '<p class="help">同时查 D-panthenol、dexpanthenol、D-pantothenyl alcohol 和右泛醇等写法。只写泛醇或泛酸的文献不会因此命中。仅查原词可加英文双引号。</p>' : ''}
      ${catalogExpansion('query', query)}${catalogExpansion('within', within)}
      <details class="catalog-guide"><summary>检索语法与来源范围</summary>
        <p>两栏须命中同一篇。支持大写 AND、OR、NOT 和英文双引号。AI、ML 等按独立词匹配。大肠杆菌同时查 E. coli 和 Escherichia coli。</p>
        <p>输入 HAS:PMC 只看有 PMC 全文入口的题录，也可以与其他条件组合。部分全文可能尚未开放。</p>
        ${catalogRows ? `<p>基础与增量包载入 ${catalogRows.length.toLocaleString('en-US')} 条原始题录，另载入 ${archiveRows.reduce((n, rows) => n + rows.length, 0).toLocaleString('en-US')} 条扩展题录，来自 Europe PMC、PubMed、Crossref、OpenAlex、PLOS 和 DOAJ，其中泛醇专题核对至 2026-12-26。</p>` : ''}
        <p>出版状态核对至 2026-12-22，覆盖有限。已知撤稿原文不进入常规结果。单独输入 DOI、PMID、PMCID 或粘贴 DOI、PubMed、PMC、Europe PMC 的文章链接，可核对已知撤稿公告。</p>
      </details>
    </form>
    ${catalogOrigin || review ? '' : periodicals.markup()}
    ${catalogRows ? '<p class="help">点击“在线摘要”会向 Europe PMC 发送该篇编号，结果仅临时显示。</p>' : ''}
    ${saved}
    ${bylinesPending ? catalogAuthorNotice() : error ? `<p class="error-notice" role="alert">${esc(error)}</p>` : `<div class="catalog-scopes" ${catalogOnlyNew ? 'hidden' : ''} role="group" aria-label="筛选检索范围">
      ${scopes.map(([key, name]) => missing.includes(name)
        ? `<button type="button" class="button small" disabled>${name} 未载入</button>`
        : `<button type="button" class="button small" data-action="catalog-scope" data-section="${key}" aria-pressed="${section === key}">${key ? name : partial ? '已载入' : name} ${key ? counts[key] || 0 : Object.values(counts).reduce((a,b) => a + b, 0)}</button>`).join('')}
    </div>
    <div class="catalog-head" id="catalog-result" tabindex="-1" role="status" data-count="${papers.length}" data-complete="${!partial}"><strong>${partial ? '已载入范围内' : ''}命中 ${view.source.papers.length.toLocaleString('en-US')} 篇${view.hidden ? ' · 折叠后 ' + papers.length.toLocaleString('en-US') + ' 篇' : ''}</strong><span>站内有摘要 ${nAbstracts.toLocaleString('en-US')} 篇${bilingual ? ' · 其中 ' + bilingual.toLocaleString('en-US') + ' 篇中英对照' : ''}${papers.length ? ' · 显示 ' + (start + 1) + '–' + (start + hits.length) : ''}</span>
      ${hits.some(needsNames) ? `<button type="button" class="button small" data-action="catalog-show-authors" ${bylineStatus === 'loading' ? 'disabled' : ''}>${bylineStatus === 'loading' ? '载入中…' : bylineStatus === 'failed' ? '重试加载署名' : '显示本页历史署名'}</button>` : ''}
    </div>
    ${missing.length ? `<div class="catalog-incomplete">尚缺${missing.join('、')}，命中数仅供参考。<button class="button small" data-action="catalog-retry-missing">重试缺失来源</button></div>` : ''}
    ${catalogAccessPanel(view)}
    ${catalogVersionTools(view)}
    ${catalogOrderTools(view)}
    ${catalogExportControls(papers, hits, partial, view.hidden)}
    <div id="catalog-cards">${cards || catalogEmpty(partial)}</div>${pager}`}
  </section>`;
}
function runCatalog(fields, remember = false, onlyNew = '') {
  if (catalogState === 'review' && !onlyNew) catalogState = 'idle';
  if (quickCatalog) historyReader.stop();
  historyReturnWatch = null;
  quickCatalog = false;
  catalogRelated = null;
  if (catalogFilters.query !== (fields.query || '') || catalogFilters.within !== (fields.within || '') ||
      onlyNew !== catalogOnlyNew) catalogOrder = 'date';
  catalogFoldVersions = false;
  catalogOnlyNew = onlyNew;
  catalogSaveMessage = '';
  catalogAbstracts.reset();
  catalogDraft = null;
  catalogFilters = { ...catalogDefaults, ...fields };
  catalogPendingInterest = remember && Boolean(catalogFilters.query || catalogFilters.within);
  catalogPageNumber = 1;
  if (state.view !== 'library') { navigate('library'); return; }
  render();
}
function catalogFormFields(form) {
  const fields = new FormData(form);
  return { query: fields.get('query'), within: fields.get('within'),
    author: fields.get('author'), journal: fields.get('journal'),
    fromYear: fields.get('fromYear'), toYear: fields.get('toYear'),
    titleOnly: fields.has('titleOnly'), abstracts: fields.has('abstracts') };
}
function submitCatalog(form, coli = false, section = '') {
  const fields = catalogFormFields(form);
  for (const key of Object.keys(fields)) if (typeof fields[key] === 'string') fields[key] = fields[key].trim();
  if (coli) fields.within = '大肠杆菌';
  runCatalog({ ...fields, section }, true);
  const status = document.querySelector('.catalog #catalog-result, .catalog .error-notice, .catalog .reading-status, .catalog [role=alert]');
  if (status && status.getBoundingClientRect().bottom > innerHeight - 80) status.scrollIntoView({ block: 'center' });
}

function earlierPage() {
  const back = '<button class="button small" data-action="back-to-current">返回当前库</button>';
  if (!earlierIndex) {
    const message = earlierStatus === 'failed'
      ? '未能加载往期文献，当前库仍可使用。<button class="button small" data-action="load-earlier">重试</button>'
      : '正在读取往期公开文献…';
    return `<div class="earlier-notice" id="earlier-status" role="status" tabindex="-1">${message}${back}</div>`;
  }
  const results = readerResults();
  const paused = earlierReturn?.checkpoint || earlierReturn?.selected
    ? '<p class="help">新收录、补齐摘要和人工精选只适用于当前库，返回时恢复原有范围。</p>' : '';
  return `<div class="content-grid"><section>
    <div class="section-head" id="earlier-status" tabindex="-1">
      <div class="section-title">往期检索 <span class="en">ARCHIVE</span></div>${back}
    </div>${paused}${tabs(results.base)}${readerTools(results)}
    <div id="feed-list" tabindex="-1">${feedList(results)}</div>
    </section><aside class="aside" aria-label="往期文献概览">${topicPanel(results.base)}</aside></div>`;
}
function shelfUnchanged() {
  if (protectedStorageKeys.has('bookmarks') || protectedStorageKeys.has('onlineCitations')) return false;
  try {
    return browserStorage.getItem(storageKey + 'bookmarks') === paperReferenceRaw.bookmarks &&
      browserStorage.getItem(storageKey + 'onlineCitations') === onlineCitationsRaw;
  } catch { return false; }
}
function exportableShelf() {
  if (state.view !== 'bookmarks' || !shelfUnchanged()) return null;
  return { bookmarks: state.bookmarks, online: onlineCitations, current: state.papers, earlier: cachedEarlierPapers(),
    extras: (discovery?.items || []).concat(discovery?.history || []) };
}
const bookmarkExport = createBookmarkExport({
  edition: historyEdition, remote: () => archiveRemote, snapshot: exportableShelf, download, esc,
  exportByline: catalogAbstracts.exportByline,
  readEarlier: async () => { await loadEarlierPapers(false); return cachedEarlierPapers(); },
  render: () => { if (state.view === 'bookmarks') render(); },
  progress: text => { const status = $('#shelf-check-status'); if (status) status.textContent = text; },
});
function bookmarksPage() {
  const results = readerResults();
  const entry = bookmarkCount() ? bookmarkExport.markup() : '';
  const localTools = onlineCitations.length && !state.bookmarks.length ? '' : tabs(results.base) + readerTools(results);
  return `<div class="content-grid"><section><div class="section-head"><div class="section-title">留给稍后的阅读 <span class="en">SAVED PAPERS</span></div><span class="minor">保存在当前浏览器</span></div>${entry}${earlierNotice()}${localTools}<div id="feed-list">${feedList(results)}</div><div id="online-saved">${onlineSavedContent()}</div></section>${aside()}</div>`;
}

let discovery = null, discoveryStatus = 'idle';
const comparison = createComparison({
  bookmark: comparisonShelf, save: saveComparedPaper, download,
  canSaveGroup: comparedShelf, saveGroup: saveComparedGroup,
  listedPapers: () => state.view === 'library' && quickCatalog ? historyReader.listedPapers() : [],
  names: paper => catalogAbstracts.comparisonNames(paper),
  exportRows: picks => comparisonRows(picks, {
    current: state.origin === 'live' && !state.containsImported ? state.papers : [],
    earlier: earlierPapers || [], extras: (discovery?.items || []).concat(discovery?.history || []),
    preview: catalogAbstracts.comparisonRow,
  }),
  papers: () => state.papers.concat(earlierPapers || [], discovery?.items || [], discovery?.history || [], catalogAbstracts.comparable()),
  reading: p => p.catalogPreview ? {} : readingAvailability(p, translations),
  source: p => p.catalogPreview ? 'Europe PMC · ' + p.source + ' ' + p.sourceId
    : DISCOVERY_SOURCES[p.provider] || paperCollectionLabel(p), esc, notify: toast,
});
const discoveryFilters = { provider: 'all', topic: 'all', query: '', abstractsOnly: false, progress: 'all', limit: 8 };

let discoveryLoading;
function loadDiscoveries() {
  if (discoveryStatus === 'loading') return discoveryLoading;
  discoveryLoading = requestDiscoveries();
  return discoveryLoading;
}
async function requestDiscoveries() {
  const retrying = discoveryStatus === 'failed' || discovery?.history === null;
  discoveryStatus = 'loading';
  const raw = await fetchJson('./discovery.json', retrying);
  const current = libraryMeta?.papers || state.papers;
  const supplement = crossrefSupplementView(libraryMeta?.crossrefSupplement)?.directions || [];
  const result = discoveryView(raw, [...current, ...supplement.flatMap(row => row.records || []), ...(earlierPapers || [])]);
  discoveryStatus = result ? 'ready' : 'failed';
  if (result) discovery = { ...result, history: catalogHistoryView(raw) };
  finishScopeSearch('sources');
  refreshScopeCounts();
  comparison.refresh();
  if (state.view === 'recommendations' && quickReading === 'recent') { render(); return; }
  const panel = $('#discovery-panel');
  if (panel && !panel.contains(document.activeElement)) panel.innerHTML = discoveryContent();
  else if (panel) renderReaderControl(document.activeElement.id);
}
function discoverySearchTopic() {
  return DISCOVERY_TOPICS.includes(state.topic) ? state.topic : 'all';
}
function discoveryMatches({ provider = 'all', topic, query, abstractsOnly = false, progress = 'all' }, details = false) {
  const subset = discovery.items.filter(item => (!abstractsOnly || item.abstract)
    && (provider === 'all' || provider === item.provider)
    && (topic === 'all' || item.topics.includes(topic)));
  const items = abstractsOnly ? filterByReadProgress(subset, progress, readMarksIndex) : subset;
  const identified = discoveryIdResults(items, query);
  return identified ? { papers: identified } : readingSearchResults(items, query, {}, { suggestBilingual: details, locate: details });
}
function discoveryResults() {
  const { limit } = discoveryFilters;
  const result = discoveryMatches(discoveryFilters, true);
  if (result.error) return `<p role="status">${esc(result.error)}</p>`;
  const { papers: matches, expansion, originalTerm } = result;
  const suggestion = expansion
    ? `<button type="button" class="reader-expand" data-action="discovery-expand" data-query="${esc(expansion.query)}">题名或摘要也查 ${esc(expansion.terms.join('、'))} <strong>多 ${expansion.extra} 条</strong></button>`
    : originalTerm ? `<button type="button" class="reader-expand" data-action="discovery-expand" data-query="${esc(originalTerm)}">恢复原检索「${esc(originalTerm)}」</button>` : '';
  return `<p class="help" role="status">符合条件 ${matches.length} 条 · 显示 ${Math.min(limit, matches.length)} 条</p>
    ${suggestion}
    ${matches.length ? onlineCitationCards(matches.slice(0, limit), result.matchedTerms) : '<p>本批题录没有匹配项。可清空筛选，或在在线检索中扩大范围。</p>'}
    ${matches.length > limit ? '<button type="button" class="button" id="more-discoveries" data-action="more-discoveries">再看 8 条</button>' : ''}`;
}
function discoveryProgress(items) {
  const abstracts = items.filter(item => item.abstract);
  const read = filterByReadProgress(abstracts, 'read', readMarksIndex).length;
  const options = [['all', '全部摘要'], ['unread', '未读 ' + (abstracts.length - read)], ['read', '已读 ' + read]];
  return `<label id="discovery-progress-control" ${discoveryFilters.abstractsOnly ? '' : 'hidden'}>摘要阅读进度
    <select id="discovery-progress">${options.map(([value, label]) => `<option value="${value}" ${discoveryFilters.progress === value ? 'selected' : ''}>${label}</option>`).join('')}</select>
    <span class="help">摘要或版次变化后按未读显示。</span></label>`;
}
function refreshDiscoveryMark(item, card) {
  if (state.view === 'sources') {
    $('#discovery-progress-control').outerHTML = discoveryProgress(discovery.items);
    if (discoveryFilters.progress !== 'all') {
      const results = $('#discovery-results');
      const index = [...results.querySelectorAll('.paper-card')].indexOf(card);
      results.innerHTML = discoveryResults();
      const next = results.querySelectorAll('[data-action="toggle-read"]');
      (next[Math.min(index, next.length - 1)] || $('#discovery-progress')).focus({ preventScroll: true });
      return;
    }
  }
  // Leave the open abstract, comparison and other fields undisturbed.
  card.querySelector('[data-action="toggle-read"]').outerHTML = readMarkButton(item, true);
  card.querySelector('[data-action="toggle-read"]').focus({ preventScroll: true });
}
function discoveryContent() {
  const heading = `<div class="discovery-head"><h2>扩展文献</h2>${discoveryReturn ? '<button type="button" class="button small" data-action="discovery-back">返回研究雷达</button>' : ''}</div>`;
  const warning = discoveryStatus === 'failed' ? `<p role="status">扩展来源暂时无法更新。${discovery ? '保留上次载入的题录。' : ''}<button type="button" class="button small" id="retry-discovery" data-action="retry-discovery">重试</button></p>` : '';
  if (!discovery) return heading + (warning || '<p role="status">正在读取扩展来源…</p>');
  const { through, sources, items } = discovery;
  const { topic, provider, query } = discoveryFilters;
  const options = entries => entries.map(([id, label, count, selected]) =>
    `<option value="${id}" ${selected ? 'selected' : ''}>${label} · ${count}</option>`).join('');
  const providerRows = Object.entries(DISCOVERY_SOURCES).map(([id, label]) =>
    [id, label, items.filter(item => item.provider === id).length, provider === id]);
  const topicRows = DISCOVERY_TOPICS.map(id => [id, topicOf(id).name, items.filter(item => item.topics.includes(id)).length, topic === id]);
  const alerts = sources.filter(s => s.success < s.planned).map(s => DISCOVERY_SOURCES[s.provider] +
    (s.limited ? ' 限流' : ' 未完整返回') + `（${s.success}/${s.planned}）` + (s.retained ? ` · 沿用 ${items.filter(item => item.provider === s.provider && item.previous).length} 条上次题录` : s.previous ? ` · 保留 ${s.previous} 题录` : ''));
  return `${heading}${warning}
    ${discoveryDateNote()}
    <p>${through} · ${items.length} 条补充题录，点标题查看来源。预印本请另核对发表状态。</p>
    ${alerts.length ? `<p role="status">${alerts.join('；')}</p>` : ''}
    ${discoveryReturn ? '<p class="help">沿用关键词和研究方向。日期、阅读进度等其他条件仅用于当前库。</p>' : ''}
    <div class="discovery-filters">
      <label>研究方向<select id="discovery-topic"><option value="all">全部方向</option>${options(topicRows)}</select></label>
      <label>来源<select id="discovery-provider"><option value="all">全部来源</option>${options(providerRows)}</select></label>
      <label>在本批题录中查找<input type="search" id="discovery-query" value="${esc(query)}" maxlength="4096" placeholder="题名、摘要、方向或编号" aria-describedby="discovery-usage"></label>
      <button type="button" class="button small" data-action="clear-discovery" id="clear-discovery">清空筛选</button>
    </div>
    <label class="discovery-available"><input type="checkbox" id="discovery-with-abstract" ${discoveryFilters.abstractsOnly ? 'checked' : ''}>只看有原文摘要的题录 · 全部 ${items.filter(item => item.abstract).length} 条</label>
    ${discoveryProgress(items)}
    <p class="help" id="discovery-usage">支持 AND、OR、NOT 和括号。TIAB 查题名和已载入的原文摘要。${interests.read().weight ? '确认检索后，命中词可影响本机推荐。' : ''}</p>
    <details><summary>查看覆盖范围</summary><p>OpenAlex 按四个方向查近 30 天标题，bioRxiv 查近期三个分类，arXiv 查定量生物学。预印本按题名或摘要匹配。展示 arXiv 元数据及标为 CC BY 且有作者署名的 bioRxiv 摘要，同步核对版次。只取各查询首批，去除已知相同编号和长标题。一篇可属于多个方向，选项数按全批统计。题录不进入主库或简报。</p>
    ${sources.map(s => `<p>${DISCOVERY_SOURCES[s.provider]} · 请求成功 ${s.success}/${s.planned} · 返回 ${s.received} 条</p>`).join('')}</details>
    <div id="discovery-results">${discoveryResults()}</div>`;
}
function filterDiscoveries() {
  discoveryFilters.limit = 8;
  const results = $('#discovery-results');
  if (results) results.innerHTML = discoveryResults();
}
function discoveryAbstractContent(item, hit) {
  if (!item.abstract || !item.attribution || !item.rights) return '';
  const license = item.rights === 'cc_by'
    ? `<a href="${esc(item.recordUrl)}" target="_blank" rel="noopener noreferrer">bioRxiv · CC BY</a>`
    : '<a href="https://info.arxiv.org/help/api/tou.html" target="_blank" rel="noopener noreferrer">arXiv 元数据</a>';
  const snippet = hit?.source === 'abstract'
    ? `<p class="discovery-excerpt">${matchedText(item.abstract, 'abstract', hit, true)}</p>` : '';
  return `${snippet}<details class="discovery-abstract"><summary>查看原文摘要 · v${item.version}</summary>
    <p class="discovery-full">${matchedText(item.abstract, 'abstract', hit)}</p>
    <p class="help">${esc(item.attribution)} · ${license} · <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">核对原文 ↗</a> · 已整理空白与字符实体</p>
  </details>`;
}
function onlineCitationCards(items, matchedTerms = null, archived = false, extraAction = '') {
  const savedIds = new Set(onlineCitations.map(item => item.id));
  return items.map(item => {
    const saved = savedIds.has(item.id);
    const hit = matchedTerms && readingHit(item, null, matchedTerms(item));
    const details = discoveryAbstractContent(item, hit);
    const longByline = archived && item.authors?.length > 140;
    const preview = archived || (state.view === 'bookmarks' && saved && canReopenAbstract(item));
    const directions = item.topics?.map(id => topicOf(id).name).join('、');
    return `<article class="paper-card citation-row">${badges.line(item, citationSources[item.provider ?? 'europepmc'])}<h3><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${matchedText(item.title, 'title', hit)}</a></h3>
      <p class="paper-meta">${esc([longByline ? '' : item.authors, directions, item.previous ? `上次核对 ${item.previous}` : '', !item.abstract && !item.version && !item.publicationType && item.provider !== 'arxiv' ? '题录' : ''].filter(Boolean).join(' · '))}</p>
      ${longByline ? `<details class="catalog-byline"><summary>${esc(item.authors.slice(0, 85))}… 查看全部署名</summary><p>${esc(item.authors)}</p></details>` : ''}
      ${item.abstract || item.version || item.publicationType || item.provider === 'arxiv' ? `<p class="reading-availability">${item.abstract ? '原文摘要' : '题录'}${item.version ? ' · v' + item.version : ''}${item.provider === 'arxiv' ? ' · arXiv:' + esc(item.sourceId) : ''}${item.publicationType ? item.publicationType === 'journal' ? ' · 期刊记录' : ' · 预印本' : ''}</p>` : ''}
      ${noticeMarkup(publicationNotice(item), esc)}
      ${item.provider && item.abstract ? comparison.button(item) : ''}${details}
      <div class="citation-actions">${details ? readMarkButton(item, true) : ''}
      ${item.publishedDoi ? `<a class="help" href="https://doi.org/${item.publishedDoi.split('/').map(encodeURIComponent).join('/')}" target="_blank" rel="noopener noreferrer">关联期刊 DOI ↗</a>` : versionLink(item)}
      ${item.recordUrl ? `<a class="help" href="${esc(item.recordUrl)}" target="_blank" rel="noopener noreferrer">查看来源题录 ↗</a>` : ''}
      ${preview ? `<div class="catalog-abstract" data-id="${esc(item.id)}">${catalogAbstracts.markup(item)}</div>` : ''}
      ${archived && item.provider !== 'pubmed' && /^[1-9]\d{0,11}$/.test(item.pmid) ? `<a class="help" href="https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/" target="_blank" rel="noopener noreferrer">PubMed 记录 ↗</a>` : ''}
      ${archived ? pmcEntry(item) : ''}
      ${shelfAliasControl(saved) || `<button type="button" class="button small" data-online-save="${esc(item.id)}" aria-label="${saved ? '取消在线收藏' : '在线收藏'}：${esc(item.title)}">${saved ? '取消收藏' : '收藏'}</button>`}
      ${extraAction}${voteButtons(item, true)}</div></article>`;
  }).join('');
}
function onlineSavedContent() {
  if (!onlineCitations.length) return '';
  const note = onlineCitations.some(canReopenAbstract)
    ? '<p class="help">点“展开在线摘要”可直接重读。需要联网时只向 Europe PMC 发送所选论文的公开编号，摘要不写入收藏。</p>' : '';
  return `<section class="settings-panel"><h2>在线文献 · ${onlineCitations.length} 条</h2>${note}${onlineCitationCards(onlineCitations)}</section>`;
}
function onlineResults() {
  if (online.status !== 'ready') return online.message;
  const source = ONLINE_SOURCES[online.provider];
  if (online.hitCount === 0) return `${source} 未找到匹配题录。可调整检索条件或切换来源。`;
  if (!online.items.length) return `${source} 返回了结果，但这批结果没有可显示的题录。可调整检索条件或切换来源。`;
  return `${source} 命中 ${online.hitCount ?? '未知'} 条 · 已显示 ${online.items.length} 条题录（最多 ${ONLINE_LIMIT} 条）`;
}
function onlinePage() {
  const fields = online.provider === 'datacite' ? onlineFields.filter(([id]) => ['title', 'doi'].includes(id))
    : online.provider === 'pubmed' ? onlineFields.filter(([id]) => !['from', 'to'].includes(id))
    : ['plos', 'openaire'].includes(online.provider) ? onlineFields.filter(([id]) => ['terms', 'title', 'doi'].includes(id))
    : online.provider === 'europepmc' ? [...onlineFields, ['anyPhrases', '任一词组'], ['excludePhrases', '排除词组']] : onlineFields;
  const singleDoi = online.provider !== 'europepmc' && online.fields.doi?.trim();
  const hint = online.provider === 'crossref' ? '列表检索限期刊论文。关键词和题名合并检索题录字段。'
    : online.provider === 'pubmed' ? '按关键词、题名、作者、期刊或 DOI 查询 PubMed，返回前 20 条题录。'
    : online.provider === 'plos' ? '检索 PLOS 出版的文章，显示带 DOI 的题录。'
    : online.provider === 'openaire' ? '按 OpenAIRE 收录的接受日期降序查看前 20 条出版物。只显示有唯一 DOI 的题录，年份取接受日期。'
    : online.provider === 'datacite' ? '支持题名或完整 DOI，限来源标注的期刊论文或预印本。'
      : '任一词组和排除词组可选，每组用逗号分隔，最多 5 个。排除词组须搭配正向条件。';
  return `<section class="settings-panel"><h2>检索来源</h2><p>提交后只会向所选来源发送检索条件。结果提供题录和来源链接。检索偏好可在「为你推荐」中管理。</p>
    <form id="online-search-form"><div class="online-search-fields"><label for="online-provider"><span>来源</span><select id="online-provider" name="provider">${Object.entries(ONLINE_SOURCES).map(([id, label]) =>
      `<option value="${id}" ${id === online.provider ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      ${fields.map(([id, label, type = 'text']) =>
      `<label for="online-${id}"><span>${label}</span><input id="online-${id}" name="${id}" type="${type}" value="${esc(online.fields[id])}" ${type === 'text' ? `maxlength="${id === 'doi' ? 400 : ONLINE_TEXT_LIMIT}"` : ''} ${id !== 'doi' && singleDoi ? 'disabled' : ''}></label>`).join('')}</div>
      <p>${hint} ${online.provider === 'europepmc' ? '' : '填写 DOI 时仅查询 DOI，其他条件暂停使用。'} 切换来源会显示可用的检索字段。</p>
      <div class="settings-buttons"><button id="online-submit" class="button dark" type="submit">检索</button><button id="online-cancel" type="button" class="button" data-action="cancel-online" ${online.request ? '' : 'hidden'}>取消</button>${readerReturnContext ? '<button type="button" class="button" data-action="return-to-reader">返回研究雷达</button>' : ''}</div></form>
    <p id="online-status" role="status" aria-live="polite"><span id="online-status-message">${esc(onlineResults())}</span><span id="online-conditions-note"></span></p>
    <button id="online-choose-source" class="button small" type="button" data-action="choose-online-source" ${canChooseOnlineSource() ? '' : 'hidden'}>选择其他来源</button>
    ${catalogTools()}<div id="online-results">${onlineCitationCards(online.items)}</div></section>`;
}
function canChooseOnlineSource() {
  return online.status === 'error' || (online.status === 'ready' && online.items.length === 0);
}
function updateOnlineConditionsNote(form = $('#online-search-form')) {
  if (!form) return;
  let note = '';
  if (online.submittedUrl && (online.status === 'loading' || online.status === 'ready')) {
    let draftUrl;
    try { draftUrl = onlineRequest(Object.fromEntries(new FormData(form))).url.href; }
    catch { /* Invalid drafts also differ from the accepted query. */ }
    if (draftUrl !== online.submittedUrl) {
      note = online.status === 'loading' ? ' 条件已修改，仍在按上次提交的条件检索。' : ' 条件已修改，当前结果来自上次检索。';
    }
  }
  const element = $('#online-conditions-note');
  if (element.textContent !== note) element.textContent = note;
}
function updateOnlineResults() {
  const results = $('#online-results');
  if (!results) return;
  const focus = focusSnapshot(results);
  $('#online-status-message').textContent = onlineResults();
  updateOnlineConditionsNote();
  $('#online-cancel').hidden = !online.request;
  $('#online-choose-source').hidden = !canChooseOnlineSource();
  results.innerHTML = onlineCitationCards(online.items);
  restoreFocus(results, focus);
}
function cancelOnline(message = '') {
  if (!online.request) return;
  online.request.abort();
  online.request = null;
  online.status = 'idle'; online.message = message;
  updateOnlineResults();
}
async function submitOnline(fields) {
  const now = Date.now();
  const throttled = now - (lastOnlineRequestAt.get(online.provider) ?? -Infinity) < 1000;
  if (throttled) {
    if (!online.request) toast('请间隔至少一秒再检索同一来源。');
    return;
  }
  cancelOnline();
  online.items = [];
  let submittedUrl;
  try { submittedUrl = onlineRequest(fields).url.href; }
  catch (error) { online.status = 'idle'; online.message = error.message; updateOnlineResults(); return; }
  lastOnlineRequestAt.set(online.provider, now);
  const request = new AbortController();
  online.request = request;
  online.submittedUrl = submittedUrl;
  online.status = 'loading'; online.message = `正在检索 ${ONLINE_SOURCES[online.provider]}…`; updateOnlineResults();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; request.abort(); }, 12000);
  try {
    const result = await fetchOnlineCitations(fields, { signal: request.signal });
    if (online.request !== request) return;
    if (request.signal.aborted) throw new Error();
    Object.assign(online, result, { status: 'ready' });
    if (interests.read().weight) {
      const terms = onlineTerms(fields, result.items.filter(p => !feedbackBlocked(p)));
      if (terms.length) interests.update({ terms });
    }
  } catch (error) {
    if (online.request !== request) return;
    const source = ONLINE_SOURCES[online.provider];
    online.status = 'error';
    online.message = timedOut ? `${source} 检索超时。可重试或切换来源。`
      : error.rateLimited ? `${error.message}也可切换来源。` : `暂时无法读取 ${source} 的检索结果。可稍后重试或切换来源。`;
  } finally {
    clearTimeout(timer);
    if (online.request === request) {
      const cancelHadFocus = document.activeElement === $('#online-cancel');
      online.request = null;
      updateOnlineResults();
      if (cancelHadFocus) $('#online-submit')?.focus({ preventScroll: true });
    }
  }
}
function comparisonShelf(paper) {
  const citation = paper.catalogPreview ? catalogAbstracts.citationFor(paper) : paper.provider ? onlineCitation(paper) : null;
  const resolve = paperReferenceLookup('bookmarks');
  const local = savedPaperSignals(state.papers, earlierIndex, state.bookmarks, [], resolve).bookmarks;
  const bookmarks = state.bookmarks.filter(id => !resolve(id));
  return comparisonBookmark(paper, { citation, local, bookmarks, online: onlineCitations, bound: boundPaperIds('bookmarks') });
}
function comparedShelf(rows, picks) {
  if (!rows || state.containsImported || !shelfUnchanged()) return null;
  if (rows[0]?.section === 'preview') {
    const online = comparisonCitations(rows, picks, { online: onlineCitations, lookup: comparisonShelf });
    return online && { online };
  }
  const bookmarks = comparisonBookmarks(rows, {
    bookmarks: state.bookmarks, resolve: paperReferenceLookup('bookmarks'), lookup: comparisonShelf,
  });
  return bookmarks && { bookmarks };
}
function saveComparedGroup(rows, picks) {
  const next = comparedShelf(rows, picks);
  if (!next) return '题录或收藏状态已变化，本次未保存。请刷新后重新核对。';
  if (next.online) {
    const error = persistOnlineShelf(next.online);
    if (error) return error;
  } else {
    const status = savePaperReferences('bookmarks', next.bookmarks);
    if (status !== 'saved') return referenceSaveMessage('bookmarks', status);
  }
  render({ preserveFocus: false });
  return '';
}
function saveComparedPaper(paper) {
  const target = comparisonShelf(paper);
  if (target.status === 'saved') return '';
  if (target.status === 'conflict') return '编号与已有收藏重合，请先到我的收藏核对原记录。';
  if (target.status !== 'available') return '原题录已更新，请重新核对后收藏。';
  if (target.citation) {
    const error = writeOnlineShelf(target.citation.id, target.citation);
    if (error) return error;
  } else {
    const references = togglePaperReference(state.bookmarks, paper.id, paperReferenceLookup('bookmarks'));
    if (references.length !== state.bookmarks.length + 1) return '无法核对本机题录，请重新查找。';
    const status = savePaperReferences('bookmarks', references);
    if (status !== 'saved') return referenceSaveMessage('bookmarks', status);
  }
  render({ preserveFocus: false });
  return '';
}
function writeOnlineShelf(id, citation) {
  if (protectedStorageKeys.has('onlineCitations')) return '在线收藏受保护，请先处理本机数据恢复提示。';
  if (citation && onlineCitations.length >= ONLINE_SAVE_LIMIT) return '在线收藏已达 200 条，请先取消一条。';
  const items = citation ? [...onlineCitations, citation] : onlineCitations.filter(item => item.id !== id);
  return persistOnlineShelf(items);
}
function persistOnlineShelf(items) {
  const result = persistOnlineCitations(browserStorage, items, onlineCitationsRaw, storageKey);
  if (result.status !== 'saved') return result.status === 'changed' ? '在线收藏已在其他页面更改，请刷新后重试。' : '浏览器未能保存，在线收藏未更改。';
  onlineCitationsRaw = result.raw;
  onlineCitations = items;
  return '';
}
function toggleOnlineCitation(id) {
  const savedIndex = onlineCitations.findIndex(item => item.id === id);
  const saved = savedIndex >= 0;
  const fromDiscovery = inPersonalScope('discovery') || state.view === 'sources' || (state.view === 'recommendations' && quickReading);
  const list = state.view === 'library' ? catalogVisible : fromDiscovery ? discovery?.items : online.items;
  const selected = list?.find(item => item.id === id);
  const citation = fromDiscovery ? onlineCitation(selected)
    : state.view === 'library' ? catalogAbstracts.forBookmark(selected) : selected;
  if (!saved && !citation) return;
  const removed = onlineCitations[savedIndex];
  const error = writeOnlineShelf(id, saved ? null : citation);
  if (error) { toast(error); return; }
  if (removed && state.view === 'bookmarks') catalogAbstracts.stop(removed);
  if (state.view === 'online') {
    updateOnlineResults();
    updateBookmarkNav();
  }
  else {
    render();
    if (state.view === 'bookmarks' && document.activeElement === document.body) {
      const toggles = document.querySelectorAll('#online-saved [data-online-save]');
      const neighbor = toggles[Math.min(savedIndex, toggles.length - 1)];
      (neighbor || $('#main'))?.focus({ preventScroll: true });
    }
  }
  toast(saved ? '已取消在线收藏。' : '已收藏在线文献。');
}

// A single search can show many historical records. Reuse one set of
// excluded identifiers for each group of immutable library snapshots.
let feedbackCache;
function activeFeedback() {
  const shared = [libraryMeta?.papers, earlierIndex?.papers];
  const other = [state.papers, online.items, onlineCitations, discovery?.items, discovery?.history];
  const sources = [...shared, ...other];
  const changed = !feedbackCache || sources.some((src, i) => src !== feedbackCache.sources[i]);
  if (changed || feedbackCache.raw !== recommendationVotes) {
    feedbackCache = { sources, raw: recommendationVotes,
      excluded: changed ? excludedRecommendationIds(...sources) : feedbackCache.excluded,
      votes: pmcVoteView(recommendationVotes, shared, ...other) };
  }
  return feedbackCache;
}
function feedbackBlocked(paper, feedback = activeFeedback()) {
  return holdFromRecommendations(paper) || feedback.excluded.has(recommendationId(paper));
}
function voteFor(votes, id) {
  return votes.find(vote => vote.id === id || vote.pmcId === id);
}
function voteButtons(paper, onlineCitation = false) {
  const id = recommendationId(paper);
  const feedback = activeFeedback();
  if (!id || feedbackBlocked(paper, feedback)) return '';
  const vote = voteFor(feedback.votes, id);
  const thumb = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 10h-3v10h3m0-10 5-7c2 0 2 2 1 6h5a2 2 0 0 1 2 3l-2 6a3 3 0 0 1-3 2H7V10Z"/></svg>';
  return `<div class="vote-controls" role="group" aria-label="阅读偏好：${esc(paper.title)}">${[[1, '喜欢'], [-1, '不喜欢']].map(([choice, label]) =>
    `<button type="button" class="paper-action" data-action="${onlineCitation ? 'online-recommendation-vote' : 'recommendation-vote'}" data-vote="${choice}" data-vote-paper="${esc(paper.id)}" aria-label="${label}：${esc(paper.title)}" aria-pressed="${vote?.choice === choice}"><span class="${choice < 0 ? 'thumb-down' : ''}">${thumb}</span>${label}</button>`).join('')}</div>`;
}
function shortlistToggle() {
  const changed = quickReading === 'changes';
  const description = changed
    ? '按上次记录查当前库的新收录和补齐摘要，包含较早发表的论文。'
    : `从关注方向中挑选近 ${SHORTLIST_DAYS} 天有摘要的文献。`;
  return `<div class="shortlist-toggle">
    <div><strong>5 分钟速览${changed ? ' · 进度后变化' : ''}</strong><p>${description}最多 ${SHORTLIST_LIMIT} 篇。</p></div>
    <div class="shortlist-actions">
      ${changed ? catchupButton() : ''}
      ${currentChanges() ? `<button type="button" class="button" id="shortlist-changes" data-action="shortlist-changes">${changed ? '看近 14 天' : '进度后变化'}</button>` : ''}
      <button type="button" class="button ${quickReading ? '' : 'dark'}" id="shortlist-toggle" data-action="shortlist-toggle" aria-pressed="${Boolean(quickReading)}">${quickReading ? '返回推荐' : '跨来源选读'}</button>
    </div>
  </div>`;
}
const weightNames = ['关闭并清除', '较轻', '标准', '较强'];
function interestImpact(prefs, hasFeedback, shown, compare) {
  const choices = [];
  if (prefs.items.length) choices.push(['search', '全部检索词']);
  if (hasFeedback) choices.push(['positive', '喜欢、精选和收藏']);
  for (const term of prefs.items.map(interestLabel)) choices.push(['term:' + term, '检索词「' + term + '」']);
  if (!choices.length || !shown.length) return '';
  const selected = $('#interest-controls')?.open && $('#interest-compare')?.value;
  const choice = choices.find(([key]) => key === selected);
  let summary = '', moves = '';
  if (choice) {
    const { alternative, matches } = compare(selected);
    const result = firstPageImpact(shown, alternative);
    if (!result) summary = '暂时无法对比，请重新载入。';
    else {
      const { size, entered, higher } = result;
      summary = higher.length
        ? `前 ${size} 篇中有 ${higher.length} 篇排名上升，${entered} 篇新入选。`
        : `前 ${size} 篇的顺序没有变化。`;
      if (matches !== undefined) {
        const target = selected === 'search' && prefs.items.length > 1 ? '至少一组检索词' : '所选检索词';
        summary += `<p class="help" id="impact-matches">当前筛选下的 ${alternative.length} 篇候选中，${matches} 篇命中${target}。</p>`;
      }
      if (higher.length) moves = `<p class="help">暂不计入时的名次 → 当前名次</p>
        <ol class="interest-moves">${higher.map(({ paper, from, to }) => {
          const zh = displayMode === 'bilingual' && readingAvailability(paper, translations).translation?.titleZh;
          return `<li><span>${from} → ${to}</span><button type="button" data-paper="${esc(paper.id)}">${esc(zh || paper.title)}</button></li>`;
        }).join('')}</ol>`;
    }
  }
  return `<div class="interest-preview"><label for="interest-compare">查看对推荐的影响</label>
    <select id="interest-compare" aria-describedby="impact-note impact-summary" aria-controls="impact-result">
      <option value="">选择对比项</option>
      ${choices.map(([key, name]) => `<option value="${esc(key)}" ${choice?.[0] === key ? 'selected' : ''}>${esc(name)}</option>`).join('')}
    </select>
    <p class="help" id="impact-note">模拟暂不计入所选项，保留当前筛选和“不喜欢”反馈。不会更改推荐和偏好。</p>
    <div id="impact-result"><div id="impact-summary" role="status">${summary}</div>${moves}</div>
  </div>`;
}
function interestControls(prefs, impact) {
  const { weight, picks, items, unavailable } = prefs;
  const label = weight ? `${weightNames[weight]} · 近期 ${items.length} ${items.some(item => item.also) ? '组' : '个词'}` : '检索已关闭';
  return `<details id="interest-controls"><summary id="interest-summary">推荐权重 · ${unavailable ? '不可用' : label}</summary>
    ${unavailable ? '<p>无法读取本机检索偏好，已暂停使用。重置只处理检索权重和精选开关。</p><button type="button" class="button small" data-action="interest-reset">重置检索偏好</button>' : `
    <div class="interest-options">
      <label>近期检索 <select id="interest-weight">${weightNames.map((name, i) => `<option value="${i}" ${weight === i ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
      <label><input type="checkbox" id="interest-picks" ${picks ? 'checked' : ''}> 用人工精选推荐相似文献</label>
    </div>
    <p>${weight ? `每 8 篇最多因检索换入 ${weight} 篇。题名匹配权重是摘要的 2 倍，14 天内逐日减弱。${items.some(item => item.also) ? '同组词须在同一篇中全部命中。' : ''}` : '已停止记录检索词。'}</p>
    <details class="interest-guide"><summary>权重如何计算</summary>
      ${weight ? '<p>站内检索按回车、离开搜索框或带词转查，以及在线提交有结果后，本机最多保留 12 个命中题名或摘要的正向词。总库检索中的两栏关键词或 AND 条件会按同一篇的命中词成组计分。多组命中同一篇时，取最强的一项。</p>' : ''}
      <p>前 8 篇中，喜欢、精选和收藏合计最多换入 4 篇。其余文章也会按你的偏好调整顺序。已读、主题、语言筛选和“不喜欢”在对比时保持一致。</p>
      <p>喜欢和不喜欢优先影响相似题名。${weight ? '相似题名未直接加分时，相关的喜欢、精选、收藏可分别把检索加分提高到 2 倍、1.6 倍、1.25 倍，取最高一项。' : '检索加分当前已关闭。'}${items.length ? '要停用某个检索词，可在下方移除。' : ''}</p>
    </details>
    ${impact}
    ${items.length ? `<div class="interest-terms">${items.map(interestLabel).map(term => `<button type="button" class="button small" data-action="interest-remove" data-term="${esc(term)}" aria-label="从推荐中移除 ${esc(term)}">${esc(term)} ×</button>`).join('')}
      <button type="button" class="button small" data-action="interest-clear">清空检索影响</button></div>` : ''}`}
  </details>`;
}
function changeInterests(change, focusId = 'interest-summary') {
  const saved = interests.update(change);
  state.page = 1;
  render();
  const control = $('#interest-controls');
  if (control) {
    control.open = true;
    (document.getElementById(focusId) || $('#interest-summary')).focus({ preventScroll: true });
  }
  toast(saved ? '已按当前偏好重新排序。' : '未能更新本机偏好，请检查浏览器存储。');
}
function rememberSearch(input) {
  if (!pendingSearch || composingSearch || input.value !== state.search) return;
  pendingSearch = false;
  if (!state.search.trim() || !interests.read().weight) return;
  let result;
  if (state.view === 'topics' && personalTopicMode === 'results') {
    const topic = localTopics.find(t => t.id === viewedLocalTopic);
    if (topic) result = personalMatches(topic)[personalScope];
  } else if (['overview', 'earlier', 'bookmarks'].includes(state.view)) result = readerResults();
  rememberMatches(result, translations);
}
function eligibleTerms(result, catalog) {
  if (!interests.read().weight) return [];
  return confirmedTerms(result, catalog, feedbackBlocked);
}
function rememberMatches(result, catalog) {
  const terms = eligibleTerms(result, catalog);
  return terms.length > 0 && interests.update({ terms });
}
function rememberDiscovery(input) {
  if (pendingDiscovery !== input || input.value !== discoveryFilters.query) return;
  pendingDiscovery = null;
  if (discovery && input.value.trim() && interests.read().weight) rememberMatches(discoveryMatches(discoveryFilters, true));
}
// Only an explicit jump with a query can learn from a newly loaded scope.
// Background previews, retries, edits and navigating away cancel that intent.
function startScopeSearch(view) {
  if (!state.search.trim() || !interests.read().weight) return;
  scopeSearch = { view, query: state.search };
  finishScopeSearch(view);
}
function finishScopeSearch(view) {
  if (scopeSearch?.view !== view || state.view !== view) return;
  const source = view === 'sources';
  const status = source ? discoveryStatus : earlierStatus;
  if (status === 'loading') return;
  const { query } = scopeSearch;
  scopeSearch = null;
  if (status !== 'ready' || query !== (source ? discoveryFilters.query : state.search)) return;
  if (source) rememberMatches(discoveryMatches(discoveryFilters, true));
  else rememberMatches(readerResults(), translations);
}
function searchReason(match) {
  return match ? `近期检索「${match.term}」 · ${match.inTitle ? '题名' : '摘要'}匹配${match.source ? ' · 相关文献已' + match.source : ''}` : '';
}
function shortlistContent(at, enabledTopics, terms, bookmarks, isRead, prefs, picks, archiveNote) {
  const day = beijingDay(at);
  const changes = quickReading === 'changes' ? currentChanges() : null;
  if (quickReading === 'changes' && !changes) return `${shortlistToggle()}<p role="status">暂时无法核对进度，已保留原记录。</p>`;
  const available = !changes && discoveryStatus === 'ready' && discovery?.through === day;
  const extras = available ? discovery.items.filter(p => p.abstract && !p.previous) : [];
  const matches = localTopicMatches(state.papers.concat(extras), enabledTopics, translations);
  const rows = readingShortlist({ papers: state.papers, topics: state.settings.topics, extras, day, matches, bookmarks, changes,
    votes: activeFeedback().votes, knownPapers: recommendationReferences(), isRead, picks,
    catalog: translations, searches: searchScores(state.papers.concat(extras), prefs, translations) });
  const sources = new Set(rows.map(({ paper }) => paper.provider ? DISCOVERY_SOURCES[paper.provider] : paper.collection === 'PubMed' ? 'PubMed' : 'Europe PMC'));
  const directions = new Set(rows.map(row => row.focus));
  const note = changes ? `自 ${formatReaderTime(checkpoint.value.savedAt)} 记录后 · 仅计关注方向内有摘要的未读变化。${sharedAvailable ? '' : '正在使用上次可用的数据。'}`
    : available ? (discovery.sources.some(s => s.success < s.planned) ? '部分扩展来源未完整返回。速览只使用本批核对过的扩展题录。' : '')
    : discoveryStatus === 'loading' ? '正在核对扩展来源，先显示当前库。'
    : '扩展来源暂不可用或日期不同，当前仅显示主库。';
  const cards = rows.map(({ paper, focus, topicNames, score, bookmarkDays, pickDays, search, matched, change }, index) => {
    const words = topicNames.flatMap(name => terms.get(name) || []);
    const reason = searchReason(search) || (topicNames.length ? '匹配本机主题：' + topicNames.join('、')
      : pickDays ? '与精选题名相似：' + matched.join('、') : score > 0 || bookmarkDays ? '相似题名：' + matched.join('、') : '');
    const tag = `<div class="shortlist-label"><span>${String(index + 1).padStart(2, '0')}</span>${esc(topicOf(focus).name)}${change ? (change === 'added' ? ' · 新收录' : ' · 补齐摘要') : ''}${paper.provider && reason ? ' · ' + esc(reason) : ''}</div>`;
    const card = paper.provider ? onlineCitationCards([paper], () => words) : paperCard(paper, reason, words);
    return `<div class="shortlist-row">${tag}${card}</div>`;
  }).join('');
  return `<section class="settings-panel recommendation-page shortlist-panel">${shortlistToggle()}
    ${archiveNote}
    <p role="status">截至 ${day} · ${rows.length} 篇 · ${directions.size} 个方向${sources.size ? ' · ' + [...sources].join('、') : ''}</p>
    ${note ? `<p role="status">${esc(note)}${!changes && discoveryStatus === 'failed' ? '<button type="button" class="button small" data-action="retry-discovery">重试</button>' : ''}</p>` : ''}
    <details><summary>为什么选这些文献</summary><p>${changes ? '只比较上次记录和当前公开主库。新收录表示上次库中没有该条目，与论文发表时间不同。补齐摘要表示上次无摘要、本次有摘要。' : '按文献库日期选取近两周的记录，扩展文献可展开原文摘要。'}仅限已关注方向。本机主题优先，兼顾方向和来源。排除已标记的撤稿、点过不喜欢的条目和已读记录。扩展摘要的已读标记对应当时的原文与版次。返回推荐可管理偏好。</p></details>
    ${shortlistUndoButton()}
    <div id="recommendation-list">${cards || (changes ? '<p>进度后暂无符合条件的未读变化。可切换到近 14 天继续阅读。</p>' : '<p>当前范围暂无可选的原文摘要。返回推荐可阅读其他题录。</p>')}</div>
  </section>`;
}
function recommendationReferences() {
  return (libraryMeta?.papers || []).concat(earlierIndex?.papers || [], discovery?.items || [], discovery?.history || [], online.items);
}
function recommendationArchive(saved) {
  const count = saved.pastBookmarks + saved.pastPicks;
  const info = count ? `已核对 ${saved.pastBookmarks} 条往期收藏、${saved.pastPicks} 条往期精选，作为相似文献的推荐依据。` : '';
  if (!saved.missing || earlierStatus === 'idle') return info ? `<p class="help">${info}</p>` : '';
  if (earlierStatus === 'loading') return '<p class="help" role="status">正在本机核对往期收藏与精选…</p>';
  if (earlierStatus === 'failed') return `<div class="earlier-notice" role="status"><span>往期记录暂不可用，已保留本机偏好。</span>
    <button class="button small" data-action="load-earlier">重新核对</button></div>`;
  return `<p class="help">${info}还有 ${saved.missing} 条记录未匹配，已保留原编号。</p>`;
}
function missingTopicLookup(count) {
  if (!historyReader || !sharedAvailable || state.origin !== 'live' || state.containsImported || samplePinned ||
      catalogExportJob || catalogDraft || state.search.trim()) return null;
  let topics;
  if (state.view === 'recommendations' && !quickReading && !recommendationBilingual && recommendationProgress === 'unread') {
    topics = localTopics.filter(topic => topic.enabled);
  } else if (state.view === 'topics' && personalTopicMode === 'results' && personalScope === 'current') {
    topics = localTopics.filter(topic => topic.id === viewedLocalTopic && topic.enabled);
  } else return null;
  if (count ?? localTopicMatches(state.papers, topics, translations).size) return null;
  return historyReader.topicLookup(topics);
}
function topicHistoryNotice(count) {
  const lookup = missingTopicLookup(count);
  if (!lookup) return '';
  const term = [lookup.query, lookup.within].filter(Boolean).join(' + ');
  return `<div class="topic-catalog-entry">
    <button type="button" class="button small" data-action="topic-history" aria-describedby="topic-history-help">历史快搜</button>
    <span class="help" id="topic-history-help">当前库没有匹配此主题的文献。点击后按题名和别名另查「${esc(term)}」，按需加载索引。</span></div>`;
}
function recommendationsPage() {
  const catchup = quickReading === 'catchup';
  const enabledTopics = localTopics.filter(topic => topic.enabled);
  const current = state.origin === 'live' && !state.containsImported && !samplePinned && snapshotTime(libraryMeta?.fetchedAt);
  const terms = new Map(enabledTopics.map(topic => [topic.name, localTopicHighlights(topic)]));
  const resolve = paperReferenceLookup('bookmarks');
  const prefs = interests.read();
  const isRead = paper => readMarksIndex.size && matchingReadMarks(readMarksIndex, readMarkFor(paper)).size;
  const saved = savedPaperSignals(state.papers, earlierIndex, state.bookmarks, prefs.picks ? state.selected : [], resolve);
  const comparable = catchup && current && currentChanges();
  if (current && (saved.missing || comparable) && earlierStatus === 'idle') void loadEarlierPapers(false);
  if (catchup && (!comparable || earlierStatus !== 'ready')) return catchupHeader(comparable);
  const { picks } = saved;
  const bookmarks = saved.bookmarks.concat(onlineCitations);
  const archiveNote = recommendationArchive(saved);
  if (quickReading && !catchup && current) return shortlistContent(current, enabledTopics, terms, bookmarks, isRead, prefs, picks, archiveNote);
  const pool = catchup ? archivedSinceCheckpoint(checkpoint.value, libraryMeta, earlierIndex?.papers) : state.papers;
  if (!pool) return catchupHeader(false);
  const builtIn = new Set(activePapers(pool).map(paper => paper.id));
  const matches = localTopicMatches(pool, enabledTopics, translations);
  const active = activeFeedback().votes;
  const matching = pool.filter(p => builtIn.has(p.id) || matches.has(p.id));
  const choices = catchup && new Map(active.map(v => [v.id, v.choice]));
  const eligible = catchup ? readableCatchup(matching, p => choices.get(recommendationId(p))) : readablePapers(matching);
  const now = Date.now();
  const searches = searchScores(pool, prefs, translations, now);
  const options = { bookmarks, picks, catalog: translations, searches, isRead,
    knownPapers: state.papers.concat(recommendationReferences(), bookmarks, picks) };
  const reading = { progress: recommendationProgress, isRead, bilingualOnly: recommendationBilingual,
    isBilingual: paper => readingAvailability(paper, translations).bilingual };
  const feed = (votes, settings, page) => recommendationFeed(eligible, votes, matches, settings, page, recommendationTopicsOnly, reading);
  const { shown, topicCount, candidateCount, remaining, counts, bilingualCount } = feed(active, options, state.page);
  const hasFeedback = picks.length || bookmarks.length || active.some(v => v.choice > 0);
  const impact = interestImpact(prefs, hasFeedback, shown, key => {
    const compared = { ...options };
    let votes = active;
    if (key === 'positive') {
      compared.bookmarks = [];
      compared.picks = [];
      votes = votes.filter(v => v.choice < 0);
    } else {
      const items = key === 'search' ? [] : prefs.items.filter(item => 'term:' + interestLabel(item) !== key);
      compared.searches = searchScores(pool, { ...prefs, items }, translations, now);
    }
    const alternative = feed(votes, compared, Infinity).shown;
    if (key === 'positive') return { alternative };
    // Count text matches independently of which interest wins a ranking tie.
    const candidates = alternative.map(row => row.paper);
    const scores = key === 'search' ? searches : searchScores(candidates, { ...prefs,
      items: prefs.items.filter(item => 'term:' + interestLabel(item) === key) }, translations, now);
    return { alternative, matches: candidates.filter(p => scores.has(p.id)).length };
  });
  const languageFilter = !bilingualCount && !recommendationBilingual ? '' : `<div class="tabs-row">
    <button type="button" class="button small ${recommendationBilingual ? 'dark' : ''}" id="recommendation-bilingual"
      data-action="recommendation-bilingual" aria-controls="recommendation-list" aria-pressed="${recommendationBilingual}">只看中英对照 · ${bilingualCount} 篇</button>
    ${recommendationBilingual ? `<span class="help">只显示已有译文，部分新文献会被隐藏。${displayMode === 'en' ? '顶部切换到中英对照可查看中文。' : ''}</span>` : ''}
  </div>`;
  const progressTabs = !counts.all ? '' : `<div class="tabs-row"><div class="tabs" role="group" aria-label="推荐阅读进度">
    ${[['unread', '未读'], ['read', '已读'], ['all', '全部']].map(([key, name]) => `<button type="button"
      class="tab ${recommendationProgress === key ? 'active' : ''}" data-recommendation-progress="${key}"
      aria-controls="recommendation-list" aria-pressed="${recommendationProgress === key}">${name}<span class="reader-tab-count">${counts[key]}</span></button>`).join('')}
    </div></div>`;
  const noResults = recommendationBilingual && !bilingualCount ? '此范围暂无匹配原文的译文。取消「只看中英对照」可查看其他文献。'
    : !counts.all ? (recommendationTopicsOnly ? '本机主题暂无匹配文献。' : catchup ? '这两次主库之间暂无符合条件的往期补读。' : '当前关注方向暂无可推荐文献。')
    : recommendationProgress === 'read' ? '暂无已读记录，可切换到未读继续浏览。' : '此范围的推荐已全部读过，可切换到已读回看。';
  const topicNote = !recommendationTopicsOnly && shown.some(row => row.topicPriority) ? '首批推荐最多补入 2 篇匹配本机主题的近期未读论文。' : '';
  const topicFilter = recommendationTopicsOnly || (topicCount > 0 && topicCount < candidateCount)
    ? `<div class="tabs-row"><div class="tabs" role="group" aria-label="推荐范围">
        <button type="button" class="tab ${recommendationTopicsOnly ? '' : 'active'}" data-action="recommendation-all" aria-controls="recommendation-list" aria-pressed="${!recommendationTopicsOnly}">全部推荐</button>
        <button type="button" id="recommendation-topics" class="tab ${recommendationTopicsOnly ? 'active' : ''}" data-action="recommendation-topics" aria-controls="recommendation-list" aria-pressed="${recommendationTopicsOnly}">只看本机主题<span class="reader-tab-count">${topicCount}</span></button>
      </div></div>` : '';
  return `<section class="settings-panel recommendation-page">${catchup ? catchupHeader(true) : current ? shortlistToggle() : ''}<p>${topicNote}「喜欢」和「不喜欢」优先于精选、收藏和检索。${catchup ? '' : '标为「不喜欢」的论文排在本次推荐末尾。'}偏好仅在本机生效，可随时撤回。</p>
    ${archiveNote}${interestControls(prefs, impact)}
    ${recommendationVotes.length ? `<details id="recommendation-votes"><summary id="recommendation-votes-summary">管理已标记偏好（${recommendationVotes.length} 条）</summary><ul>${recommendationVotes.map(vote => `<li>${esc(vote.title)} · ${vote.choice === 1 ? '喜欢' : '不喜欢'} <button class="button small" data-action="clear-recommendation-vote" data-vote-id="${esc(vote.id)}">撤回</button></li>`).join('')}</ul></details>` : ''}
    ${topicHistoryNotice(matches.size)}
    ${topicFilter}${languageFilter}${progressTabs}${catchup ? shortlistUndoButton() : ''}
    <div id="recommendation-list">${shown.map(({ paper, score, bookmarkDays, pickDays, search, matched, date, topicNames, topicPriority, weakTitle }) => paperCard(paper, [
      !Number.isFinite(date) ? '发表日期未提供' : weakTitle ? `题名只匹配常见词 ${matched[0]} · 略微提高优先级`
        : score ? `题名相似词：${matched.join('、')} · 阅读偏好${score > 0 ? '提高' : '降低'}优先级`
        : search ? searchReason(search) : pickDays ? `与精选题名相似：${matched.join('、')}`
          : bookmarkDays ? `与收藏题名相似：${matched.join('、')}` : topicNames.length ? '' : '按发表时间排序',
      topicNames.length ? (topicPriority ? '未读优先 · ' : '') + '匹配本机主题：' + topicNames.join('、') : '',
    ].filter(Boolean).join(' · '), topicNames.flatMap(name => terms.get(name) || []))).join('')}</div>
    ${shown.length ? '' : `<p role="status">${noResults}</p>`}
    ${remaining ? `<button class="load-more" id="recommendation-more" data-action="recommendation-more">再看 ${Math.min(RECOMMENDATION_PAGE_SIZE, remaining)} 篇</button>` : ''}</section>`;
}
function updateRecommendationVote(id, choice, paper = null) {
  if (paper && choice && holdFromRecommendations(paper)) return;
  if (protectedStorageKeys.has('recommendationVotes')) { toast('推荐偏好受保护，请先处理本机数据恢复提示。'); return; }
  const existing = voteFor(choice ? activeFeedback().votes : recommendationVotes, id);
  if (choice === 0 && !existing) return;
  if (!existing && recommendationVotes.length >= RECOMMENDATION_VOTE_LIMIT) { toast('偏好记录已达上限，请先撤回一条。'); return; }
  const { next, removed } = changeRecommendationVote(recommendationVotes, existing?.id || id, choice, paper, existing?.storedId);
  const result = persistRecommendationVotes(browserStorage, next, recommendationVotesRaw, storageKey);
  if (result.status !== 'saved') { toast(result.status === 'changed' ? '其他页面已更改推荐偏好，请刷新后重试。' : '浏览器未能保存推荐偏好。'); return; }
  recommendationVotes = next;
  recommendationVotesRaw = result.raw;
  if (state.view === 'online') {
    updateOnlineResults();
    toast(removed ? '已撤回偏好。' : '已更新推荐偏好。');
    return;
  }
  const management = $('#recommendation-votes');
  const list = $('#recommendation-list');
  const active = document.activeElement;
  const withdrawalSelector = 'button[data-action="clear-recommendation-vote"]';
  const withdrawalIndex = management?.open && removed && active?.dataset.voteId === id
    ? [...management.querySelectorAll(withdrawalSelector)].indexOf(active) : -1;
  const previousIndex = active?.dataset.action === 'recommendation-vote' && list?.contains(active)
    ? [...list.querySelectorAll('.paper-card')].indexOf(active.closest('.paper-card')) : -1;
  if (list && dialogRecommendationOpener && $('#paper-dialog').open && paper?.id === dialogPaperId) {
    const index = [...list.querySelectorAll('.paper-card .paper-title')].findIndex(button => button.dataset.paper === dialogPaperId);
    if (index >= 0) dialogRecommendationIndex = index;
  }
  render();
  if ($('#paper-dialog').open) refreshPaperDialogActions();
  else if (withdrawalIndex >= 0) {
    const buttons = $('#recommendation-votes')?.querySelectorAll(withdrawalSelector);
    const nearest = buttons?.[Math.min(withdrawalIndex, buttons.length - 1)];
    (nearest || $('#main'))?.focus();
  }
  else if (document.activeElement === document.body) {
    if (previousIndex < 0 || !focusNewResults($('#recommendation-list'), previousIndex)) {
      ($('#recommendation-votes-summary') || $('#main'))?.focus();
    }
  }
  toast(removed ? '已撤回偏好。' : '已更新推荐偏好。');
}

function draftPhrases() {
  return topicDraft.phrases.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}
function topicPreviewText() {
  const phrases = draftPhrases();
  if (!phrases.length) return '输入词组后可预览对应词和匹配篇数。';
  if (phrases.length > 12 || phrases.some(t => t.length > 100)) return '最多 12 个词组，每个不超过 100 字。';
  const preview = localTopicPreview(state.papers, phrases, translations, topicDraft);
  if (!preview) return '请核对词组格式。';
  const { direct, total, extraTerms, partial, whole } = preview;
  const comparison = `当前库 · 包含匹配 ${partial} 篇，英文整词 ${whole} 篇。`;
  if (!extraTerms.length) return comparison;
  return `${comparison}原词匹配 ${direct} 篇，联查 ${total} 篇（多 ${total - direct} 篇）。对应词包括 ${extraTerms.join('、')}。`;
}
function updateTopicPreview() {
  const preview = $('#local-topic-preview');
  if (preview) preview.textContent = topicPreviewText();
}
const searchPersonal = createTopicSearch();
let personalExpanded = false, personalScope = 'current', visibleTopicPool;
function inPersonalScope(name) {
  return state.view === 'topics' && personalTopicMode === 'results' && personalScope === name;
}
function personalMatches(topic) {
  if (personalExpanded) paperReferenceLookup('bookmarks');
  return searchPersonal(topic, {
    current: state.papers, translations, query: state.search,
    earlier: personalExpanded && earlierStatus === 'ready' ? earlierIndex?.papers : null,
    discovery: personalExpanded && discoveryStatus === 'ready' ? discovery?.items : null,
  });
}
function personalScopeButtons(all) {
  if (!personalExpanded) return '<button class="button small" id="more-topic-sources" data-action="expand-personal">查往期和扩展来源</button><span class="help">只加载本站公开数据，不发送主题词。</span>';
  function button(scope, name, status) {
    const result = all[scope];
    if (!result) return status === 'failed'
      ? `<button class="button small" id="personal-${scope}" data-action="expand-personal">${name}暂不可用 · 重试</button>`
      : `<span class="help">${name}读取中…</span>`;
    return `<button id="personal-${scope}" class="button small" aria-pressed="${personalScope === scope}" data-action="personal-scope" data-scope="${scope}">${name}${result.error ? '' : ' ' + result.papers.length}</button>`;
  }
  return button('current', '当前库') + button('earlier', '往期', earlierStatus) + button('discovery', '扩展来源', discoveryStatus);
}
function refreshPersonalScopes() {
  const panel = $('#personal-scopes');
  if (!panel || !personalExpanded) return;
  const topic = localTopics.find(t => t.id === viewedLocalTopic);
  if (!topic) return;
  const all = personalMatches(topic);
  const focus = panel.contains(document.activeElement) && document.activeElement.id;
  if (visibleTopicPool !== all[personalScope]?.pool) {
    $('#personal-feed').innerHTML = personalResults(topic, all);
  } else panel.innerHTML = personalScopeButtons(all);
  if (focus) (document.getElementById(focus) || $('#personal-current'))?.focus({ preventScroll: true });
}
function personalResults(topic, all = personalMatches(topic)) {
  if (!all[personalScope]) personalScope = 'current';
  const results = all[personalScope];
  const { pool } = results;
  visibleTopicPool = pool;
  const extra = personalScope === 'discovery';
  const visible = results.papers.slice(0, localTopicPage * 8);
  const terms = localTopicHighlights(topic);
  const highlight = p => [...(results.matchedTerms?.(p) || []), ...terms];
  const cards = extra ? onlineCitationCards(visible, highlight) : visible.map(p => paperCard(p, null, highlight(p))).join('');
  const empty = results.error || (pool.length ? '这个主题内没有符合二次检索的文献。' : '此范围暂无匹配。可切换范围、编辑主题或去在线检索。');
  const count = extra ? '条' : '篇';
  return `<div id="personal-scopes" aria-live="polite">${personalScopeButtons(all)}</div>
    ${extra ? discoveryDateNote() + '<p class="help">扩展来源按题名和可用摘要匹配。收藏后在「我的收藏」的在线收藏中查看。</p>' : ''}
    <h2 id="local-topic-results-title" tabindex="-1" role="status">${extra ? '匹配题录' : '匹配文献'} · ${results.papers.length} ${count}</h2>
    ${state.search.trim() ? `<p class="help">在本主题 ${pool.length} ${count}内检索 · <button class="button small" data-action="clear-personal-query">清除检索</button></p>` : ''}
    ${topicHistoryNotice(pool.length)}
    <div id="local-topic-results">${cards || `<p role="status">${esc(empty)}</p>`}</div>
    ${visible.length < results.papers.length ? `<button class="load-more" data-action="local-topic-more">再看 8 ${count}</button>` : ''}`;
}
function personalTopicPage() {
  if (personalTopicMode === 'editor') return localTopicsContent();
  const topic = personalTopicMode === 'results' && localTopics.find(t => t.id === viewedLocalTopic);
  if (!topic) return topicsPage() + localTopicsContent();
  const choices = localTopicOnlineChoices(topic);
  const expanded = localTopicTerms(topic);
  return `<section class="settings-panel personal-workspace" aria-label="我的主题">
    <div class="personal-head"><div><h2>${esc(topic.name)}</h2><p>${topic.enabled ? '参与本机推荐' : '已停用推荐，仍可检索'} · ${topic.bilingual ? '中英联查' : '原词匹配'}${topic.wholeWords ? ' · 英文整词' : ''}</p></div>
      <div class="settings-buttons"><button class="button small" data-action="edit-personal-topic">编辑主题</button>
      <button class="button small" data-view="topics">管理主题</button></div></div>
    <div class="personal-phrases">${expanded.map(t => `<span>${esc(t)}</span>`).join('')}</div>
    <div class="topic-catalog-entry"><button id="personal-catalog" class="button small dark" data-action="personal-catalog">按主题查总库</button>
      <span class="help">含历史题录，沿用主题设置和检索词。只在本机匹配。</span></div>
    <div class="personal-online"><label for="personal-online-terms">库外检索</label>
      <select id="personal-online-terms">${choices.map((item,i) => `<option value="${i}">${esc(item.label)}</option>`).join('')}</select>
      <button class="button small dark" data-action="prepare-personal-search">去在线检索</button></div>
    <p class="help">${choices.length > 1 && !choices[0].fields.anyPhrases ? '本主题需逐词检索，请先选一项。' : ''}仅预填词组，点击在线检索页的「检索」后才发送给所选来源。</p>
  </section><section id="personal-feed">${personalResults(topic)}</section>`;
}
function openPersonalTopic(id) {
  if (!localTopics.some(topic => topic.id === id)) return;
  viewedLocalTopic = id; localTopicPage = 1;
  personalScope = 'current'; personalExpanded = false;
  navigate('topics', { personal: 'results' });
}
function preparePersonalSearch() {
  const topic = localTopics.find(t => t.id === viewedLocalTopic);
  if (!topic || personalTopicMode !== 'results') return;
  const choice = localTopicOnlineChoices(topic)[$('#personal-online-terms')?.selectedIndex];
  if (!choice) return;
  cancelOnline();
  readerReturnContext = null;
  Object.assign(online, { provider: 'europepmc', fields: { ...choice.fields }, items: [], hitCount: null,
    status: 'idle', submittedUrl: null, message: '已从我的主题预填，尚未发送。请确认检索条件。' });
  navigate('online');
  $(choice.fields.anyPhrases ? '#online-anyPhrases' : '#online-terms')?.focus();
}
function localTopicsContent() {
  const matches = localTopicMatches(state.papers, localTopics, translations);
  const selected = localTopics.find(topic => topic.id === viewedLocalTopic);
  const phrases = selected ? localTopicHighlights(selected) : [];
  const papers = selected ? state.papers.filter(paper => matches.get(paper.id)?.includes(selected.name)) : [];
  const shown = papers.slice(0, localTopicPage * 8);
  return `<section class="settings-panel" aria-labelledby="local-topics-title"><h2 id="local-topics-title">本机关注主题</h2>
    <p>每行一个词组，最多 12 行。原文或对应译文的题名、摘要命中任一词组即可。启用后参与推荐，关键词仅保存在本机。</p>
    <form id="local-topic-form" class="online-search-fields">
      <label for="local-topic-name"><span>主题名称</span><input id="local-topic-name" name="name" maxlength="60" value="${esc(topicDraft.name)}" required></label>
      <label for="local-topic-phrases"><span>关键词或词组（每行一个）</span><textarea id="local-topic-phrases" name="phrases" maxlength="1212" rows="4" required>${esc(topicDraft.phrases)}</textarea></label>
      <div class="topic-language">
        <label><input id="local-topic-bilingual" type="checkbox" name="bilingual" aria-describedby="local-topic-preview" ${topicDraft.bilingual ? 'checked' : ''}>中英文对应词联查</label>
        <label><input id="local-topic-whole" type="checkbox" name="wholeWords" aria-describedby="local-topic-whole-help local-topic-preview" ${topicDraft.wholeWords ? 'checked' : ''}>英文整词匹配</label>
        <p class="help" id="local-topic-whole-help">适合 AI 等缩写。可匹配 AI-assisted，跳过 chain。词尾变化也会被排除。仅用于站内主题。</p>
        <p class="help" id="local-topic-preview" role="status">${esc(topicPreviewText())}</p>
      </div>
      <div class="settings-buttons"><button id="local-topic-save" class="button dark" type="submit">${topicDraft.id ? '保存修改' : '添加主题'}</button>
      ${topicDraft.id ? '<button class="button" type="button" data-action="cancel-local-topic">取消编辑</button>' : ''}</div>
    </form>
    <div>${localTopics.map(topic => {
      const id = esc(topic.id), count = [...matches.values()].filter(names => names.includes(topic.name)).length;
      return `<article class="source-card"><div><h3>${esc(topic.name)}</h3><p>${esc(topic.phrases.join(' · '))}</p><p>${topic.enabled ? '已启用' : '已停用'}${topic.bilingual ? ' · 中英联查' : ''}${topic.wholeWords ? ' · 英文整词' : ''} · 匹配 ${count} 篇</p>
        <div class="settings-buttons"><button class="button small" data-action="view-local-topic" data-local-topic="${id}">查看匹配文献</button>
        <button class="button small" data-action="edit-local-topic" data-local-topic="${id}">编辑</button>
        <button class="button small" data-action="toggle-local-topic" data-local-topic="${id}">${topic.enabled ? '停用' : '启用'}</button>
        <button class="button small" data-action="remove-local-topic" data-local-topic="${id}">删除</button></div></div></article>`;
    }).join('')}</div>
    ${selected ? `<h3 id="local-topic-results-title" tabindex="-1">${esc(selected.name)} · ${papers.length} 篇</h3><div id="local-topic-results">
      ${shown.map(paper => paperCard(paper, null, phrases)).join('') || '<p>当前已载入文献中没有匹配项。</p>'}</div>
      ${shown.length < papers.length ? '<button class="load-more" data-action="local-topic-more">再看 8 篇</button>' : ''}` : ''}</section>`;
}
function saveLocalTopicItems(items) {
  if (protectedStorageKeys.has('localTopics')) { toast('本机关注主题受保护，请先核对恢复提示。'); return false; }
  const result = persistLocalTopics(browserStorage, items, localTopicsRaw, storageKey);
  if (result.status !== 'saved') { toast(result.status === 'changed' ? '其他页面已更改主题，请刷新后再试。' : '主题未能保存，请检查本机存储。'); return false; }
  localTopics = items;
  localTopicsRaw = result.raw;
  return true;
}
function submitLocalTopic() {
  const existing = localTopics.find(topic => topic.id === topicDraft.id);
  if (!existing && localTopics.length >= LOCAL_TOPIC_LIMIT) { toast('本机关注主题最多 20 个。'); return; }
  const id = existing?.id ?? Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');
  const candidate = localTopicSnapshot({ id, name: topicDraft.name, phrases: draftPhrases(), enabled: existing?.enabled ?? true,
    bilingual: topicDraft.bilingual === true, wholeWords: topicDraft.wholeWords === true });
  if (!candidate) { toast('请输入主题名称和 1 到 12 个关键词或词组，每行最多 100 字。'); return; }
  const next = existing ? localTopics.map(topic => topic.id === id ? candidate : topic) : [...localTopics, candidate];
  if (restoreLocalTopics(next).skipped) { toast('已有同名主题。'); return; }
  if (!saveLocalTopicItems(next)) return;
  topicDraft = { id: null, name: '', phrases: '' };
  if (personalTopicMode === 'editor') openPersonalTopic(id);
  else renderReaderControl('local-topic-name');
  toast('已保存本机关注主题。');
}
function changeLocalTopic(action, id) {
  const topic = localTopics.find(item => item.id === id);
  if (!topic) return;
  if (action === 'view-local-topic') {
    viewedLocalTopic = id; localTopicPage = 1; renderReaderControl('local-topic-results-title'); return;
  }
  if (action === 'edit-local-topic') {
    topicDraft = { id, name: topic.name, phrases: topic.phrases.join('\n'), bilingual: topic.bilingual === true, wholeWords: topic.wholeWords === true };
    renderReaderControl('local-topic-name'); return;
  }
  const remove = action === 'remove-local-topic';
  const next = remove ? localTopics.filter(item => item.id !== id)
    : localTopics.map(item => item.id === id ? { ...item, enabled: !item.enabled } : item);
  if (!saveLocalTopicItems(next)) return;
  if (remove && topicDraft.id === id) topicDraft = { id: null, name: '', phrases: '' };
  if (remove && viewedLocalTopic === id) { viewedLocalTopic = null; localTopicPage = 1; }
  if (remove) renderReaderControl('local-topic-name'); else render();
  toast(remove ? '已删除本机关注主题。' : topic.enabled ? '已停用主题。' : '已启用主题。');
}
function downloadCoverageNote(metric) {
  const note = metric.coverageNote;
  if (typeof note !== 'string') return '';
  return note.startsWith('仅累加接口明确返回的逐篇 get-pdf 月计数')
    ? '按自然月统计 PDF 下载次数，近期数据可能延迟 48 小时。' : note;
}
function downloadRefreshNote(paper) {
  const label = downloadRefreshLabel(paper);
  return label ? '<p class="help download-refresh">' + esc(label) + '</p>' : '';
}
function downloadDetails(paper) {
  const heading = '<section class="detail-section download-statistics"><h3>' + icon('download', 15) + '原平台文献下载量</h3>' + downloadRefreshNote(paper);
  const metric = paper.downloadMetric;
  if (!validateDownloadMetric(metric)) return heading + '<p class="help">原出版平台下载量暂缺。</p></section>';
  const partial = !rankableDownloadMetric(metric);
  return heading + '<p class="download-detail-count"><strong>' + metric.count.toLocaleString('zh-CN') + '</strong> 次' + (partial ? '（部分计数）' : '') + '</p><p class="help">' + esc(metricLabel(metric)) + '</p><p class="help">' + esc(metricCoverageLabel(metric)) + '</p><p class="help">采集时间：' + esc(metricFetchedAtLabel(metric)) + '</p>' + '<a class="button small" href="' + esc(metric.sourceUrl) + '" target="_blank" rel="noopener noreferrer">核对原平台统计 ↗</a>' + (downloadCoverageNote(metric) ? '<p class="help">' + esc(downloadCoverageNote(metric)) + '</p>' : '') + '</section>';
}
function hotPage() {
  const papers = papersForDownloadRanking(activePapers());
  const available = papers.filter(p => rankableDownloadMetric(p.downloadMetric));
  const knownCount = papers.filter(p => validateDownloadMetric(p.downloadMetric)).length;
  const partialCount = knownCount - available.length, unknownCount = papers.length - knownCount;
  const emptyDownloadTitle = partialCount ? '当前统计不足以完整排行' : '下载量需要真实的逐篇数据';
  const emptyDownloadCopy = partialCount ? '有 ' + partialCount + ' 篇文献提供部分统计，可在论文详情查看。' : '原出版平台的下载统计暂缺。';
  const groups = [...new Map(available.map(p => [metricGroup(p.downloadMetric), p.downloadMetric])).entries()];
  if (!groups.some(([key]) => key === downloadGroup)) downloadGroup = groups[0]?.[0] || '';
  const ranked = downloadGroup ? rankDownloads(papers, downloadGroup) : [];
  return '<p class="page-intro">按原出版平台公布的下载次数排名。请选择平台、文件类型和统计时段。</p>' + (groups.length ? '<div class="report-tools"><label>统计来源与窗口 <select id="download-group" aria-label="下载统计口径">' + groups.map(([key, metric]) => '<option value="' + esc(key) + '" ' + (key === downloadGroup ? 'selected' : '') + '>' + esc(metricLabel(metric)) + '</option>').join('') + '</select></label></div>' : '') + '<div class="content-grid"><section>' + (ranked.length ? ranked.map((p, i) => '<article class="download-row"><div class="download-rank">' + String(i + 1).padStart(2, '0') + '</div><div><button class="paper-title" data-paper="' + esc(p.id) + '">' + paperHeading(p) + '</button><div class="paper-meta">' + esc(p.downloadMetric.platform) + ' · ' + esc(metricLabel(p.downloadMetric)) + '</div><a class="help" href="' + esc(p.downloadMetric.sourceUrl) + '" target="_blank" rel="noopener">统计出处 ↗ · 采集于 ' + esc(metricFetchedAtLabel(p.downloadMetric)) + '</a>' + '<p class="help download-coverage">' + esc(metricCoverageLabel(p.downloadMetric)) + '</p>' + downloadRefreshNote(p) + (downloadCoverageNote(p.downloadMetric) ? '<p class="help">' + esc(downloadCoverageNote(p.downloadMetric)) + '</p>' : '') + '</div><div class="download-number">' + p.downloadMetric.count.toLocaleString('zh-CN') + '<small>次下载</small></div></article>').join('') : empty(emptyDownloadTitle, emptyDownloadCopy, '<a class="button small" href="./setup.html#downloads" target="_blank" rel="noopener">查看支持的数据接入方式</a>')) + '<div class="sample-notice">当前文献 ' + papers.length + ' 篇，其中 ' + available.length + ' 篇有可排行下载数据，' + partialCount + ' 篇有部分计数，' + unknownCount + ' 篇暂缺统计。</div></section>' + aside() + '</div>';
}

function topicsPage() { return `<p class="page-intro">一篇论文可归入多个方向。「生物 + AI」同时匹配人工智能方法和生命科学主题。</p><div class="topic-cards">${TOPICS.map((t, i) => `<article class="topic-card"><div class="topic-icon ${t.color}">${icon(['leaf', 'layers', 'globe', 'network'][i] || 'leaf', 30)}</div><div class="eyebrow">0${i + 1} / RESEARCH FIELD</div><h2>${t.name}</h2><p>${t.en}</p><div class="topic-total">${state.papers.filter(p => p.topics.includes(t.id)).length}<small>篇文献</small></div><button class="button small" data-topic="${t.id}">查看研究 ${icon('arrow', 13)}</button></article>`).join('')}</div><div class="sample-notice" style="margin-top:25px">可在「监控设置」调整长期关注的方向。查看其他方向不会修改关注设置。</div>`; }
function catalogTools() {
  const query = state.view === 'online' ? online.fields.terms || online.fields.title || online.fields.doi || '' : '';
  return `<details class="source-tools catalog-tools"><summary>到其他学术网站检索 · ${Object.keys(CATALOGS).length} 个来源</summary>
    <p>输入检索词，点选一家网站后在新标签页查看原站结果。只向所选网站发送这个输入框里的内容。</p>
    <div class="personal-online"><label for="catalog-query">检索词</label>
    <input id="catalog-query" maxlength="160" placeholder="例如 proteomics" value="${esc(query)}"></div>
    <div class="settings-buttons">${Object.entries(CATALOGS).map(([id, label]) =>
      `<button type="button" class="button small" data-action="open-catalog" data-catalog="${id}">${esc(label)} ↗</button>`).join('')}</div></details>`;
}
function readerSourcePanel() {
  const { items, blocked } = readerSources;
  const current = journalIndex(state.papers);
  const journalTerms = [...new Set(localTopics.flatMap(topic => topic.phrases))];
  return `<section class="settings-panel reader-sources" id="my-sources">
    <div class="personal-head"><h2>我的信源${items.length ? ` · ${items.length}` : ''}</h2>
      <button class="button small" data-view="online">在线检索</button></div>
    <p>保存常读期刊或网站，仅此浏览器可见。站内阅读按完整刊名查近期和往期。查总库还会匹配已核实的期刊缩写。检索本刊会预填 Europe PMC，提交后才联网。网站只保存链接，不加入公共采集。</p>
    ${blocked ? '<p role="alert">无法读取本机信源，已保留原数据。请检查浏览器存储。</p>' :
      `<details class="source-tools" id="new-source"><summary>＋ 添加信源</summary>
        <form id="reader-source-form">
          <div class="online-search-fields">
            <label><span>类型</span><select id="source-kind" name="kind"><option value="journal">期刊</option><option value="site">网站链接</option></select></label>
            <label><span id="source-name-label">期刊全名或标准缩写</span><input name="name" id="source-name" list="journal-names" maxlength="160" placeholder="例如 Nature Methods" required></label>
            <datalist id="journal-names">${current.names.map(name => `<option value="${esc(name)}"></option>`).join('')}</datalist>
            <label id="source-url-label" hidden><span>公开网址（请勿粘贴私密链接）</span><input type="url" name="url" maxlength="1500" id="source-url" placeholder="https://…" disabled></label>
          </div><div class="settings-buttons"><button class="button dark small" type="submit">保存信源</button></div>
        </form></details>`}
    ${items.some(item => item.kind === 'journal') && journalTerms.length ? `<div class="personal-online">
      <label for="source-topic">在本刊中筛选</label><select id="source-topic"><option value="">全部文章</option>
      ${journalTerms.map(term => `<option value="${esc(term)}" ${sourceTerm === term ? 'selected' : ''}>${esc(term)}</option>`).join('')}</select></div>` : ''}
    ${journalList(items, current)}${catalogTools()}</section>`;
}
let journalReading = null, sourceTerm = '';
function journalRows(current = journalIndex(state.papers)) {
  const { name, earlier } = journalReading;
  paperReferenceLookup('bookmarks');
  const filter = rows => {
    if (!sourceTerm) return rows;
    const matches = localTopicMatches(rows, [{ name: '期刊', phrases: [sourceTerm] }], translations);
    return rows.filter(paper => matches.has(paper.id));
  };
  const live = filter(current.papersFor(name));
  const archive = earlierStatus === 'ready' && earlierIndex ? filter(journalIndex(earlierIndex.papers).papersFor(name)) : null;
  return { live, archive, rows: earlier && archive ? archive : live };
}
function journalInterest(rows) {
  return { papers: rows, matchedTerms: () => [sourceTerm] };
}
function journalShelf(current) {
  const { name, earlier, limit } = journalReading;
  const { live, archive, rows } = journalRows(current);
  const shown = rows.slice(0, limit);
  const older = archive
    ? `<button class="button small" id="journal-earlier" data-action="journal-earlier" aria-pressed="${earlier}">往期 ${archive.length}</button>`
    : earlierStatus === 'loading' ? '<span class="help">正在读取往期…</span>'
    : `<button class="button small" id="journal-earlier" data-action="journal-load">${earlierStatus === 'failed' ? '往期暂不可用 · 重试' : '查往期'}</button>`;
  const interest = sourceTerm && eligibleTerms(journalInterest(rows), translations).length
    ? '<button class="button small" data-action="journal-interest">将此词用于推荐</button>' : '';
  const hint = sourceTerm ? `题名或摘要含「${esc(sourceTerm)}」。${interest}<button class="button small" data-action="journal-clear">看本刊全部</button>` : '这里按完整刊名匹配。点「查总库」还可匹配已核实的缩写。';
  return `<p class="help">${hint}</p>


    <div class="journal-actions" aria-live="polite"><button class="button small" id="journal-current" data-action="journal-current" aria-pressed="${!earlier}">近期列表 ${live.length}</button>${older}</div>
    <div id="journal-articles">${shown.map(p => paperCard(p, null, sourceTerm ? [sourceTerm] : [])).join('') ||
      '<p role="status">近期或往期列表没有匹配。点上方“查总库”继续查历史题录，也可切换列表或在线检索。</p>'}</div>
    ${shown.length < rows.length ? '<button class="load-more" data-action="journal-more">再看 8 篇</button>' : ''}
    <button class="button small" data-action="close-journal">收起并返回信源</button>`;
}
function updateJournal(focus) {
  const panel = $('#journal-shelf');
  if (!panel || !journalReading) return;
  panel.innerHTML = journalShelf();
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
function toggleJournal(index) {
  const item = readerSources.items[index];
  if (item?.kind !== 'journal') return;
  const opening = journalReading?.name !== item.name;
  journalReading = opening ? { name: item.name, earlier: false, limit: 8 } : null;
  $('#reader-source-list').outerHTML = journalList(readerSources.items, journalIndex(state.papers));
  document.getElementById(opening ? 'journal-title' : 'open-journal-' + index)?.focus();
}
function journalList(items, current) {
  return `<div id="reader-source-list">${items.map((item, index) => {
    const site = item.kind === 'site';
    const open = !site && journalReading?.name === item.name;
    const action = site
      ? `<a class="button small" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">打开网站 ↗</a>`
      : `<button class="button small" data-action="open-journal" id="open-journal-${index}" data-source-index="${index}" aria-expanded="${open}">${open ? '收起文章' : '站内阅读'}</button>
         <button class="button small" data-action="journal-catalog" id="journal-catalog-${index}" data-source-index="${index}">查总库</button>
         <button class="button small" data-action="search-journal" data-source-index="${index}">检索本刊</button>`;
    return `<div class="reader-source-row"><div><strong${open ? ' id="journal-title" tabindex="-1"' : ''}>${esc(item.name)}</strong>
      <small>${site ? esc(new URL(item.url).host) : esc(['近期列表 ' + current.papersFor(item.name).length + ' 篇', journalCoverage(item.name)].filter(Boolean).join(' · '))}</small></div>
      <div class="reader-source-actions">${action}<button class="button small" data-action="remove-reader-source" data-source-index="${index}" aria-label="移除信源 ${esc(item.name)}">移除</button></div></div>
      ${open ? `<section id="journal-shelf" aria-labelledby="journal-title">${journalShelf(current)}</section>` : ''}`;
  }).join('')}</div>`;
}
function updateReaderSources(value, index) {
  try {
    const items = value ? appendReaderSource(readerSources.items, value) : readerSources.items.filter((_, i) => i !== index);
    readerSources = saveReaderSources(browserStorage, storageKey + 'readerSources', readerSources, items);
    if (journalReading && !items.some(row => row.kind === 'journal' && row.name === journalReading.name)) journalReading = null;
    if ($('#my-sources')) $('#my-sources').outerHTML = readerSourcePanel();
    $('#new-source summary')?.focus();
    toast(value ? '已保存到我的信源。' : '已移除本机信源。');
  } catch (error) { toast(error.message); }
}
function prepareJournalSearch(index) {
  const item = readerSources.items[index];
  if (item?.kind !== 'journal') return;
  cancelOnline();
  readerReturnContext = null;
  Object.assign(online, { provider: 'europepmc', fields: { journal: item.name, terms: $('#source-topic')?.value || '' }, items: [], hitCount: null,
    status: 'idle', submittedUrl: null, message: '已预填期刊名。可补充关键词，确认后点击检索。' });
  navigate('online');
  $('#online-terms')?.focus();
}
function openCatalog(key) {
  const input = $('#catalog-query');
  if (!input) return;
  try {
    const href = catalogSearchUrl(key, input.value);
    window.open(href, '_blank', 'noopener,noreferrer');
  } catch { input.focus(); toast('请填写 1 至 160 字的有效检索词。'); }
}
function sourcesPage() { return `${readerSourcePanel()}${badges.panel()}${periodicals.markup()}<section class="settings-panel" id="discovery-panel">${discoveryContent()}</section><section class="settings-panel"><h2>可靠的起点，清晰的出处</h2><p>查看文献来源、收录范围和最近更新。</p><div class="source-card"><div><h3>Europe PMC</h3><p>已接入官方 REST 接口，按研究方向读取题录与摘要，并对取得的文献去重。</p><p>当前载入：${originLabel()} · ${state.papers.length} 篇；最近载入时间：${state.updatedAt ? esc(new Date(state.updatedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })) : '尚未采集'}。</p><a href="https://europepmc.org/RestfulWebService" target="_blank" rel="noopener noreferrer">查看官方接口说明 ${icon('external', 11)}</a></div><span class="source-state">已接入</span></div>${state.papers.some(p => p.collection === 'PubMed') ? '<div class="source-card"><div><h3>PubMed</h3><p>近期出版题录。每篇文献附原文或 PubMed 链接。</p><a href="https://www.ncbi.nlm.nih.gov/About/disclaimer.html" target="_blank" rel="noopener noreferrer">查看来源说明 ↗</a></div><span class="source-state">补充来源</span></div>' : ''}<div class="source-card"><div><h3>bioRxiv / medRxiv</h3><p>扩展文献直接收录部分 bioRxiv 题录。部分 medRxiv 预印本由 Europe PMC 收录。</p><a href="https://api.biorxiv.org/" target="_blank" rel="noopener noreferrer">查看官方接口 ${icon('external', 11)}</a></div><span class="source-state">部分接入</span></div><div class="source-card"><div><h3>原出版平台下载量</h3><p>已接入 PLOS 官方逐篇 PDF 月计数与 Zenodo 原论文记录下载统计；其他出版社可导入有授权的逐篇记录。</p></div><span class="source-state">接口已接入</span></div><div class="settings-buttons"><button class="button dark" data-action="collect" ${state.busy ? 'disabled' : ''}>${icon('refresh', 13)}更新文献</button><button class="button" data-view="settings">设置采集范围</button></div></section><div id="shared-coverage">${sourceCoverageContent()}</div>`; }

function automationPanel() {
  const a = libraryMeta?.automation;
  const configured = backendStatus?.modelConfigured ?? a?.modelConfigured ?? false;
  return '<section class="settings-panel"><h2>后台采集与自动中文解读</h2><p>GitHub 云端任务每天北京时间 07:17 计划执行，平台可能排队延迟。云端运行后，关闭浏览器也会继续采集；本地使用时需保持服务或 worker 运行。</p><div class="automation-grid"><div><span class="help">最近后台运行</span><p>' + (a?.completedAt ? esc(new Date(a.completedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })) : '尚无后台运行记录') + '</p></div><div><span class="help">模型服务</span><p>' + (automaticModelPaused() ? '自动模型已暂停 · 文献采集继续' : manualCollectionOnly() ? '本次更新保留原文' : configured ? '已配置 · 可查看运行记录' : '本次未启用或尚待配置') + '</p></div><div><span class="help">中英对照</span><p>' + activePapers().filter(p => readingAvailability(p, translations).bilingual).length + ' / ' + activePapers().length + ' 篇</p></div></div><p class="help">每次最多解读 10 篇、每天最多 20 次模型请求。未变化的原文复用已有译文。请求结果不确定时停止自动重试，避免重复计费。</p><a class="button dark" href="./setup.html" target="_blank" rel="noopener">打开模型与部署配置说明</a></section>';
}

function settingsPage() { return `${automationPanel()}<form id="settings-form"><section class="settings-panel"><h2>你的研究坐标</h2><p>下列为当前浏览器的阅读和手动采集偏好。云端后台按仓库 config/monitor.json 运行；模型配置位于服务器环境或 GitHub Secrets。</p><div class="field"><label>关注研究方向</label>${TOPICS.map(t => `<label class="check-row"><input id="setting-topic-${t.id}" type="checkbox" name="topics" value="${t.id}" ${state.settings.topics.includes(t.id) ? 'checked' : ''}>${t.name}<span class="help">${t.en}</span></label>`).join('')}</div><div class="field"><label for="days">采集发表时间范围</label><select id="days" name="days">${[7, 14, 30, 90].map(d => `<option value="${d}" ${state.settings.days === d ? 'selected' : ''}>最近 ${d} 天</option>`).join('')}</select><p class="help">按论文发表日期检索，每主题最多读取 50 条。切换范围后点击更新文献生效。</p></div><div class="field"><label for="reportDays">简报覆盖范围</label><select id="reportDays" name="reportDays">${[[1, '今天（按北京日期）'], [7, '最近 7 天（适合初期试用）'], [30, '最近 30 天']].map(([d, name]) => `<option value="${d}" ${state.settings.reportDays === d ? 'selected' : ''}>${name}</option>`).join('')}</select><p class="help">仅收录范围内、由你手动精选的文献，按最新发表日期取前 10 篇。未提供精确时间的记录按日期筛选。</p></div><button id="settings-save" class="button dark" type="submit">${icon('check', 14)}保存设置</button></section></form><section class="settings-panel"><h2>数据与运行方式</h2><p>个人备份包含当前文献库、站内收藏、精选、个人简报和监控设置。在线收藏、推荐偏好、自定义主题和我的信源仅保存在当前浏览器。</p><div class="settings-buttons"><button class="button" data-action="load-sample">载入文献样本</button><button class="button" data-action="restore-live">恢复最近保存的文献库</button><button class="button" data-action="export-library">${icon('download', 13)}备份个人数据</button><button class="button" data-action="import-library">导入个人数据</button></div><input type="file" id="backup-file" accept=".json,application/json" hidden></section>`; }
const readerTransferGroups = [['readerPresets', '搜索预设'], ['readMarks', '已读标记']];
const readerTransferStale = '其他页面已更改阅读数据。请刷新后重新选择文件并预览。';
function readerTransferPreviewContent() {
  if (!readerTransferPreview) return '';
  const { plan, outcomes } = readerTransferPreview;
  const rows = readerTransferGroups.map(([key, label]) => {
    const { added, repeat, conflict, invalid, overflow } = plan[key].counts;
    const state = outcomes[key]?.status;
    const notice = state === 'protected' ? '本机记录受保护。' : state === 'failed' ? '暂无法读取该组本机存储。' : '';
    return `<p><strong>${label}</strong> · 可新增 ${added} 项，重复 ${repeat} 项，冲突 ${conflict} 项，无效 ${invalid} 项，超出上限 ${overflow} 项。${notice}</p>`;
  }).join('');
  const canSave = readerTransferGroups.some(([key]) => plan[key].counts.added && !outcomes[key]);
  return `<h3 id="reader-transfer-preview-title" tabindex="-1">合并预览</h3>${rows}
    <p>已有数据优先保留。两组分别保存。</p><div class="settings-buttons">
    <button type="button" class="button dark" data-action="confirm-reader-transfer" ${canSave ? '' : 'disabled'}>确认合并</button>
    <button type="button" class="button" data-action="cancel-reader-transfer">取消</button></div>`;
}
function readerTransferPanel() {
  return `<section class="settings-panel" aria-labelledby="reader-transfer-title">
    <h2 id="reader-transfer-title">阅读数据转移</h2><p>可将搜索预设（含关键词）和已读标记导出为 JSON 文件，手动转移到其他浏览器。</p>
    <div class="settings-buttons"><button type="button" class="button" data-action="export-reader-transfer">${icon('download', 13)}导出阅读数据</button>
    <button type="button" id="reader-transfer-choose" class="button" data-action="import-reader-transfer">选择阅读数据文件</button></div>
    <input type="file" id="reader-transfer-file" accept=".json,application/json" hidden>
    <div id="reader-transfer-preview">${readerTransferPreviewContent()}</div>
    <p id="reader-transfer-status" role="status" aria-live="polite">${esc(readerTransferMessage)}</p></section>`;
}
function updateReaderTransfer({ focus = null } = {}) {
  const preview = $('#reader-transfer-preview');
  if (!preview) return;
  preview.innerHTML = readerTransferPreviewContent();
  $('#reader-transfer-status').textContent = readerTransferMessage;
  if (focus) document.getElementById(focus)?.focus();
}
async function previewReaderTransfer(file) {
  const request = ++readerTransferRequest;
  readerTransferPreview = null;
  readerTransferMessage = '';
  updateReaderTransfer();
  try {
    const data = await readReaderTransferFile(file);
    if (request !== readerTransferRequest) return;
    const expectedRaw = { readerPresets: readerPresetRaw, readMarks: readMarksRaw };
    const plan = prepareReaderTransfer(data, { readerPresets, readMarks, expectedRaw });
    const checked = checkReaderTransferStorage(browserStorage, expectedRaw, protectedStorageKeys, storageKey);
    if (checked.stale) throw new Error(readerTransferStale);
    readerTransferPreview = { plan, outcomes: checked.outcomes };
    updateReaderTransfer({ focus: 'reader-transfer-preview-title' });
  } catch (error) {
    if (request !== readerTransferRequest) return;
    readerTransferMessage = error.message;
    updateReaderTransfer({ focus: 'reader-transfer-choose' });
  }
}
function finishReaderTransfer(confirm) {
  const { plan } = readerTransferPreview || {};
  if (!plan) return;
  readerTransferPreview = null;
  if (!confirm) readerTransferMessage = '已取消合并。';
  else {
    const { stale, outcomes } = persistReaderTransfer(browserStorage, plan, protectedStorageKeys, storageKey);
    if (outcomes.readerPresets?.status === 'saved') {
      readerPresets = plan.readerPresets.values;
      readerPresetRaw = outcomes.readerPresets.raw;
      readerPresetId ||= readerPresets[0]?.id ?? '';
    }
    if (outcomes.readMarks?.status === 'saved') {
      readMarks = plan.readMarks.values;
      readMarksRaw = outcomes.readMarks.raw;
      readMarksIndex = indexReadMarks(readMarks);
    }
    const statuses = { unchanged: '无新增', protected: '本机记录受保护，未保存', changed: '其他页面已更改，未保存，请刷新后重新预览', failed: '存储不可用，未保存' };
    readerTransferMessage = stale ? readerTransferStale : readerTransferGroups.map(([key, label]) => {
      const status = outcomes[key].status;
      return `${label}${status === 'saved' ? `已保存 ${plan[key].counts.added} 项` : statuses[status]}。`;
    }).join(' ');
  }
  updateReaderTransfer({ focus: 'reader-transfer-choose' });
}
function exportReaderTransfer() {
  let file;
  try { file = createReaderTransferBlob({ readerPresets, readMarks }); }
  catch (error) { toast(error.message); return; }
  download(file, `bioscope-reader-${beijingDay()}.json`);
  toast(readerTransferGroups.some(([key]) => protectedStorageKeys.has(key))
    ? '已请求下载可用的阅读数据。异常原始记录请使用本机数据恢复中的原始副本。'
    : '已请求下载阅读数据文件，请妥善保存。');
}
function reportRequestWarning() {
  if (!state.reportId?.startsWith('public-daily-') || publicReports.some(r => r.id === state.reportId)) return '';
  const message = publicArchive.status === 'ok'
    ? '该期暂不可读。可从最近 14 天的档案中选择其他简报。'
    : '暂时无法打开这期简报。可重试或阅读已加载的期次。';
  return '<div class="sample-notice">' + esc(message) + '</div>';
}
function publicArchiveStatusMarkup() {
  const message = publicArchiveNotice(publicArchive);
  return message ? '<div class="report-warning" role="status" aria-live="polite">' + esc(message) + ' <button class="button small" data-action="retry-public-reports">重试读取公共日报</button></div>' : '';
}
function reportRetractionWarning(paper) {
  const status = publicationNotice(paper);
  if (status?.withdrawn) return noticeMarkup(status, esc);
  const signal = knownRetraction(paper, state.papers);
  return noticeMarkup(status, esc) + (signal ? '<div class="report-warning"><strong>撤稿相关提醒</strong> · <a href="' + esc(signal.url) + '" target="_blank" rel="noopener noreferrer">请核对来源 ↗</a>。</div>' : '');
}
function reportCollectionNotice(report) {
  if (report.kind !== 'public_daily') return '';
  const source = report.sourceCollection;
  if (!source) return '';
  const failed = Array.isArray(source.failedTopics) ? source.failedTopics.filter(topic => typeof topic === 'string').slice(0, 20) : [];
  const status = source.status === 'partial' || failed.length ? '部分方向未更新' + (failed.length ? '：' + failed.join('、') : '') : source.status === 'complete' ? '各方向已更新' : '更新状态暂无记录';
  const link = validWorkflowRunUrl(source.runUrl) ? ' · <a href="' + esc(source.runUrl) + '" target="_blank" rel="noopener noreferrer">本期采集运行 ↗</a>' : '';
  return '<details class="report-desc"><summary>本期更新详情</summary><p>' + esc(status) + ' · ' + esc(collectionSourceLabel(source)) + link + '</p></details>';
}
function displayedReport() {
  const reports = allReports();
  return reports.find(report => report.id === state.reportId) || reports[0];
}
function sharedRecordIndex() {
  if (!libraryMeta) return null;
  let index = sharedRecordIndexes.get(libraryMeta);
  if (!index) {
    index = indexSharedRecords(libraryMeta.papers);
    sharedRecordIndexes.set(libraryMeta, index);
  }
  return index;
}
function reportComparisons(report) {
  const index = sharedRecordIndex();
  return index ? sharedReportChanges(report, index) : [];
}
let earlierLinkCache = null;
function publicEarlierIndex() {
  if (!sharedAvailable || !libraryMeta || earlierStatus !== 'ready' || !earlierPapers) return null;
  // The visible reader can contain personal imports. Derive the archive
  // solely from public snapshots, excluding overlaps with the current one.
  const live = libraryMeta.papers;
  if (earlierLinkCache?.live !== live || earlierLinkCache.earlier !== earlierPapers) {
    const index = indexSharedRecords(indexEarlierPapers(live, earlierPapers).papers);
    earlierLinkCache = { live, earlier: earlierPapers, index };
  }
  return earlierLinkCache.index;
}
function earlierPaperLink(paper) {
  if (!paper || !isEarlier(paper) || !sharedAvailable) return null;
  const previous = publicEarlierIndex();
  return previous && sharedPaperLocation(paper, sharedRecordIndex(), location.href, previous);
}
function pendingLinkResult() {
  return pendingSharedPaper(pendingPaperRequest, sharedRecordIndex(), sharedSnapshotStatus, publicEarlierIndex());
}
async function checkEarlierPaperLink(autoOpen = false) {
  const request = pendingPaperRequest;
  if (!request || !sharedAvailable || state.view !== 'overview') return;
  const initial = libraryMeta;
  // A slow response should not interrupt a reader who started another task.
  const events = new AbortController();
  let interacted = false;
  const stop = () => { interacted = true; };
  if (autoOpen) {
    for (const type of ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart']) {
      window.addEventListener(type, stop, { signal: events.signal, capture: true, passive: true, once: true });
    }
  }
  try {
    const task = loadEarlierPapers(false);
    refreshPaperLinkNotice();
    await task;
  } finally { events.abort(); }
  if (pendingPaperRequest !== request || state.view !== 'overview') return;
  refreshPaperLinkNotice();
  if (autoOpen && !interacted && initial === libraryMeta && !document.hidden &&
      !document.querySelector('dialog[open]') && paperLinkStatus === 'ready') openPendingPaper();
}
function paperLinkNotice() {
  if (!paperLinkStatus) return '';
  const messages = {
    invalid: '这条文献链接的标识格式无效。',
    unavailable: '本次未能读取共享文献库，暂时无法核对这条链接。',
    stale: '已加载较新文献。请稍后重试打开链接。',
    checking: '近期列表没有这条记录，正在核对往期公开文献…',
    retry: '往期文献暂未载入，尚不能确认这条链接。',
    missing: '近期和往期公开记录都未找到这篇论文。可在总库或在线按编号检索。',
    ambiguous: '此链接匹配到多篇文献。可通过在线检索确认论文。',
    ready: '已找到共享文献。',
  };
  const action = paperLinkStatus === 'ready'
    ? '<button class="button small" data-action="open-pending-paper">打开共享文献</button>'
    : paperLinkStatus === 'retry' ? '<button class="button small" data-action="retry-earlier-link">重试核对往期</button>' : '';
  return `<section class="sample-notice" aria-label="共享文献链接"><p role="status">${messages[paperLinkStatus]}</p>${action}<button class="button small" data-action="dismiss-paper-link">关闭提示</button></section>`;
}
function clearPaperLink() {
  pendingPaperRequest = null;
  paperLinkStatus = null;
  history.replaceState(history.state, '', consumePaperLocation(location.href));
}
function refreshPaperLinkNotice() {
  if (!pendingPaperRequest || state.view !== 'overview') return;
  const result = pendingLinkResult();
  let status = result.status === 'found' ? 'ready' : result.status;
  if (status === 'missing' && sharedAvailable) {
    if (earlierStatus === 'idle') { void checkEarlierPaperLink(); return; }
    if (earlierStatus === 'loading') status = 'checking';
    if (earlierStatus === 'failed') status = 'retry';
  }
  if (paperLinkStatus === status) return;
  paperLinkStatus = status;
  updatePaperLinkNotice();
}
function updatePaperLinkNotice() {
  const notice = $('#paper-link-notice');
  if (!notice) return;
  const previousFocus = focusSnapshot(notice);
  notice.innerHTML = paperLinkNotice();
  if (previousFocus && !restoreFocus(notice, previousFocus)) $('[data-action="dismiss-paper-link"]', notice)?.focus();
}
function openPendingPaper() {
  if (!pendingPaperRequest || state.view !== 'overview' || $('#paper-dialog').open) return;
  const result = pendingLinkResult();
  if (result.status !== 'found') { refreshPaperLinkNotice(); return; }
  pendingPaperRequest = null;
  paperLinkStatus = null;
  updatePaperLinkNotice();
  showPaperRecord(result.paper, { readOnly: true });
}
function linkForDialogPaper(paper) {
  if (!sharedAvailable || (state.origin === 'sample' && !state.containsImported)) return null;
  return sharedPaperLocation(paper, sharedRecordIndex(), location.href);
}
function companionRecord(paper) {
  if (!sharedAvailable || samplePinned || state.containsImported || state.origin !== 'live' || !paperPmcid(paper)) return null;
  const other = pmcCompanion(paper, sharedRecordIndex());
  const href = other && linkForDialogPaper(other);
  return href ? { other, href } : null;
}
function companionDetails(paper, expanded) {
  const linked = companionRecord(paper);
  if (!linked) return '';
  const { other, href } = linked;
  const credit = other.pmid ? `PMID ${esc(other.pmid)} · DOI ${esc(other.doi)}` : `PMCID ${esc(paperPmcid(other))}`;
  const different = [
    paper.publishedAt !== other.publishedAt ? '发表日期' : '',
    paper.authors !== other.authors ? '作者信息' : '',
    paper.journal !== other.journal ? '期刊名称' : '',
  ].filter(Boolean);
  return `<details class="pmc-companion"${expanded ? ' open' : ''}>
    <summary>${other.abstract ? '查看同一 PMCID 下另一条记录的摘要' : '查看同一 PMCID 下的另一条题录'}</summary>
    <p class="pmc-citation">Europe PMC · ${credit}<br>${esc(other.title)}<br>${esc(other.authors)} · ${esc(shortDate(other.publishedAt))}</p>
    ${different.length ? `<p class="pmc-note">两条记录的${different.join('和')}不同，引用前请核对原文。</p>` : ''}
    ${other.abstract ? `<p class="pmc-abstract" lang="en">${esc(other.abstract)}</p>` : ''}
    <a href="${esc(href)}" target="_blank" rel="noopener noreferrer">在新标签页查看另一条记录 ${icon('external', 12)}</a>
  </details>`;
}
function reportComparisonMarkup(fields) {
  if (!fields?.length) return '';
  const labels = { title: '原文题名', abstract: '原文摘要', authors: '作者', publishedAt: '发表日期', version: '来源版本' };
  const { asOf } = snapshotCoverage(libraryMeta);
  return `<p class="report-comparison"><strong>共享记录字段有变化</strong> · ${fields.map(field => labels[field]).join('、')}<br>${sharedSnapshotNote(asOf)}。下方正文使用本期保存的记录。</p>`;
}
function updateReportComparisons() {
  const entries = document.querySelectorAll('[data-shared-comparison]');
  const report = displayedReport();
  if (!report || !entries.length) return;
  const comparisons = reportComparisons(report);
  entries.forEach(entry => {
    const markup = reportComparisonMarkup(comparisons[entry.dataset.sharedComparison]);
    if (entry.innerHTML !== markup) entry.innerHTML = markup;
  });
}
function reportPage() {
  const report = displayedReport();
  const isPublic = report?.kind === 'public_daily';
  if (!report) return `${publicArchiveStatusMarkup()}${reportRequestWarning()}${empty('第一份简报，由你的判断开始', '先在研究雷达中，把值得读的论文加入「精选」。<br>再将符合日期范围的研究，生成一份带原文出处的简报。', '<button class="button dark" data-action="generate-report">'+icon('file', 13)+'生成我的第一份简报</button>')}<div class="report-warning">简报使用你设定的发表日期范围（当前 ${state.settings.reportDays} 天）。它会同时导出已有中英对照及基于摘要的模型解读。缺少译文的记录会明确标注。</div>`;
  const comparisons = reportComparisons(report);
  return `${publicArchiveStatusMarkup()}${reportRequestWarning()}<div class="report-tools"><button class="button dark" data-action="generate-report">${icon('refresh', 13)}生成我的简报</button><button class="button" data-action="export-report" data-report="${report.id}">${icon('download', 13)}导出 Markdown</button><button class="button" data-action="export-report-ris" data-report="${esc(report.id)}" ${report.papers.length ? '' : 'disabled'}>${icon('download', 13)}导出 RIS</button><button class="button" data-action="print-report">${icon('printer', 13)}打印 / PDF</button><a class="button" href="./feed.xml" target="_blank" rel="noopener noreferrer">RSS 订阅</a>${isPublic ? `<button class="button" data-action="copy-report-link" data-report="${report.id}">复制本期链接</button>` : ''}<select id="report-selector" aria-label="切换简报">${allReports().map(r => `<option value="${r.id}" ${r.id === report.id ? 'selected' : ''}>${r.date} · ${r.papers.length} 篇 · ${r.kind === 'public_daily' ? '公共日报' : '我的简报'}</option>`).join('')}</select></div><article class="report"><div class="report-top"><div class="report-name">${isPublic ? '公共生研日报' : '我的生研日报'}</div><div class="report-number">BIOSCOPE / DAILY BRIEF<br>${shortDate(report.date)} · ${report.papers.length} 篇${isPublic ? '文献' : '精选'}</div></div><div class="eyebrow">RESEARCH WORTH YOUR ATTENTION</div><h2 class="report-lead">今天的阅读，从这些研究开始。</h2><p class="report-desc">覆盖 ${shortDate(report.windowStart)} — ${shortDate(report.date)} 发表的${isPublic ? '自动整理文献' : '人工精选文献'}。<br>数据：${reportCollectionLabel(report)} · 保留原文摘要与链接</p>${isPublic ? '<p class="report-desc">从当前文献库按研究方向整理，优先收录近期发表的论文。</p>' : ''}${report.papers.length ? '' : '<p class="report-desc">本期没有符合日期及主题规则的文献。</p>'}${reportCollectionNotice(report)}${report.papers.map((p, i) => { const reading = readingAvailability(p, translations); return `${isPublic && report.sections?.find(section => section.paperIds[0] === p.id) ? `<h3 class="public-report-section">${esc(report.sections.find(section => section.paperIds[0] === p.id).label)}</h3>` : ''}<section class="report-entry"><div class="eyebrow">${String(i + 1).padStart(2, '0')} / ${p.topics.map(t => topicOf(t).name).join(' · ')}</div><a class="paper-title" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${paperHeading(p, reading)} ${icon('external', 13)}</a>${reportRetractionWarning(p)}<div data-shared-comparison="${i}">${reportComparisonMarkup(comparisons[i])}</div><p class="reading-availability">${reading.label}</p>${paperAbstract(p, reading, true)}${interpretationBlock(p, reading, { report: true })}<div class="paper-meta">${esc(p.journal)} <span class="sep">/</span>${shortDate(p.publishedAt)} <span class="sep">/</span>${esc(paperStatusLabel(p))}</div></section>`; }).join('')}<div class="report-desc">生成时间 ${esc(new Date(report.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }))}。</div></article>`;
}
function footer() { return `<footer class="footer"><div><strong>生研观察 BioScope</strong> &nbsp; · &nbsp; 追踪进展，也保留判断。<br>V${APP_VERSION} · 文献摘要与原文链接</div><div class="footer-right"><a href="./feed.xml" target="_blank" rel="noopener noreferrer">RSS 订阅</a><a href="https://github.com/Jimmy-ui456/bioscope-daily" target="_blank" rel="noopener noreferrer">项目源码 ↗</a><button data-view="sources">文献来源 ${icon('external', 10)}</button><a href="https://github.com/KKKKhazix/AIHOT" target="_blank" rel="noopener noreferrer">架构参考 AIHOT ${icon('external', 10)}</a></div></footer>`; }
function syncNavigation() {
  applyNavigationState({ narrow: navigationMedia.matches, open: mobileMenuOpen,
    sidebar: $('.sidebar'), shade: $('.mobile-shade'), workspace: $('.workspace'),
    trigger: $('#navigation-toggle'), body: document.body, skipLink: $('.skip-link') });
}
function setMenuOpen(open, { returnFocus = true } = {}) {
  const wasOpen = mobileMenuOpen;
  mobileMenuOpen = navigationMedia.matches && open;
  syncNavigation();
  if (mobileMenuOpen) $('.sidebar-close')?.focus();
  else if (wasOpen && returnFocus) $('#navigation-toggle')?.focus({ preventScroll: true });
}
let paintWebRelease;
function render({ keepScroll = true, preserveFocus = true } = {}) {
  if (state.view !== 'bookmarks' || !bookmarkCount()) bookmarkExport.reset();
  pendingReadingRender = false;
  const scroll = window.scrollY;
  const previousFocus = preserveFocus ? focusSnapshot($('#app')) : null;
  comparison.refresh();
  const healthMarkup = collectionStatusMarkup();
  const detailsOpen = $('#collection-health-details')?.open;
  const recentScroll = keepScroll && $('#catalog-recent[open] ul')?.scrollTop;
  const votesOpen = state.view === 'recommendations' && $('#recommendation-votes')?.open;
  const interestsOpen = state.view === 'recommendations' && $('#interest-controls')?.open;
  $('#app').innerHTML = `${sidebar()}<div class="workspace"><div class="topbar"><div class="breadcrumb"><button id="navigation-toggle" class="icon-button mobile-toggle" data-action="menu" aria-label="打开导航" aria-controls="primary-navigation" aria-expanded="${navigationMedia.matches && mobileMenuOpen}">${icon('menu', 19)}</button><span class="breadcrumb-workspace">我的科研工作台</span><span>/</span><b>${views[state.view].name}</b></div><div class="topbar-actions"><span class="version">V${APP_VERSION}</span><button class="button small language-toggle" data-action="toggle-language" aria-pressed="${displayMode === 'bilingual'}">${displayMode === 'bilingual' ? '中英对照' : 'English'}</button><label class="global-search" ${state.view === 'library' ? 'hidden' : ''}>${icon('search', 14)}<input id="search" type="search" placeholder="${personalTopicMode === 'results' ? '在本主题内继续检索' : '论文、关键词、DOI / PMID / PMCID'}" aria-label="${personalTopicMode === 'results' ? '在本主题内继续检索' : '搜索已载入文献的题名、关键词、DOI、PMID或PMCID'}" value="${esc(state.search)}"><span class="keycap">/</span></label><button class="icon-button" data-view="settings" aria-label="监控设置">${icon('settings', 17)}</button></div></div><main class="main" id="main" tabindex="-1">${masthead()}<div id="web-release" class="web-release" hidden><span role="status"></span><button type="button" class="button dark small"></button><button type="button" class="button small">稍后</button></div><div id="collection-health" role="status" aria-live="polite" aria-atomic="true">${healthMarkup}</div>${translationNotice()}${localRecoveryMarkup()}${state.busy ? `<div class="progress-banner" role="status">${icon('refresh', 13, 'spin')} <span id="progress">${esc(state.progress)}</span></div>` : ''}${state.error ? `<div class="error-notice" role="alert">${icon('info', 13)} ${esc(state.error)}</div>` : ''}${({ overview, library: catalogPage, earlier: earlierPage, recommendations: recommendationsPage, online: onlinePage, bookmarks: bookmarksPage, hot: hotPage, topics: personalTopicPage, sources: sourcesPage, settings: () => settingsPage() + readerTransferPanel(), daily: reportPage }[state.view])()}${footer()}</main></div>`;
  // Keep the next search within reach of the top bar, above the dashboard.
  if (state.view === 'overview') $('#main').prepend($('#reader-lookup'));
  updateOnlineConditionsNote();
  if (state.view === 'library' || state.view === 'bookmarks') comparison.syncOpened();
  paintWebRelease?.();
  if (detailsOpen) $('#collection-health-details').open = true;
  if (recentScroll) $('#catalog-recent[open] ul')?.scrollTo(0, recentScroll);
  const votes = $('#recommendation-votes');
  if (votesOpen && votes) votes.open = true;
  if (interestsOpen && $('#interest-controls')) $('#interest-controls').open = true;
  syncNavigation();
  healthMarkupByNode.set($('#collection-health'), healthMarkup);
  const coverage = $('#shared-coverage');
  if (coverage) coverageMarkupByNode.set(coverage, state.view === 'sources' ? sourceCoverageContent() : sharedCoverageContent());
  if (!$('#paper-dialog').open) restoreFocus($('#app'), previousFocus);
  if (keepScroll) window.scrollTo(0, scroll);
  else window.scrollTo(0, 0);
}
function flushReadingRender() {
  if (!pendingReadingRender || ['settings', 'online'].includes(state.view) || document.hidden || $('#paper-dialog').open) return;
  const active = document.activeElement?.id;
  if (document.activeElement?.form?.id === 'local-topic-form') return;
  if ((composingPresetName && active === 'reader-preset-name') || (composingSearch && active === 'search')) return;
  render();
}
function navigate(view, { reset = true, reuseDiscovery = false, personal = 'manage', readingList = false } = {}) {
  if (state.view === 'bookmarks' && view !== 'bookmarks') catalogAbstracts.reset();
  if (state.view === 'library' && view !== 'library') {
    if (quickCatalog) historyReader.stop();
    catalogRelated = null;
    catalogAbstracts.reset();
    restoreCatalog();
  }
  if (!views[view]) return;
  pendingDiscovery = scopeSearch = null;
  pendingSearch = false;
  if (view !== 'sources') { journalReading = null; sourceTerm = ''; }
  if (view !== 'earlier') earlierReturn = null;
  if (view !== 'sources' || reset) discoveryReturn = null;
  if (view === 'earlier' && !earlierPapers) void loadEarlierPapers(false);
  if (view === 'sources' && !(reuseDiscovery && discoveryStatus === 'ready' && discovery)) void loadDiscoveries();
  if (state.view === 'online' && view !== 'online') {
    cancelOnline();
    readerReturnContext = null;
  }
  if (pendingPaperRequest) clearPaperLink();
  if (state.view === 'settings' && view !== 'settings') {
    readerTransferRequest++;
    readerTransferPreview = null;
    readerTransferMessage = '';
  }
  state.view = view; state.page = 1;
  personalTopicMode = view === 'topics' ? personal : 'manage';
  if (reset || view !== 'overview') state.checkpointScope = '';
  recommendationTopicsOnly = false;
  recommendationBilingual = false;
  shortlistUndo = null;
  quickReading = view === 'recommendations' ? readingList : false;
  recommendationProgress = 'unread';
  setMenuOpen(false, { returnFocus: false });
  if (reset) { state.topic = 'all'; state.filter = 'all'; state.search = ''; scopePreviewOpen = false; readerTitleFirst = false; }
  history.replaceState(null, '', `#${view}`);
  render({ keepScroll: false, preserveFocus: false });
  $('#main')?.focus({ preventScroll: true });
}
function updateFeed() {
  if (state.view === 'topics' && personalTopicMode === 'results') {
    const topic = localTopics.find(t => t.id === viewedLocalTopic);
    if (topic && $('#personal-feed')) {
      localTopicPage = 1;
      $('#personal-feed').innerHTML = personalResults(topic);
      return;
    }
  }
  if (state.view === 'earlier' && !earlierIndex) return;
  if (!['overview', 'bookmarks', 'earlier'].includes(state.view)) {
    navigate('overview', { reset: false });
    const search = $('#search'); search?.focus(); search?.setSelectionRange(search.value.length, search.value.length);
  } else {
    const results = readerResults();
    $('#feed-list').innerHTML = feedList(results);
    const summary = $('#reader-summary'); if (summary) summary.innerHTML = readerSummaryContent(results);
    const lookup = $('#reader-lookup'); if (lookup) lookup.innerHTML = readerLookupNotice(results);
    const minor = $('.section-head .minor'); if (minor && state.view === 'overview') minor.textContent = readerListHeading(results);
  }
}
function resetReadingFilters() {
  state.readerFilters = { ...readerDefaults }; state.filtersOpen = false;
  state.checkpointScope = '';
  state.filter = 'all'; state.topic = 'all'; state.search = ''; state.page = 1; readerTitleFirst = false;
  write('readerFilters', state.readerFilters);
}
function saveReaderPresets(presets) {
  if (protectedStorageKeys.has('readerPresets')) {
    toast('请先处理本机数据恢复提示，再保存或删除搜索预设。');
    return false;
  }
  const result = persistReaderPresets(browserStorage, presets, readerPresetRaw, storageKey);
  if (result.status !== 'saved') {
    toast(result.status === 'changed' ? '搜索预设已在其他页面更改，请刷新后再试。' : '浏览器未能保存搜索预设，预设列表未更改。');
    return false;
  }
  readerPresetRaw = result.raw;
  readerPresets = presets;
  return true;
}
function applyReaderPreset() {
  const preset = readerPresets.find(item => item.id === readerPresetId);
  if (!preset) return;
  const { search, topic, filter, readerFilters } = preset;
  readerTitleFirst = false;
  Object.assign(state, {
    search, topic, filter, readerFilters: { ...readerFilters }, page: 1, checkpointScope: '',
    filtersOpen: Object.keys(readerDefaults).some(key => readerFilters[key] !== readerDefaults[key]),
  });
  const saved = write('readerFilters', state.readerFilters);
  renderReaderControl('apply-reader-preset');
  if (saved) toast(`已应用预设「${preset.name}」。`);
}
function deleteReaderPreset() {
  const index = readerPresets.findIndex(item => item.id === readerPresetId);
  if (index < 0) return;
  const { name } = readerPresets[index];
  const remaining = readerPresets.filter(item => item.id !== readerPresetId);
  if (!saveReaderPresets(remaining)) return;
  readerPresetId = remaining[index]?.id ?? remaining.at(-1)?.id ?? '';
  renderReaderControl(readerPresetId ? 'reader-preset-select' : 'reader-preset-name');
  toast(`已删除预设「${name}」。`);
}
function renderReaderControl(id) {
  render();
  const control = document.getElementById(id);
  control?.focus({ preventScroll: true });
}
async function collect() {
  if (backendStatus?.pipelineBusy) { toast('后台采集任务正在运行，请等待当前任务结束。'); return; }
  if (state.busy) return;
  state.busy = true; state.error = ''; state.progress = '正在连接 Europe PMC，读取关注方向的近期文献…'; render();
  if (backendStatus?.available) {
    try {
      const response = await fetch('./api/collect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('后台任务未能启动');
      backendStatus = { ...backendStatus, pipelineBusy: true, lastJobError: null, lastJobErrorAt: null };
      state.busy = false; state.progress = ''; toast('后台任务已启动；页面将定期读取更新结果。'); render(); void refreshBackendStatus(); return;
    } catch (error) { state.busy = false; state.error = error.message; render(); return; }
  }
  const topics = TOPICS.filter(t => state.settings.topics.includes(t.id));
  const results = await Promise.allSettled(topics.map(t => collectTopic(t, { days: state.settings.days, onProgress: p => { state.progress = `正在读取 ${p.topic} · 第 ${p.page} 页，已取得 ${p.count} 条`; const progress = $('#progress'); if (progress) progress.textContent = state.progress; } })));
  const { stats, patch, received, retained, incomplete } = manualCollectionOutcome(topics, results, state, new Date().toISOString());
  if (patch) {
    state.checkpointScope = '';
    samplePinned = false;
    Object.assign(state, patch);
    cacheActive(); write('liveCache', cacheValue());
    const summary = `本轮取得 ${received} 篇，当前文献库保留其中 ${retained} 篇。`;
    state.error = incomplete.length ? `${incomplete.join('、')}采集不完整。${summary} 可在信源管理查看原因。` : '';
    state.topic = 'all'; state.filter = 'all'; state.page = 1;
    toast(incomplete.length ? `采集部分完成。${summary}` : `${summary}文献库共 ${patch.papers.length} 篇。`);
  } else {
    state.error = '本轮采集失败，已保留当前文献库和更新时间。可在信源管理查看原因。';
    state.stats = stats;
  }
  state.busy = false; state.progress = ''; render();
}
function savePaperReferences(field, references) {
  const result = persistPaperReferences(browserStorage, field, references, paperReferenceRaw[field], {
    protectedKeys: protectedStorageKeys, prefix: storageKey,
  });
  if (result.status === 'saved') {
    paperReferenceRaw[field] = result.raw;
    state[field] = references;
  }
  return result.status;
}
function referenceSaveMessage(field, status) {
  const label = field === 'bookmarks' ? '收藏' : '精选';
  if (status === 'changed') return `${label}已在其他页面更改，本次未保存。请刷新后重试。`;
  if (status === 'protected') return `${label}记录受保护，本次未保存。请先处理本机数据恢复提示。`;
  return `浏览器未能保存${label}，当前页面的${label}未更改。`;
}
function toggleId(field, id) {
  const list = $('#recommendation-list') ? '#recommendation-list' : '#feed-list';
  const previousIndex = [...($(list)?.querySelectorAll('.paper-card .paper-title') || [])].findIndex(button => button.dataset.paper === id);
  const references = togglePaperReference(state[field], id, paperReferenceLookup(field));
  if (references === state[field]) return;
  const status = savePaperReferences(field, references);
  if (status !== 'saved') { toast(referenceSaveMessage(field, status)); return; }
  render();
  if ($('#paper-dialog').open) {
    if (!dialogReadOnly && dialogPaperId === id && previousIndex >= 0) {
      if (dialogRecommendationOpener) dialogRecommendationIndex = previousIndex;
      else dialogResultIndex ??= previousIndex;
    }
    refreshPaperDialogActions();
  }
  else if (document.activeElement === document.body && !focusNewResults($(list), Math.max(0, previousIndex))) $('#main')?.focus({ preventScroll: true });
}
function toggleRead(mark, control) {
  if (protectedStorageKeys.has('readMarks')) { toast('请先处理本机数据恢复提示，再更改已读标记。'); return; }
  const matches = matchingReadMarks(readMarksIndex, mark);
  if (!matches.size && readMarks.length >= READ_MARK_LIMIT) {
    toast(`已达 ${READ_MARK_LIMIT} 条已读标记上限，请先取消一条已有标记。`);
    return;
  }
  const updated = matches.size ? readMarks.filter(item => !matches.has(item)) : [...readMarks, mark];
  const result = persistReadMarks(browserStorage, updated, readMarksRaw, storageKey);
  if (result.status !== 'saved') {
    toast(result.status === 'changed' ? '已读标记已在其他页面更改，请刷新后再试。' : '浏览器未能保存，已读标记未更改。');
    return;
  }
  readMarks = updated;
  readMarksRaw = result.raw;
  readMarksIndex = indexReadMarks(readMarks);
  const card = control?.closest('.paper-card');
  const extra = card?.querySelector('.discovery-abstract') && (state.view === 'library' ? catalogVisible : discovery?.items)?.find(item => item.id === mark.id);
  if (extra && !quickReading) {
    refreshDiscoveryMark(extra, card);
    toast(matches.size ? '已取消已读标记。' : '已标为已读。');
    return;
  }
  if (quickReading) shortlistUndo = matches.size ? null : mark;
  const recommendations = Boolean($('#recommendation-list'));
  const list = recommendations ? '#recommendation-list' : '#feed-list';
  const previousIndex = [...($(list)?.querySelectorAll('.paper-card .paper-title') || [])].findIndex(button => button.dataset.paper === mark.id);
  render();
  if ($('#paper-dialog').open) {
    if (dialogRecommendationOpener) dialogRecommendationIndex ??= previousIndex;
    else dialogResultIndex ??= previousIndex;
    refreshPaperDialogActions();
  }
  else if (document.activeElement === document.body) {
    if (recommendations && shortlistUndo) $('#shortlist-undo')?.focus({ preventScroll: true });
    else if (recommendations) {
      if (!focusNewResults($(list), Math.max(0, previousIndex))) $('[data-recommendation-progress][aria-pressed="true"]')?.focus();
    } else focusAfterResultChange(previousIndex);
  }
  toast(matches.size ? '已取消已读标记。' : '已标为已读。');
}
function focusAfterResultChange(previousIndex) {
  if (!focusNewResults($('#feed-list'), Math.max(0, previousIndex))) {
    const progress = $('#reading-filters[open] #reader-progress');
    (progress || $('#reading-filters-summary') || $('#main'))?.focus({ preventScroll: true });
  }
}
function displayedPaper(id) {
  return state.papers.find(p => p.id === id) ?? (quickReading === 'catchup' || ['bookmarks', 'earlier', 'library'].includes(state.view) || inPersonalScope('earlier') ||
    (state.view === 'sources' && journalReading?.earlier) ? earlierIndex?.byId.get(id) : null);
}
function showPaper(id, opener) {
  const p = displayedPaper(id);
  if (!p) return;
  let terms;
  if (state.view === 'topics') {
    const topic = localTopics.find(t => t.id === viewedLocalTopic);
    if (topic) {
      const extra = personalTopicMode === 'results' && state.search
        ? readingSearchResults([p], state.search, translations, { locate: true }).matchedTerms?.(p) : [];
      terms = [...(extra || []), ...localTopicHighlights(topic)];
    }
  } else if (state.view === 'recommendations') {
    terms = localTopics.filter(t => t.enabled).flatMap(localTopicHighlights);
  } else if (state.view === 'library') {
    const current = catalogRelated ? null : catalogCache?.presentation?.results;
    const row = current?.papers.find(row => row.paper === p);
    if (row) terms = current.matchedTerms(row);
  } else if (state.search && ['overview', 'earlier', 'bookmarks'].includes(state.view)) {
    terms = readingSearchResults([p], state.search, translations, { locate: true }).matchedTerms?.(p);
  }
  showPaperRecord(p, { opener, terms });
}
function recordIdentifiers(paper) {
  const links = recordLinks(paper);
  function line(label, value, href) {
    if (!value) return '';
    const text = label + ' ' + esc(value);
    const site = label === 'PMID' ? 'PubMed' : 'PubMed Central';
    return href ? `<br><a class="record-link" href="${href}" aria-label="${site} · ${text}（新窗口）" target="_blank" rel="noopener noreferrer">${text} ↗</a>` : '<br>' + text;
  }
  return line('PMID', paper.pmid, links.pubmed) + line('PMCID', paperPmcid(paper), links.pmc);
}
function paperDialogActions(paper, readOnly) {
  const original = `<a class="button dark" href="${esc(paper.url)}" target="_blank" rel="noopener noreferrer">阅读原文 ${icon('external', 13)}</a>`;
  if (readOnly) return original;
  const bookmarked = boundPaperIds('bookmarks').has(paper.id);
  const alias = shelfAliasControl(bookmarked, paper);
  if (isEarlier(paper)) {
    return `${readMarkButton(paper, true)}${original}
      ${alias || `<button class="button" data-bookmark="${esc(paper.id)}" aria-pressed="${bookmarked}">${bookmarked ? '取消收藏' : '收藏研究'}</button>`}
      <button class="button" data-action="copy-citation" data-paper-id="${esc(paper.id)}">复制引用信息</button>
      ${voteButtons(paper)}${earlierPaperLink(paper) ? '<button class="button" data-action="copy-shared-paper">复制站内链接</button>' : ''}`;
  }
  const selected = boundPaperIds('selected').has(paper.id);
  return `${readMarkButton(paper, true)}${original}
    <button class="button" data-select="${esc(paper.id)}" ${isRetracted(paper) ? 'disabled' : ''} aria-pressed="${selected}">${icon('check', 13)}${selected ? '取消精选' : '加入人工精选'}</button>
    ${alias || `<button class="button" data-bookmark="${esc(paper.id)}" aria-pressed="${bookmarked}">${icon('bookmark', 13)}${bookmarked ? '已收藏 · 点击取消' : '收藏研究'}</button>`}
    <button class="button" data-action="copy-citation" data-paper-id="${esc(paper.id)}">复制引用信息</button>
    ${voteButtons(paper)}${linkForDialogPaper(paper) ? '<button class="button" data-action="copy-shared-paper">复制站内链接</button>' : ''}`;
}
function refreshPaperDialogActions() {
  const dialog = $('#paper-dialog');
  if (!dialog.open || !dialogPaper || dialogReadOnly) return;
  const actions = $('.dialog-actions', dialog);
  const previousFocus = focusSnapshot(actions);
  const previousScroll = dialog.scrollTop;
  actions.innerHTML = paperDialogActions(dialogPaper, false);
  restoreFocus(actions, previousFocus);
  dialog.scrollTop = previousScroll;
}
function showPaperRecord(p, { readOnly = false, opener = null, terms = null } = {}) {
  const dialog = $('#paper-dialog');
  dialogRecommendationOpener = !!opener && !!$('#recommendation-list')?.contains(opener);
  dialogRecommendationIndex = null;
  dialogReturnFocus = dialogRecommendationOpener ? focusSnapshot($('#app'), opener) : focusSnapshot($('#app'));
  dialogPaperId = p.id;
  dialogPaper = p;
  dialogResultIndex = null;
  dialogReadOnly = readOnly;
  const abstractPmid = verifiedAbstractPmid(p);
  const preview = opener?.dataset.action === 'pmc-preview';
  const credit = abstractPmid && p.source === 'PMC' ? p.abstractSource : null;
  const details = credit ? [
    'CC BY · 已整理空白与字符实体',
    credit.authors !== p.authors && 'MED 署名 ' + esc(credit.authors),
    credit.publishedAt !== p.publishedAt && 'MED 首次发表日期 ' + esc(credit.publishedAt) + '，上方保留 PMC 日期',
  ].filter(Boolean).join(' · ') : '';
  const abstractCredit = abstractPmid ? ` · <a href="https://europepmc.org/article/MED/${abstractPmid}" target="_blank" rel="noopener noreferrer">摘要来自 Europe PMC</a>${details ? ' · ' + details : ''}` : '';
  const reading = readingAvailability(p, translations);
  const hit = visibleHit(p, reading, terms);
  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-header"><div class="tags">${p.topics.map(topicTag).join('')}<span class="tag ${p.isPreprint || isRetracted(p) ? 'warn' : 'outline'}">${esc(isRetracted(p) ? '撤稿相关' : p.type)}</span></div><button class="icon-button" data-action="close-dialog" aria-label="关闭论文详情">${icon('close', 20)}</button></div><h2 class="dialog-title" id="dialog-title">${paperHeading(p, reading, hit)}</h2>${badges.line(p, paperCollectionLabel(p))}${noticeMarkup(publicationNotice(p), esc)}${dialogReadOnly ? '<p class="help">共享文献 · 只读</p>' : ''}${isEarlier(p) || (dialogReadOnly && p.lastSeenAt) ? `<p class="help">${earlierLabel(p)}。最新版本和状态请核对原文。</p>` : ''}<div class="dialog-authors">${esc(p.authors)}</div><dl class="detail-meta"><div><dt>期刊 / 平台</dt><dd>${esc(p.journal)}</dd></div><div><dt>发表日期</dt><dd>${shortDate(p.publishedAt)}</dd></div><div><dt>DOI / 论文标识</dt><dd>${esc(p.doi || '接口未提供 DOI')}${recordIdentifiers(p)}</dd></div><div><dt>文献状态 / 阅读范围</dt><dd>${esc(paperStatusLabel(p))}<br>${reading.label}</dd></div></dl>${downloadDetails(p)}${companionDetails(p, preview)}${reading.hasAbstract ? `<section class="detail-section"><h3>${icon('book', 15)}摘要</h3>${paperAbstract(p, reading, false, hit)}${interpretationBlock(p, reading)}</section>` : paperAbstract(p, reading, false, hit)}${isRetracted(p) ? '<div class="detail-tip">这篇文献有撤稿相关记录，可打开原文查看公告。</div>' : ''}<div class="dialog-actions">${paperDialogActions(p, dialogReadOnly)}</div><div id="dialog-status" class="dialog-status" role="status" aria-live="polite" aria-atomic="true"></div><div class="detail-source">${icon('globe', 12)}来源：${paperCollectionLabel(p)}${abstractCredit} · 文献库收录于 ${shortDate(discoveryDay(p))}（北京）</div></div>`;
  dialog.showModal();
  if (opener?.dataset.action === 'locate-hit') {
    const match = $('mark.reading-hit', dialog);
    if (match) {
      match.tabIndex = -1;
      match.focus({ preventScroll: true });
      match.scrollIntoView({ block: 'center' });
    }
  }
  if (preview) $('.pmc-companion summary', dialog)?.focus();
}
function generateReport() {
  const papers = chooseReportPapers(activePapers(), [...boundPaperIds('selected')], { days: state.settings.reportDays });
  if (!papers.length) { toast(`请先精选最近 ${state.settings.reportDays} 天发表的研究；也可在监控设置中调整范围。`); return; }
  const now = new Date().toISOString();
  const report = { id: `brief-${Date.now()}`, date: beijingDay(), windowStart: dayBefore(state.settings.reportDays - 1), createdAt: now, origin: state.origin, papers: structuredClone(papers.map(p => attachEnrichment(p, translations))) };
  state.reports = [report, ...state.reports].slice(0, 14); state.reportId = report.id;
  const saved = write('reports', state.reports);
  navigate('daily'); toast(saved ? `已生成并保存 ${papers.length} 篇人工精选简报，保留原文摘要与出处。` : '简报已在当前页面生成，但尚未保存；请导出简报或个人备份，并处理本机保存提示。');
}
function download(content, name, type) { const link = document.createElement('a'); const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type })); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
async function loadSample() {
  if (!sample) { toast('文献样本尚未载入，请刷新页面。'); return; }
  if (state.busy) return;
  if ((state.origin === 'live' || state.containsImported) && !write('liveCache', cacheValue())) {
    toast('切换前未能保存当前文献库；请先导出备份，当前内容已保留。'); return;
  }
  samplePinned = true;
  Object.assign(state, { papers: structuredClone(sample.papers), origin: 'sample', containsImported: false, updatedAt: sample.fetchedAt, stats: [], error: '' });
  cacheActive(); navigate('overview'); toast('已切换到真实文献样本；收藏和简报已保留。');
}
function restoreLive() {
  const live = read('liveCache', null);
  const recovered = readLocalReaderState({ getItem: key => key === storageKey + 'cache' ? JSON.stringify(live) : null }, storageKey);
  const safe = recovered.cache;
  if (!safe || recovered.protectedKeys.includes('cache') || !(safe.origin === 'live' || safe.containsImported === true)) {
    toast('未找到可恢复的文献库；当前内容已保留，请核对原备份。'); return;
  }
  samplePinned = false;
  Object.assign(state, { papers: sharedLibraryPapers(safe, []), origin: safe.containsImported === true ? 'sample' : 'live', containsImported: safe.containsImported === true, updatedAt: safe.updatedAt, stats: safe.stats, error: '' });
  cacheActive(); navigate('overview'); toast('已恢复最近一次本地保存的文献库。');
}

document.addEventListener('click', async event => {
  const target = event.target.closest('button,a');
  if (!target) { if (event.target.classList.contains('mobile-shade')) setMenuOpen(false); return; }
  if (target.matches('a.skip-link')) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    const main = $('#main');
    if (!main) return;
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView();
    return;
  }
  if (target.dataset.compareId) { comparison.select(target); return; }
  if (target.dataset.compareOpened) {
    if (state.view === 'bookmarks' && !exportableShelf()) {
      toast('收藏已变化或受保护，请先刷新并核对本机记录。');
      return;
    }
    comparison.openTogether(target);
    return;
  }
  if (target.dataset.onlineSave) { toggleOnlineCitation(target.dataset.onlineSave); return; }
  if (state.view === 'recommendations' && ['all', 'read', 'unread'].includes(target.dataset.recommendationProgress)) {
    if (recommendationProgress === target.dataset.recommendationProgress) return;
    recommendationProgress = target.dataset.recommendationProgress;
    state.page = 1;
    render();
    if (!focusNewResults($('#recommendation-list'), 0)) $('[data-recommendation-progress][aria-pressed="true"]')?.focus();
    return;
  }
  if (target.dataset.view) {
    if (target.tagName === 'A' && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0)) return;
    event.preventDefault(); navigate(target.dataset.view); return;
  }
  if (target.dataset.topic) { state.topic = target.dataset.topic; state.filter = 'all'; state.search = ''; navigate('overview', { reset: false }); return; }
  if (target.dataset.filter) {
    state.filter = target.dataset.filter; state.page = 1;
    if (['research', 'preprint'].includes(state.filter)) { state.readerFilters.kind = 'all'; write('readerFilters', state.readerFilters); }
    render(); $('.tabs .tab.active')?.focus({ preventScroll: true }); return;
  }
  if (target.dataset.paper) { showPaper(target.dataset.paper, target); return; }
  if (target.dataset.select) { const paper = state.papers.find(p => p.id === target.dataset.select); if (isRetracted(paper)) { toast('撤稿相关记录不进入人工精选。'); return; } toggleId('selected', target.dataset.select); return; }
  if (target.dataset.bookmark) { toggleId('bookmarks', target.dataset.bookmark); return; }
  if (target.dataset.action === 'metrics-settings') {
    if ($('#paper-dialog')?.open) $('#paper-dialog').close();
    navigate('sources');
    const panel = $('#journal-metrics');
    if (panel) {
      panel.open = true;
      panel.querySelector('summary')?.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'center' });
    }
    return;
  }
  if (target.dataset.action?.startsWith('metrics-')) { badges.action(target.dataset.action.slice(8)); return; }
  if (target.dataset.action?.startsWith('periodical-')) { periodicals.action(target); return; }
  switch (target.dataset.action) {
    case 'title-first':
      if (!['overview', 'earlier', 'bookmarks'].includes(state.view) || !state.search.trim()) break;
      readerTitleFirst = !readerTitleFirst;
      state.page = 1;
      updateFeed();
      $('#title-first')?.focus({ preventScroll: true });
      break;
    case 'topic-history': {
      const lookup = missingTopicLookup();
      if (lookup) await showHistory(lookup);
      break;
    }
    case 'personal-catalog': case 'journal-catalog': case 'shelf-catalog': openPersonalCatalog(target); break;
    case 'shelf-check': await bookmarkExport.check(); break;
    case 'shelf-locate': {
      const id = target.dataset.target;
      if (state.view !== 'bookmarks' || !bookmarkExport.locate(id)) break;
      const boxes = [...document.querySelectorAll('#online-saved .catalog-abstract')]
        .filter(box => box.dataset.id === id);
      const box = boxes.length === 1 && boxes[0];
      const control = box && (box.querySelector('[data-operation="retry"]') || box.querySelector('[data-action="catalog-abstract"]'));
      if (!control) { toast('未能定位在线摘要，请重新核对收藏。'); break; }
      control.scrollIntoView({ block: 'center' });
      control.focus({ preventScroll: true });
      break;
    }
    case 'shelf-stop': bookmarkExport.stop(); break;
    case 'shelf-ris': await bookmarkExport.save('ris'); break;
    case 'shelf-csv': await bookmarkExport.save('csv'); break;
    case 'catalog-origin-back': returnFromCatalog(); break;
    case 'catalog-refine': refineCatalog(!catalogOrigin.refine); break;
    case 'catalog-unrestrict':
      catalogOrigin = null;
      if (catalogCache) { catalogCache.selection = null; catalogCache.filters = null; }
      catalogPageNumber = 1;
      catalogAbstracts.reset();
      render();
      $('#catalog-query')?.focus();
      break;
    case 'catalog-similar': await openSimilarTitles(target); break;
    case 'catalog-return': closeSimilarTitles(); break;
    case 'similar-scope':
      if (catalogRelated?.scope && !catalogExportJob) {
        const limited = target.dataset.scope === 'matches';
        catalogRelated.limited = limited;
        render();
        document.querySelector('.similar-scopes [aria-pressed="true"]')?.focus({ preventScroll: true });
      }
      break;
    case 'catalog-abstract': {
      const saved = state.view === 'bookmarks';
      if (!saved && state.view !== 'library') break;
      const box = target.closest(saved ? '#online-saved .catalog-abstract' : '#catalog-cards .catalog-abstract');
      if (!box || box.dataset.id !== target.dataset.citation) break;
      const item = (saved ? onlineCitations : catalogVisible).find(p => p.id === box.dataset.id);
      if (saved && !canReopenAbstract(item)) break;
      if (saved && target.dataset.operation !== 'close' && !exportableShelf()) {
        toast('收藏已变化或受保护，请先刷新并核对本机记录。');
        break;
      }
      if (item) await catalogAbstracts.activate(item, target.dataset.operation);
      break;
    }
    case 'catalog-watch-open': case 'catalog-watch-expand': case 'catalog-watch-apply': case 'catalog-watch-new':
    case 'catalog-watch-delete': case 'catalog-watch-reload': case 'catalog-watch-undo': case 'catalog-watch-mark':
      handleCatalogWatch(target.dataset.action.slice('catalog-watch-'.length), target); break;
    case 'reader-history-lookup': {
      if (!target.isConnected || state.view !== 'overview' || $('#search')?.value !== state.search) break;
      const lookup = readerLookup(readerResults());
      if (lookup) await showHistory(lookup);
      break;
    }
    case 'history-from-reader':
      if (state.view === 'overview') await showHistory({ query: state.search.trim() });
      break;
    case 'catalog-from-reader': runCatalog({ query: state.search.trim() }, true); break;
    case 'catalog-alternate': {
      if (catalogFormChanged()) { toast('请先提交改动后的检索条件。'); break; }
      const link = catalogAlternative();
      if (link) {
        runCatalog({ query: link.other });
        $('#catalog-result')?.focus();
      }
      break;
    }
    case 'catalog-expand': {
      const form = $('#catalog-form');
      const field = target.dataset.field;
      if (form && ['query', 'within'].includes(field)) {
        if (form.elements[field].value.trim() !== catalogFilters[field]) { toast('检索词已改变，请先提交新条件。'); break; }
        form.elements[field].value = target.dataset.query;
        submitCatalog(form, false, catalogFilters.section);
      }
      break;
    }
    case 'catalog-clear': runCatalog({}); $('#catalog-query')?.focus(); break;
    case 'catalog-access':
      if (catalogFormChanged()) { toast('请先提交刚修改的条件。'); break; }
      runCatalog({ ...catalogFilters, within: catalogFilters.within ? '' : 'HAS:PMC' });
      $('#catalog-result')?.focus();
      break;
    case 'catalog-ecoli': submitCatalog($('#catalog-form'), true); break;
    case 'catalog-apply': $('#catalog-form').requestSubmit(); break;
    case 'catalog-export': await exportCatalog(target.dataset.format); break;
    case 'catalog-export-cancel': catalogExportJob?.abort(); break;
    case 'catalog-show-authors': {
      const loading = loadCatalogAuthors(catalogPageRows);
      render();
      await loading;
      if (bylineStatus === 'failed') toast('署名暂时无法加载，当前检索结果不受影响。');
      break;
    }
    case 'catalog-authors-retry': bylineStatus = 'idle'; render(); break;
    case 'volume-pause': archiveJob?.abort(); break;
    case 'volume-load': await loadVolumes(); break;
    case 'volume-remote': await loadVolumes(true); break;
    case 'history-classic': {
      if (!quickCatalog) break;
      const fields = historyReader.fields;
      const item = catalogWatches.items.includes(historyReturnWatch) ? historyReturnWatch : null;
      runCatalog(fields, false, resumeCatalogArrivals(item, fields));
      break;
    }
    case 'history-open': {
      const form = $('#catalog-form');
      await showHistory(form ? { ...catalogFormFields(form), section: catalogFilters.section } : {});
      if (state.view === 'library' && quickCatalog) $('#catalog-query')?.focus();
      break;
    }
    case 'history-recent': case 'history-archive':
      if (quickCatalog) historyReader.showRecent(target.dataset.action === 'history-recent');
      break;
    case 'history-earlier': if (quickCatalog) await historyReader.showEarlier(); break;
    case 'history-pair':
    case 'history-phrase': {
      const form = quickCatalog && $('#history-form');
      if (!form) break;
      const input = Object.fromEntries(new FormData(form));
      const pair = target.dataset.action === 'history-pair';
      const [query, within] = pair ? historyReader.retryPair(input) || [] : [historyReader.titlePhrase(input)];
      if (!query) { toast('检索条件已修改，请重新检索。'); break; }
      form.elements.query.value = query;
      if (pair) form.elements.within.value = within;
      form.requestSubmit();
      break;
    }
    case 'history-more': if (quickCatalog) await historyReader.run(); break;
    case 'history-retry': if (quickCatalog) await historyReader.retry(); break;
    case 'history-cancel': if (quickCatalog) { historyReader.stop(); render(); } break;
    case 'history-csv':
    case 'history-ris': if (quickCatalog) await historyReader.exportRows(target.dataset.action.slice(8)); break;
    case 'catalog-retry-missing':
    case 'catalog-retry': await loadCatalog(); break;
    case 'catalog-scope':
      if (catalogDraft) submitCatalog($('#catalog-form'), false, target.dataset.section);
      else runCatalog({ ...catalogFilters, section: target.dataset.section });
      break;
    case 'catalog-prev':
    case 'catalog-next':
      catalogAbstracts.reset();
      catalogPageNumber += target.dataset.action === 'catalog-next' ? 1 : -1;
      render();
      $('#catalog-result')?.focus();
      $('#catalog-result')?.scrollIntoView({ block: 'start' });
      break;
    case 'scope-preview':
      if (state.view !== 'overview' || !state.search.trim()) break;
      scopePreviewOpen = !scopePreviewOpen;
      updateFeed();
      $('#scope-preview-toggle')?.focus({ preventScroll: true });
      if (scopePreviewOpen) loadScopeCounts();
      break;
    case 'preview-retry':
      if (state.view === 'overview' && scopePreviewOpen) {
        $('#scope-preview-toggle')?.focus({ preventScroll: true });
        loadScopeCounts();
      }
      break;
    case 'preview-discovery': case 'search-discovery':
      if (state.view !== 'overview') break;
      discoveryReturn = { checkpoint: state.checkpointScope, page: state.page };
      Object.assign(discoveryFilters, { provider: 'all', topic: discoverySearchTopic(), query: state.search, abstractsOnly: false, progress: 'all', limit: 8 });
      const current = snapshotTime(libraryMeta?.fetchedAt);
      const reuseDiscovery = target.dataset.action === 'preview-discovery' || (current && discovery?.through === beijingDay(current));
      navigate('sources', { reset: false, reuseDiscovery });
      startScopeSearch('sources'); break;
    case 'discovery-back': {
      if (!discoveryReturn) break;
      state.checkpointScope = discoveryReturn.checkpoint;
      const page = discoveryReturn.page;
      navigate('overview', { reset: false });
      if (page > 1) { state.page = page; updateFeed(); }
      $('[data-action="search-discovery"]')?.focus();
      break;
    }
    case 'discovery-expand': {
      const search = $('#discovery-query');
      if (!search || !target.dataset.query) break;
      search.value = discoveryFilters.query = target.dataset.query;
      filterDiscoveries();
      $('#discovery-results [data-action="discovery-expand"]')?.focus({ preventScroll: true });
      break;
    }
    case 'checkpoint-catchup':
      if (currentChanges()) navigate('recommendations', { readingList: 'catchup' });
      break;
    case 'checkpoint-shortlist':
      if ((state.view === 'overview' || quickReading === 'catchup') && currentChanges()) navigate('recommendations', { readingList: 'changes' });
      break;
    case 'shortlist-changes':
    case 'shortlist-toggle':
      if (state.view !== 'recommendations') break;
      shortlistUndo = null;
      if (target.dataset.action === 'shortlist-changes') {
        if (!currentChanges()) break;
        quickReading = quickReading === 'changes' ? 'recent' : 'changes';
      } else quickReading = quickReading ? false : 'recent';
      if (quickReading === 'recent' && (discoveryStatus !== 'ready' || discovery?.through !== beijingDay(libraryMeta.fetchedAt))) void loadDiscoveries();
      renderReaderControl(target.id);
      break;
    case 'retry-discovery': await loadDiscoveries(); break;
    case 'more-discoveries': {
      const first = discoveryFilters.limit;
      discoveryFilters.limit += 8;
      $('#discovery-results').innerHTML = discoveryResults();
      document.querySelectorAll('#discovery-results h3 a')[first]?.focus();
      break;
    }
    case 'clear-discovery':
      pendingDiscovery = scopeSearch = null;
      Object.assign(discoveryFilters, { provider: 'all', topic: 'all', query: '', abstractsOnly: false, progress: 'all', limit: 8 });
      renderReaderControl('discovery-query'); break;
    case 'load-earlier': await loadEarlierPapers(); break;
    case 'preview-earlier': case 'search-earlier': {
      if (state.view !== 'overview') break;
      earlierReturn = { checkpoint: state.checkpointScope, selected: state.filter === 'selected' };
      if (earlierReturn.selected) state.filter = 'all';
      navigate('earlier', { reset: false });
      startScopeSearch('earlier');
      break;
    }
    case 'back-to-current': {
      if (state.view !== 'earlier') break;
      if (earlierReturn?.selected && state.filter === 'all') state.filter = 'selected';
      state.checkpointScope = earlierReturn?.checkpoint || '';
      navigate('overview', { reset: false });
      $('[data-action="search-earlier"]')?.focus();
      break;
    }
    case 'online-recommendation-vote': {
      const surface = state.view === 'library' && target.closest('#catalog-cards') ? catalogVisible
        : state.view === 'online' && online.status === 'ready' && target.closest('#online-results') ? online.items
        : state.view === 'recommendations' && quickReading && target.closest('#recommendation-list') ? discovery?.items
        : inPersonalScope('discovery') && target.closest('#local-topic-results') ? discovery?.items
        : state.view === 'sources' && target.closest('#discovery-results') ? discovery?.items
        : state.view === 'bookmarks' && target.closest('#online-saved') ? onlineCitations : null;
      const citation = surface?.find(item => item.id === target.dataset.votePaper);
      const choice = Number(target.dataset.vote);
      const id = citation && !feedbackBlocked(citation) && recommendationId(citation);
      if (id && [-1, 1].includes(choice)) updateRecommendationVote(id, choice, citation);
      break;
    }
    case 'open-personal-topic': openPersonalTopic(target.dataset.localTopic); break;
    case 'new-personal-topic':
    case 'edit-personal-topic': {
      const item = target.dataset.action === 'edit-personal-topic' && localTopics.find(t => t.id === viewedLocalTopic);
      if (item) topicDraft = { id: item.id, name: item.name, phrases: item.phrases.join('\n'), bilingual: item.bilingual === true, wholeWords: item.wholeWords === true };
      else if (topicDraft.id) topicDraft = { id: null, name: '', phrases: '' };
      viewedLocalTopic = null;
      navigate('topics', { personal: 'editor' });
      $('#local-topic-name')?.focus();
      break;
    }
    case 'expand-personal':
      personalExpanded = true;
      loadScopeCounts();
      break;
    case 'personal-scope': {
      if (!['current', 'earlier', 'discovery'].includes(target.dataset.scope)) break;
      personalScope = target.dataset.scope;
      updateFeed();
      document.getElementById('personal-' + personalScope)?.focus({ preventScroll: true });
      break;
    }
    case 'prepare-personal-search': preparePersonalSearch(); break;
    case 'open-journal': toggleJournal(Number(target.dataset.sourceIndex)); break;
    case 'close-journal': toggleJournal(readerSources.items.findIndex(item => item.kind === 'journal' && item.name === journalReading?.name)); break;
    case 'journal-load':
      if (journalReading && earlierStatus !== 'loading') {
        journalReading.loading = true;
        target.textContent = '正在读取往期…';
        target.setAttribute('aria-disabled', 'true');
        target.focus({ preventScroll: true });
        void loadEarlierPapers(false);
      }
      break;
    case 'journal-earlier': case 'journal-current':
      if (journalReading) {
        journalReading.earlier = target.dataset.action === 'journal-earlier';
        journalReading.limit = 8;
        updateJournal(target.id);
      }
      break;
    case 'journal-more': {
      const count = $('#journal-articles').querySelectorAll('.paper-card').length;
      journalReading.limit += 8;
      updateJournal();
      focusNewResults($('#journal-articles'), count);
      break;
    }
    case 'journal-interest': {
      if (!journalReading || !sourceTerm) break;
      const { rows } = journalRows();
      const saved = rememberMatches(journalInterest(rows), translations);
      toast(saved ? '已将本刊命中词用于本机推荐。' : '未记入推荐，请核对完整词匹配和本机检索偏好。');
      break;
    }
    case 'journal-clear':
      sourceTerm = '';
      $('#source-topic').value = '';
      journalReading.limit = 8;
      updateJournal('journal-title');
      break;
    case 'search-journal': prepareJournalSearch(Number(target.dataset.sourceIndex)); break;
    case 'remove-reader-source': {
      const index = Number(target.dataset.sourceIndex);
      if (readerSources.items[index]) updateReaderSources(null, index);
      break;
    }
    case 'open-catalog': openCatalog(target.dataset.catalog); break;
    case 'clear-personal-query':
      state.search = ''; $('#search').value = ''; updateFeed(); $('#search').focus(); break;
    case 'view-local-topic': case 'edit-local-topic': case 'toggle-local-topic': case 'remove-local-topic':
      changeLocalTopic(target.dataset.action, target.dataset.localTopic); break;
    case 'cancel-local-topic': topicDraft = { id: null, name: '', phrases: '' }; renderReaderControl('local-topic-name'); break;
    case 'local-topic-more': {
      const previousCount = $('#local-topic-results').querySelectorAll('.paper-card').length;
      localTopicPage++;
      render();
      focusNewResults($('#local-topic-results'), previousCount);
      break;
    }
    case 'recommendation-vote': {
      if (dialogReadOnly) break;
      const paper = $('#paper-dialog').open ? dialogPaper : displayedPaper(target.dataset.votePaper);
      const choice = Number(target.dataset.vote);
      const id = paper && !feedbackBlocked(paper) && recommendationId(paper);
      if (id && [-1, 1].includes(choice)) updateRecommendationVote(id, choice, paper);
      break;
    }
    case 'interest-remove': changeInterests({ remove: target.dataset.term }); break;
    case 'interest-clear': changeInterests({ clear: true }); break;
    case 'interest-reset': changeInterests({ reset: true }); break;
    case 'clear-recommendation-vote': updateRecommendationVote(target.dataset.voteId, 0); break;
    case 'recommendation-bilingual':
      if (state.view !== 'recommendations' || (quickReading && quickReading !== 'catchup')) break;
      recommendationBilingual = !recommendationBilingual;
      state.page = 1;
      renderReaderControl('recommendation-bilingual');
      break;
    case 'recommendation-all': case 'recommendation-topics': {
      const topicsOnly = target.dataset.action === 'recommendation-topics';
      if (recommendationTopicsOnly === topicsOnly) break;
      recommendationTopicsOnly = topicsOnly;
      state.page = 1;
      render();
      if (!focusNewResults($('#recommendation-list'), 0)) $('#recommendation-topics')?.focus();
      break;
    }
    case 'recommendation-more': {
      const previousCount = $('#recommendation-list').children.length;
      state.page++;
      render();
      focusNewResults($('#recommendation-list'), previousCount);
      break;
    }
    case 'choose-online-source': $('#online-provider')?.focus(); break;
    case 'online-from-reader': {
      if (state.view !== 'overview' || !state.search.trim()) break;
      const { search, topic, filter, readerFilters, filtersOpen } = state;
      readerReturnContext = {
        filters: { search, topic, filter, readerFilters: { ...readerFilters }, checkpointScope: state.checkpointScope, filtersOpen: $('#reading-filters')?.open ?? filtersOpen },
        scroll: window.scrollY,
        opener: focusSnapshot($('#app'), target),
      };
      const { provider, fields, field, message } = onlineDraftFromReader(state.search);
      cancelOnline();
      const note = target.dataset.compound === 'true' ? '在线关键词按完整短语匹配。请把组合式拆成关键词、任选词组和排除词组再检索。' : '';
      Object.assign(online, { provider, fields, items: [], hitCount: null, status: 'idle', submittedUrl: null, message: note + message });
      navigate('online');
      $(`#online-${field}`)?.focus();
      break;
    }
    case 'return-to-reader': {
      if (state.view !== 'online' || !readerReturnContext) break;
      const { filters, scroll, opener } = readerReturnContext;
      Object.assign(state, filters);
      navigate('overview', { reset: false });
      if (!restoreFocus($('#app'), opener)) $('#feed-list')?.focus({ preventScroll: true });
      window.scrollTo(0, scroll);
      break;
    }
    case 'cancel-online': cancelOnline('已取消检索。'); $('#online-submit')?.focus(); break;
    case 'checkpoint-save': case 'checkpoint-clear': case 'checkpoint-undo': changeCheckpoint(target.dataset.action); break;
    case 'checkpoint-filter': {
      const scope = target.dataset.scope;
      if (!['added', 'restored'].includes(scope) || state.view !== 'overview') break;
      state.checkpointScope = state.checkpointScope === scope ? '' : scope;
      state.page = 1;
      render();
      if (!focusNewResults($('#feed-list'), 0)) $('#feed-list')?.focus();
      break;
    }
    case 'collect': await collect(); break;
    case 'toggle-language': displayMode = displayMode === 'bilingual' ? 'en' : 'bilingual'; write('displayMode', displayMode); render(); break;
    case 'generate-report': generateReport(); break;
    case 'export-local-recovery': {
      download(JSON.stringify({ app: 'bioscope-raw-recovery', version: 1, exportedAt: new Date().toISOString(), note: '原始本机恢复副本，保留原始字符串供核对；不是常规可直接导入的个人备份。', records: localState.rawRecords }, null, 2), `bioscope-原始恢复副本-${beijingDay()}.json`, 'application/json');
      toast('已请求导出原始副本，请确认下载完成后妥善保存。'); break;
    }
    case 'resume-local-storage': {
      const values = { settings: state.settings, cache: cacheValue(), readerFilters: state.readerFilters, readerPresets, readMarks, onlineCitations, recommendationVotes, localTopics, bookmarks: state.bookmarks, selected: state.selected, reports: state.reports, displayMode };
      const result = persistLocalRecovery(browserStorage, values, { protectedKeys: [...protectedStorageKeys], rawRecords: localState.rawRecords, prefix: storageKey });
      result.saved.forEach(key => {
        protectedStorageKeys.delete(key);
        if (Object.hasOwn(paperReferenceRaw, key)) paperReferenceRaw[key] = JSON.stringify(values[key]);
      });
      if (result.saved.includes('readerPresets')) readerPresetRaw = JSON.stringify(readerPresets);
      if (result.saved.includes('readMarks')) readMarksRaw = JSON.stringify(readMarks);
      if (result.saved.includes('onlineCitations')) onlineCitationsRaw = JSON.stringify(onlineCitations);
      if (result.saved.includes('recommendationVotes')) recommendationVotesRaw = JSON.stringify(recommendationVotes);
      if (result.saved.includes('localTopics')) localTopicsRaw = JSON.stringify(localTopics);
      localRecoveryMessage = [result.changed.length ? '部分本机记录已在其他页面变化，为避免覆盖，请刷新后重新核对。' : '', result.failed.length ? '部分恢复内容未能保存，原记录继续保护；请保留原始副本并检查浏览器存储权限或空间。' : ''].filter(Boolean).join(' ');
      render(); toast(localRecoveryMessage || '已按你的选择保存恢复内容，相关本机记录可继续正常保存。'); break;
    }
    case 'retry-translations': await loadTranslations(true); break;
    case 'retry-public-reports': {
      if (publicArchiveBusy) break;
      await refreshPublicArchive();
      if (state.view === 'daily' && !$('#paper-dialog').open) render();
      toast(publicArchive.status === 'ok' ? '公共日报档案已重新读取。' : publicArchiveNotice(publicArchive));
      break;
    }
    case 'more': { const previousCount = $('#feed-list').querySelectorAll('.paper-card').length; state.page++; updateFeed(); focusNewResults($('#feed-list'), previousCount); break; }
    case 'toggle-read': toggleRead(JSON.parse(target.dataset.readMark), target); break;
    case 'shortlist-undo':
      if (quickReading && shortlistUndo && matchingReadMarks(readMarksIndex, shortlistUndo).size) toggleRead(shortlistUndo);
      break;
    case 'edit-query': $('#search').focus(); break;
    case 'search-bilingual': case 'search-all-terms': {
      state.search = target.dataset.query;
      readerTitleFirst = false;
      state.page = 1;
      $('#search').value = state.search;
      updateFeed();
      if (!focusNewResults($('#feed-list'), 0)) $('#search').focus();
      break;
    }
    case 'reset-filters': {
      const resetFromResults = target.closest('#feed-list');
      resetReadingFilters();
      render({ preserveFocus: false });
      if (!resetFromResults || !focusNewResults($('#feed-list'), 0)) $('#reader-summary')?.focus();
      break;
    }
    case 'apply-reader-preset': applyReaderPreset(); break;
    case 'delete-reader-preset': deleteReaderPreset(); break;
    case 'menu': setMenuOpen(true); break;
    case 'close-menu': setMenuOpen(false); break;
    case 'locate-hit': case 'pmc-preview': showPaper(target.dataset.paperId, target); break;
    case 'close-dialog': $('#paper-dialog').close(); break;
    case 'export-report': { const report = allReports().find(r => r.id === target.dataset.report); if (report) { download(reportMarkdown(report, translations, state.papers), `生研日报-${report.date}.md`, 'text/markdown;charset=utf-8'); toast('已导出 Markdown 简报。'); } break; }
    case 'export-report-ris': {
      const report = allReports().find(r => r.id === target.dataset.report);
      if (!report?.papers.length) break;
      download(reportRis(report), `BioScope-${report.kind === 'public_daily' ? 'public' : 'personal'}-${report.date}.ris`, 'application/x-research-info-systems;charset=utf-8');
      toast('已导出本期 RIS 引文。');
      break;
    }
    case 'print-report': window.print(); break;
    case 'copy-report-link': {
      const href = sharedReportLocation(target.dataset.report, location.href);
      if (!href) { toast('无法生成本期公共日报链接。'); break; }
      try { await navigator.clipboard.writeText(href); toast('本期公共日报链接已复制。'); }
      catch { toast('浏览器未允许使用剪贴板，链接未复制。'); }
      break;
    }
    case 'load-sample': await loadSample(); break;
    case 'restore-live': restoreLive(); break;
    case 'export-library': download(JSON.stringify({ app: 'bioscope', version: 1, exportedAt: new Date().toISOString(), papers: state.papers, origin: state.origin, updatedAt: state.updatedAt, selected: state.selected, bookmarks: state.bookmarks, reports: state.reports, settings: state.settings }, null, 2), `bioscope-backup-${beijingDay()}.json`, 'application/json'); toast('已导出当前文献库、站内收藏、精选、个人简报和监控设置。'); break;
    case 'import-library': $('#backup-file').click(); break;
    case 'export-reader-transfer': exportReaderTransfer(); break;
    case 'import-reader-transfer': $('#reader-transfer-file').click(); break;
    case 'confirm-reader-transfer': finishReaderTransfer(true); break;
    case 'cancel-reader-transfer': finishReaderTransfer(false); break;
    case 'copy-citation': { const p = displayedPaper(target.dataset.paperId); if (!p) break; const citation = `${p.authors}. ${p.title}. ${p.journal}. ${p.publishedAt || ''}. ${p.url}`; try { await navigator.clipboard.writeText(citation); toast('引用信息已复制，请按投稿规范核对格式。'); } catch { toast('浏览器未允许剪贴板，请使用原文页面的引用功能。'); } break; }
    case 'copy-shared-paper': {
      const link = !dialogReadOnly && (earlierPaperLink(dialogPaper) || linkForDialogPaper(dialogPaper));
      if (!link) { toast('当前详情无法与共享快照唯一匹配，链接未复制。'); break; }
      try { await navigator.clipboard.writeText(link); toast('站内文献链接已复制。'); }
      catch { toast('浏览器未允许剪贴板，链接未复制。'); }
      break;
    }
    case 'dismiss-paper-link': clearPaperLink(); render(); $('#main')?.focus({ preventScroll: true }); break;
    case 'open-pending-paper': openPendingPaper(); break;
    case 'retry-earlier-link': await checkEarlierPaperLink(true); break;
  }
});
document.addEventListener('input', event => {
  if (event.target.id?.startsWith('periodical-')) periodicals.input(event.target);
  const form = event.target.form;
  if (event.target.id === 'catalog-save-name') catalogSaveName = event.target.value;
  if (form?.id === 'catalog-form') catalogDraft = { ...catalogFormFields(form), advanced: $('#catalog-advanced').open };
  if (form?.id === 'history-form') {
    historyReader.draft(Object.fromEntries(new FormData(form)), $('#history-limits').open);
    const slot = $('#history-id-action'), action = historyReader.identifierAction();
    if (slot.innerHTML !== action) slot.innerHTML = action;
    const pair = $('[data-action="history-pair"]');
    if (pair) pair.hidden = !historyReader.retryPair();
    if ($('[data-compare-group]')) comparison.syncOpened();
  }
  if (form?.id === 'catalog-form' && catalogExportJob && catalogFormChanged()) catalogExportJob.abort();
});
document.addEventListener('toggle', event => {
  if (event.target.id === 'catalog-recent' && event.target.isConnected) {
    const panel = $('#catalog-recent-matches');
    if (!event.target.open) panel.replaceChildren();
    else if (!panel.firstChild) panel.innerHTML = catalogRecentList();
  }
  if (event.target.id === 'periodical-browser' && event.target.isConnected) periodicals.toggle(event.target);
  if (event.target.id === 'catalog-saved' && event.target.isConnected) catalogWatchOpen = event.target.open;
}, true);
const searchInput = createSearchInputController(value => {
  if (value !== state.search) readerTitleFirst = false;
  scopeSearch = null;
  pendingSearch = Boolean(value.trim());
  state.search = value; state.page = 1; updateFeed();
});
document.addEventListener('submit', event => {
  if (event.target.id === 'catalog-save-form') {
    event.preventDefault();
    saveCatalogWatch();
    return;
  }
  if (event.target.id === 'history-form' && quickCatalog) {
    event.preventDefault();
    catalogAbstracts.reset();
    const form = event.target;
    const fields = Object.fromEntries(new FormData(form));
    historyReader.draft(fields, $('#history-limits').open);
    historyReader.run(fields, event.submitter?.id === 'history-separate').then(() => {
      const status = $('#history-status')?.parentElement;
      if (status && status.getBoundingClientRect().bottom > innerHeight - 160 && !$('#history-form :focus-visible:not([type="submit"])')) {
        status.scrollIntoView({ block: 'start' });
      }
    });
    return;
  }
  if (event.target.id === 'catalog-form') {
    event.preventDefault();
    submitCatalog(event.target);
    return;
  }
  if (event.target.id === 'reader-source-form') {
    event.preventDefault();
    updateReaderSources(Object.fromEntries(new FormData(event.target)));
    return;
  }
  if (event.target.id === 'local-topic-form') {
    event.preventDefault();
    const data = new FormData(event.target);
    Object.assign(topicDraft, { name: data.get('name'), phrases: data.get('phrases'), bilingual: data.has('bilingual'), wholeWords: data.has('wholeWords') });
    submitLocalTopic();
    return;
  }
  if (event.target.id === 'online-search-form') {
    event.preventDefault();
    void submitOnline(Object.fromEntries(new FormData(event.target)));
    return;
  }
  if (event.target.id !== 'reader-preset-form') return;
  event.preventDefault();
  const name = $('#reader-preset-name').value.trim();
  if (!name) { toast('请输入预设名称。'); return; }
  if (readerPresets.some(item => item.name === name)) { toast('已有同名预设，请使用其他名称。'); return; }
  if (readerPresets.length >= READER_PRESET_LIMITS.count) { toast(`最多可保存 ${READER_PRESET_LIMITS.count} 个搜索预设，请先删除一个再试。`); return; }
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const preset = readerPresetSnapshot({ ...state, id, name });
  if (!preset) { toast('当前搜索或期刊名称超出可保存范围，请调整筛选后再试。'); return; }
  if (!saveReaderPresets([...readerPresets, preset])) return;
  readerPresetName = '';
  readerPresetId = preset.id;
  renderReaderControl('reader-preset-select');
  toast(`已保存预设「${name}」。`);
});
document.addEventListener('input', event => {
  if (event.target.id === 'discovery-query') {
    scopeSearch = null;
    pendingDiscovery = event.target;
    discoveryFilters.query = event.target.value;
    filterDiscoveries(); return;
  }
  if (event.target.form?.id === 'local-topic-form') {
    topicDraft[event.target.name] = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    if ((event.target.id === 'local-topic-phrases' || event.target.type === 'checkbox') && !event.isComposing) updateTopicPreview();
  }
  if (event.target.id === 'reader-preset-name') readerPresetName = event.target.value;
  if (event.target.form?.id === 'online-search-form' && event.target.name !== 'provider') {
    online.fields[event.target.name] = event.target.value;
    if (event.target.name === 'doi' && online.provider !== 'europepmc') {
      for (const input of event.target.form.querySelectorAll('input:not([name="doi"])')) input.disabled = Boolean(event.target.value.trim());
    }
    updateOnlineConditionsNote(event.target.form);
  }
});
document.addEventListener('focusout', event => {
  if (pendingReadingRender && event.target.form?.id === 'local-topic-form') setTimeout(flushReadingRender, 0);
});
document.addEventListener('compositionstart', event => {
  if (event.target.id === 'reader-preset-name') composingPresetName = true;
});
document.addEventListener('compositionend', event => {
  if (event.target.id === 'local-topic-phrases') {
    topicDraft.phrases = event.target.value;
    updateTopicPreview();
    return;
  }
  if (event.target.id !== 'reader-preset-name') return;
  composingPresetName = false;
  readerPresetName = event.target.value;
  if (pendingReadingRender) setTimeout(flushReadingRender, 0);
});
for (const type of ['input', 'compositionstart', 'compositionend']) {
  document.addEventListener(type, event => {
    if (event.target.id !== 'search') return;
    if (type === 'compositionstart' || event.isComposing) composingSearch = true;
    if (type === 'compositionend') composingSearch = false;
    searchInput(event);
    if (type === 'compositionend' && pendingReadingRender) setTimeout(flushReadingRender, 0);
  });
}
document.addEventListener('change', async event => {
  if (event.target.id === 'metrics-file') { await badges.select(event.target.files?.[0]); return; }
  if (event.target.id === 'catalog-fold') {
    if (catalogFormChanged()) {
      event.target.checked = !event.target.checked;
      toast('请先提交改动后的检索条件。');
      return;
    }
    catalogFoldVersions = event.target.checked;
    catalogPageNumber = 1;
    catalogAbstracts.reset();
    render();
    $('#catalog-fold')?.focus({ preventScroll: true });
    return;
  }
  if (event.target.id === 'catalog-order') {
    if (catalogFormChanged()) {
      event.target.value = catalogCache.presentation.mode;
      toast('请先提交改动后的检索条件。');
      return;
    }
    catalogOrder = event.target.value;
    catalogPageNumber = 1;
    catalogAbstracts.reset();
    render();
    $('#catalog-order')?.focus({ preventScroll: true });
    return;
  }
  if (event.target.id === 'search') { rememberSearch(event.target); return; }
  if (event.target.id === 'discovery-query' && !event.isComposing) { rememberDiscovery(event.target); return; }
  if (event.target.id === 'interest-compare') { render(); $('#interest-compare')?.focus({ preventScroll: true }); return; }
  if (event.target.id === 'interest-weight') { changeInterests({ weight: Number(event.target.value) }, event.target.id); return; }
  if (event.target.id === 'interest-picks') { changeInterests({ picks: event.target.checked }, event.target.id); return; }
  if (event.target.id === 'discovery-with-abstract') {
    discoveryFilters.abstractsOnly = event.target.checked;
    discoveryFilters.progress = 'all';
    $('#discovery-progress-control').outerHTML = discoveryProgress(discovery.items);
    filterDiscoveries(); return;
  }
  if (event.target.id === 'discovery-progress') {
    discoveryFilters.progress = event.target.value;
    filterDiscoveries(); return;
  }
  if (event.target.id === 'discovery-provider' || event.target.id === 'discovery-topic') {
    discoveryFilters[event.target.id === 'discovery-topic' ? 'topic' : 'provider'] = event.target.value;
    filterDiscoveries(); return;
  }
  if (event.target.id === 'source-topic') {
    sourceTerm = event.target.value;
    if (journalReading) { journalReading.limit = 8; updateJournal(); }
    return;
  }
  if (event.target.id === 'source-kind') {
    const site = event.target.value === 'site';
    $('#source-url-label').hidden = !site;
    $('#source-url').disabled = !site;
    $('#source-url').required = site;
    if (site) $('#source-name').removeAttribute('list');
    else $('#source-name').setAttribute('list', 'journal-names');
    $('#source-name-label').textContent = site ? '网站名称' : '期刊全名或标准缩写';
    $('#source-name').placeholder = site ? '例如 学会期刊主页' : '例如 Nature Methods';
    return;
  }
  if (event.target.id === 'online-provider' && Object.hasOwn(ONLINE_SOURCES, event.target.value)) {
    cancelOnline();
    Object.assign(online, { provider: event.target.value, items: [], hitCount: null, status: 'idle', submittedUrl: null, message: '' });
    renderReaderControl('online-provider');
    return;
  }
  if (event.target.id === 'reader-transfer-file') {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) await previewReaderTransfer(file);
    return;
  }
  if (event.target.id === 'reader-preset-select') { readerPresetId = event.target.value; return; }
  const readerField = { 'reader-journal': 'journal', 'reader-days': 'days', 'reader-kind': 'kind', 'reader-abstract': 'abstract', 'reader-date-basis': 'dateBasis', 'reader-progress': 'progress' }[event.target.id];
  if (readerField) {
    state.readerFilters[readerField] = readerField === 'days' ? Number(event.target.value) : event.target.value;
    if (readerField === 'kind' && ['research', 'preprint'].includes(state.filter)) state.filter = 'all';
    state.page = 1;
    if (readerField !== 'dateBasis') state.filtersOpen = true;
    write('readerFilters', state.readerFilters); renderReaderControl(event.target.id); return;
  }
  if (event.target.id === 'download-group') { downloadGroup = event.target.value; render(); }
  if (event.target.id === 'topic-filter') { state.topic = event.target.value; state.page = 1; renderReaderControl('topic-filter'); }
  if (event.target.id === 'report-selector') { state.reportId = event.target.value; history.replaceState(null, '', reportLocation(state.reportId, location.href)); render(); }
  if (event.target.id === 'backup-file' && event.target.files[0]) {
    try {
      const file = event.target.files[0];
      if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5 MB 上限');
      const data = JSON.parse(await file.text());
      const prepared = prepareBackupImport(state, data);
      const { selected, bookmarks, ...patch } = prepared.patch;
      samplePinned = false;
      Object.assign(state, patch);
      const saved = [cacheActive(), write('reports', state.reports), write('settings', state.settings)].every(Boolean);
      const referenceFailures = [['selected', selected], ['bookmarks', bookmarks]].flatMap(([field, references]) => {
        const status = savePaperReferences(field, references);
        return status === 'saved' ? [] : [referenceSaveMessage(field, status)];
      });
      navigate('overview');
      const result = saved && !referenceFailures.length ? '个人数据已合并，按文献样本标记，请核对出处。' : '个人数据未能完整保存，请保留原备份。';
      toast([result, ...referenceFailures, prepared.skippedReports ? `跳过 ${prepared.skippedReports} 条日期或字段无效的日报。` : ''].filter(Boolean).join(' '));
    } catch (error) { toast(`导入失败：${error.message}`); }
  }
});
document.addEventListener('toggle', event => { if (event.target.id === 'reading-filters') state.filtersOpen = event.target.open; }, true);
document.addEventListener('submit', event => {
  if (event.target.id !== 'settings-form') return;
  event.preventDefault();
  const form = new FormData(event.target); const topics = form.getAll('topics');
  if (!topics.length) { toast('请至少选择一个关注方向。'); return; }
  state.settings = { topics, days: Number(form.get('days')), reportDays: Number(form.get('reportDays')) };
  const saved = write('settings', state.settings);
  toast(saved ? '监控设置已保存，下次采集使用新的范围。' : '设置已更新到当前页面，但尚未保存；请处理本机数据恢复提示或检查浏览器存储。'); render();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && !composingSearch && event.target.id === 'search') {
    rememberSearch(event.target);
    const query = event.target.value.trim();
    const recent = state.view === 'overview' && query && query === state.search.trim() && readerResults();
    if (recent && !recent.error && !recent.papers.length && (productName(query) ||
        (!activeReaderLabels().length && state.topic === 'all' && state.filter === 'all'))) {
      event.preventDefault();
      runCatalog({ query }, true);
      return;
    }
  }
  if (event.key === 'Enter' && !event.isComposing && event.target.id === 'discovery-query') rememberDiscovery(event.target);
  if ($('#compare-dialog').open) return;
  if (event.key === 'Escape' && readerTransferPreview && event.target.closest('#reader-transfer-preview')) {
    event.preventDefault(); finishReaderTransfer(false); return;
  }
  if (mobileMenuOpen && navigationMedia.matches && !$('#paper-dialog').open) {
    if (event.key === 'Escape') { event.preventDefault(); setMenuOpen(false); return; }
    if (trapFocus(event, $('.sidebar'))) return;
  }
  if (event.key === 'Escape' && catalogRelated && !$('#paper-dialog').open) {
    event.preventDefault(); closeSimilarTitles(); return;
  }
  if (shouldFocusSearchShortcut(event, document.activeElement) && !$('#paper-dialog').open) {
    if (catalogRelated) closeSimilarTitles();
    if (catalogOrigin) refineCatalog(true);
    event.preventDefault(); setMenuOpen(false, { returnFocus: false }); $(state.view === 'library' ? '#catalog-query' : '#search')?.focus();
  }
});
navigationMedia.addEventListener('change', () => {
  const focusWasInSidebar = $('.sidebar')?.contains(document.activeElement);
  const focusWasClose = document.activeElement?.classList.contains('sidebar-close');
  mobileMenuOpen = false; syncNavigation();
  if (navigationMedia.matches && focusWasInSidebar) $('#navigation-toggle')?.focus({ preventScroll: true });
  else if (!navigationMedia.matches && focusWasClose) $('.sidebar .nav-link.active')?.focus({ preventScroll: true });
});
$('#paper-dialog').addEventListener('close', () => {
  if ($('#paper-dialog').open) return;
  const status = $('#dialog-status'); if (status) status.textContent = '';
  flushReadingRender();
  if (dialogReadOnly) {
    clearPaperLink();
    $('#main')?.focus({ preventScroll: true });
  } else if (!restoreFocus($('#app'), dialogReturnFocus)) {
    const opener = [...document.querySelectorAll('.paper-title[data-paper]')].find(button => button.dataset.paper === dialogPaperId);
    if (opener) opener.focus({ preventScroll: true });
    else if (dialogResultIndex !== null) focusAfterResultChange(dialogResultIndex);
    else if (dialogRecommendationIndex === null || !focusNewResults($('#recommendation-list'), dialogRecommendationIndex)) {
      $('#main')?.focus({ preventScroll: true });
    }
  }
  dialogReturnFocus = null; dialogPaperId = null; dialogPaper = null; dialogResultIndex = null; dialogReadOnly = false;
  dialogRecommendationOpener = false; dialogRecommendationIndex = null;
});
$('#paper-dialog').addEventListener('click', event => { if (event.target === $('#paper-dialog')) { const rect = event.target.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.target.close(); } });
window.addEventListener('hashchange', () => {
  // Startup reads the latest hash before its first render. An earlier render
  // would let a reader start exporting against the temporary library.
  if (!readerReady) { historyReader?.stop(); return; }
  const search = catalogFromHash(location.hash);
  if (search) return openCatalogLink(search);
  const view = location.hash.slice(1);
  if (Object.hasOwn(views, view)) navigate(view);
});


async function fetchJson(url, bypassCache = false) {
  return (await fetchReaderJson(url, { refresh: bypassCache }))?.data ?? null;
}
// Keep the open paper and its highlighted passages in place. Offer a
// verified translation without replacing the reader's current selection.
function offerOpenTranslation() {
  const dialog = $('#paper-dialog');
  if (!dialog.open || !dialogPaper) return;
  const original = $('.detail-section > .original-abstract', dialog);
  if (!original || $('.late-translation', dialog)) return;
  const { translation, bilingual } = readingAvailability(dialogPaper, translations);
  if (translation?.sourceNote && !$('.source-note', original.parentElement)) {
    original.insertAdjacentHTML('beforebegin', `<p class="source-note" lang="zh-CN"><strong>原文来源提示：</strong>${esc(translation.sourceNote)}</p>`);
  }
  if (displayMode !== 'bilingual' || !bilingual) return;
  original.insertAdjacentHTML('beforebegin', `<details class="late-translation">
    <summary>查看中文辅助译文</summary>
    <div lang="zh-CN"><strong>${esc(translation.titleZh)}</strong><p>${esc(translation.abstractZh)}</p></div>
  </details>`);
}

const waitForReaderControl = waitForControlRelease($('#app'));
async function loadTranslations(manual = false) {
  if (!['idle', 'failed'].includes(translationStatus)) return;
  translationStatus = translationStatus === 'idle' ? 'loading' : 'retrying';
  const button = $('[data-action="retry-translations"]');
  if (button) {
    button.setAttribute('aria-disabled', 'true');
    button.textContent = '正在重试…';
  }
  const items = translationCatalogItems(await fetchJson('./translations.json', translationStatus === 'retrying'));
  // Keep the visible results and their actions in sync until release.
  if (readerReady) await waitForReaderControl();
  translationStatus = items ? 'ready' : 'failed';
  if (items) translations = items;
  if (!readerReady) return;
  if (items) {
    comparison.translationsReady();
    offerOpenTranslation();
  }
  const onRetry = document.activeElement?.dataset.action === 'retry-translations';
  pendingReadingRender = true;
  flushReadingRender();
  if (items && onRetry && !pendingReadingRender) $('#main')?.focus({ preventScroll: true });
  if (manual) toast(items ? '补充译文已恢复。' : '译文仍无法加载，请稍后重试。');
}
function acceptPublicArchive(data) {
  const prepared = preparePublicArchive(data, publicArchive);
  const changed = JSON.stringify(prepared) !== JSON.stringify(publicArchive);
  publicArchive = prepared; publicReports = prepared.reports;
  return changed;
}
async function refreshPublicArchive() {
  if (publicArchiveBusy) return false;
  publicArchiveBusy = true;
  try { return acceptPublicArchive(await fetchJson('./public-reports.json')); }
  finally { publicArchiveBusy = false; }
}
const initialLink = publishedWeb && !location.search && catalogFromHash(location.hash);
const preparingText = initialLink?.quick && historyReader?.prepare(initialLink);
// Give shared records priority when the history index is already loading.
// Single identifiers and searches without preloading keep their original start.
const deferTranslations = (preparingText || initialLink?.identifiers) &&
  !state.containsImported && !navigator.connection?.saveData;
const initialTranslations = deferTranslations ? null : loadTranslations();
const [sampleData, sharedResult, statusData, publicData] = await Promise.all([
  fetchJson('./sample.json'), getSharedSnapshot(null),
  // GitHub Pages has no local collector. Its 404 must never delay the reader.
  publishedWeb ? null : fetchJson('./api/status'), fetchJson('./public-reports.json'),
]);
acceptPublicArchive(publicData);
sample = Array.isArray(sampleData?.papers) ? { ...sampleData, papers: sampleData.papers.map(withBioAITopic) } : null;
// A saved public copy may rescue a failed download, but it must never
// displace private imports or a newer library saved by the reader.
const keepLocal = sharedResult.fallback && (cache?.containsImported ||
  (cache?.origin === 'live' && Date.parse(cache.updatedAt) >= Date.parse(sharedResult.library?.fetchedAt)));
const initialRefresh = planSharedRefresh(null, keepLocal ? null : sharedResult.library, cacheValue(), false);
sharedSnapshotStatus = sharedResult.fallback || initialRefresh.status;
libraryMeta = initialRefresh.library;
sharedAvailable = sharedSnapshotStatus === 'updated';
backendStatus = statusData?.available === true ? statusData : null;
if (initialRefresh.patch) {
  Object.assign(state, initialRefresh.patch);
  appliedPublicLists.add(state.papers);
} else if (!cache && sample) { state.papers = sample.papers; state.updatedAt = sample.fetchedAt; }
else if (!cache && !sample) state.error = INITIAL_LIBRARY_ERROR;
const initialNavigation = incomingPaperNavigation(location.href);
// Live snapshots carry their own translations. Direct links and saved or
// sample libraries may depend on the separate catalog for the first paper.
if (initialNavigation.paper || initialNavigation.reportId || location.hash === '#daily' ||
    state.containsImported || !state.papers.some(paper => paper.enrichment)) await initialTranslations;
state.reportId = initialNavigation.reportId;
const linkedPaper = initialNavigation.paper ? resolveSharedPaper(initialNavigation.paper, sharedRecordIndex()) : null;
if (linkedPaper && linkedPaper.status !== 'found') {
  pendingPaperRequest = initialNavigation.paper;
  paperLinkStatus = linkedPaper.status === 'missing'
    ? (sharedAvailable ? 'checking' : 'unavailable') : linkedPaper.status;
}
const linkedSearch = !state.reportId && !linkedPaper && catalogFromHash(location.hash);
const initialView = linkedSearch ? 'library' : location.hash.slice(1);
state.view = state.reportId ? 'daily' : linkedPaper ? 'overview' : (Object.hasOwn(views, initialView) ? initialView : 'overview');
readerReady = true;
if (state.view === 'earlier') void loadEarlierPapers(false);
if (state.view === 'sources') void loadDiscoveries();
const openingSearch = linkedSearch && openCatalogLink(linkedSearch);
if (!linkedSearch) render({ keepScroll: false });
if (deferTranslations) {
  // A group may need the archive. A text search must not hold up the reader.
  if (initialLink.identifiers) void Promise.resolve(openingSearch).then(() => loadTranslations());
  else void loadTranslations();
}
if (linkedPaper?.status === 'found') showPaperRecord(linkedPaper.paper, { readOnly: true });
else if (paperLinkStatus === 'checking') void checkEarlierPaperLink(true);
async function refreshBackendStatus() {
  if (!backendStatus?.available || runtimeRefreshBusy || document.hidden) return;
  runtimeRefreshBusy = true;
  try {
    const status = await fetchJson('./api/status');
    backendStatus = status?.available === true ? status : { ...backendStatus, pipelineBusy: null, statusWarning: '本次未能读取本地状态接口，当前任务结果暂未核实；已保存数据保留。' };
    updateHealthDisplay();
  } finally { runtimeRefreshBusy = false; }
}
setInterval(refreshBackendStatus, 15000);
document.addEventListener('visibilitychange', flushReadingRender);
window.addEventListener('online', () => loadTranslations());
setTimeout(() => { if (!document.hidden && navigator.onLine) loadTranslations(); }, 60000);
async function refreshSharedData() {
  if (sharedRefreshJob) return sharedRefreshJob;
  if (document.hidden || $('#paper-dialog').open || $('#compare-dialog').open) return;
  sharedRefreshJob = refreshSnapshot();
  try { await sharedRefreshJob; } finally { sharedRefreshJob = null; }

  async function refreshSnapshot() {
    const response = await getSharedSnapshot(libraryMeta);
    if (document.hidden || $('#paper-dialog').open || $('#compare-dialog').open) return;
    const next = planSharedRefresh(libraryMeta, response.library, cacheValue(), samplePinned);
    const wasAvailable = sharedAvailable;
    libraryMeta = next.library;
    sharedSnapshotStatus = response.fallback || next.status;
    sharedAvailable = sharedSnapshotStatus === 'same' || sharedSnapshotStatus === 'updated';
    if (!wasAvailable && sharedAvailable) pendingReadingRender = true;
    if (next.patch) {
      Object.assign(state, next.patch);
      appliedPublicLists.add(state.papers);
      if (next.status === 'updated' && earlierStatus !== 'idle') void loadEarlierPapers(false, true);
      if (state.error === INITIAL_LIBRARY_ERROR) state.error = '';
      if (!publishedWeb || !publicCopySaved || state.containsImported) cacheActive();
      pendingReadingRender = true;
      flushReadingRender();
      toast(sharedAvailable ? '后台文献库已更新。' : '已恢复上次保存的公开主库。');
    }
    refreshPaperLinkNotice();
    // Retry archive reads independently of the shared library.
    if ((next.status === 'updated' || publicArchive.status !== 'ok') && await refreshPublicArchive()) pendingReadingRender = true;
    flushReadingRender();
    updateHealthDisplay();
    if (publishedWeb && sharedAvailable) signalReady();
  }
}
setInterval(refreshSharedData, 60000);
if (publishedWeb) {
  const retryPublic = () => { if (!sharedAvailable && !document.hidden) void refreshSharedData(); };
  window.addEventListener('online', retryPublic);
  document.addEventListener('visibilitychange', retryPublic);
}
paintWebRelease = startWebUpdates(APP_VERSION, () => state.view, () => libraryMeta?.fetchedAt);
paintWebRelease();

// Hosts can wait for the first usable render before switching readers.
function signalReady() {
  const marker = document.documentElement.dataset;
  if (sharedAvailable && libraryMeta?.fetchedAt && $('#main')) {
    delete marker.bioscopeFallback;
    marker.bioscopeLibrary = libraryMeta.fetchedAt;
    marker.bioscopeReady = APP_VERSION;
  } else if (publishedWeb) marker.bioscopeFallback = '1';
}
signalReady();
