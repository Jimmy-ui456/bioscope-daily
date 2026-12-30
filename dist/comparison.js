import { canCompare, comparisonLink, comparisonById, refreshComparison, toggleComparison, openedComparison } from './compare-selection.js?v=0.2.203';
import { cleanDoi, publicationNotice } from './core.js?v=0.2.203';
import { recordLinks } from './paper-navigation.js?v=0.2.203';
import { noticeMarkup } from './publication-notices.js?v=0.2.203';
import { catalogFile } from './catalog-export.js?v=0.2.203';

// Return only an exact excerpt of the current abstract. Never infer cohort independence.
const humanGroup = /\b(?:participants|patients|subjects|adults|volunteers|individuals|children|infants|adolescents|people|men|women|twins|boys|girls|mothers|teenagers|students|residents|donors|newborns|athletes)\b/i;
const groupCount = new RegExp('\\b[1-9][\\d,]*\\s+(?:[a-z][\\w-]{0,20}\\s+){0,3}' + humanGroup.source, 'i');
const recruitment = /\b(?:recruited|enrolled|enrolment|enrollment|randomi[sz]ed to|aged?\s+[≥≤<>\s]*\d+|n\s*=\s*[\d,]+)\b/i;
const cohortSource = /\b(?:UK Biobank|NHANES|National Health and Nutrition Examination Survey|The Cancer Genome Atlas|TCGA|ADNI)\b/i;
const methods = /\b(?:methods?|cohort|included|randomi[sz]ed|collected|studied|analy[sz]ed|examined|recruited|enrolled|screened|obtained|eligible|comprised|comprising|assessed|reviewed|from|using)\b/i;
export function populationSentence(text) {
  if (typeof text !== 'string' || text.length > 16000 || !text.trim() ||
      typeof globalThis.Intl?.Segmenter !== 'function') return '';
  let sentences;
  try { sentences = new Intl.Segmenter('en', {granularity: 'sentence'}).segment(text); }
  catch { return ''; }
  let best = '', score = 0;
  for (const {segment} of sentences) {
    const s = segment.trim();
    if (s.length < 18 || s.length > 560 ||
        /\b(?:digital twins?|virtual|simulated|synthetic|hypothetical|meta-analysis|systematic review|previous studies|will be|we plan|we aim|should be|previously reported|estimated prevalence|million|billion|each year|annually|worldwide)\b/i.test(s)) continue;
    // A chemical donor count is not a participant count. Preserve the
    // original sentence for display if it also describes a human group.
    const groups = s.replace(/\b(?:electron|proton|hydrogen|h(?:ydrogen)?[\s\p{Pd}]+bond)[\s\p{Pd}]+donors\b/giu, '#');
    const people = humanGroup.test(groups);
    const count = people && groupCount.test(groups);
    const sampled = people && recruitment.test(s);
    const method = methods.test(s);
    const named = method && cohortSource.test(s);
    if (!count && !sampled && !named) continue;
    if (!method && /^(?:results?|background|abstract|conclusions?)\b/i.test(s) && !sampled) continue;
    const weight = 3 * count + 3 * sampled + 2 * named + 2 * method + /^methods?\b/i.test(s);
    if (weight > score) { score = weight; best = s; }
  }
  return best;
}

function comparisonLinks(paper, notice) {
  const { source, sourceId, url, catalogPreview } = paper;
  const record = url === 'https://europepmc.org/article/' + source + '/' + sourceId;
  const announcement = notice?.items.some(item => item.type === 'ErratumFor' || item.type === 'RetractionOf');
  const links = [[url, record ? '来源题录' : announcement ? '核对公告' : '核对原文']];
  if (notice?.hold || paper.version || paper.publishedDoi || paper.isPreprint || paper.publicationType === 'preprint') return links;
  const doi = cleanDoi(paper.doi);
  if (paper.doi && (!doi || doi.length > 350 || !/^[a-z0-9+._;()/-]+$/.test(doi) ||
      doi.split('/').some(part => !part || part === '.' || part === '..'))) return links;
  const original = doi && 'https://doi.org/' + doi;
  if (catalogPreview ? !record : !record && original !== url) return links;
  const { pubmed, pmc } = recordLinks(catalogPreview ? { ...paper, collection: 'Europe PMC' } : paper);
  if (!pubmed && !pmc) return links;
  if (catalogPreview && original) links.push([original, 'DOI']);
  if (pmc) links.push([pmc, 'PMC 全文入口']);
  return links;
}

export function comparisonReferences(paper, esc) {
  if (!canCompare(paper)) return '';
  const notice = publicationNotice(paper);
  const links = comparisonLinks(paper, notice).map(([url, label]) =>
    `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`);
  const sources = links.length === 1 ? links[0] : `<div class="compare-links">${links.join('')}</div>`;
  return sources + noticeMarkup(notice, esc);
}

// Exact spellings only. Do not infer shared people, datasets or transitive links.
export function sharedBylines(lists) {
  const groups = lists.map(() => []);
  const known = lists.map(names => new Set(names));
  for (let i = 0; i < lists.length; i++) {
    if (known[i].size < 3 || known[i].size !== lists[i].length) continue;
    for (let j = i + 1; j < lists.length; j++) {
      if (known[j].size < 3 || known[j].size !== lists[j].length) continue;
      const names = lists[i].filter(name => known[j].has(name));
      if (names.length < 3 || names.length * 5 < Math.min(lists[i].length, lists[j].length)) continue;
      groups[i].push({ index: j, names });
      groups[j].push({ index: i, names });
    }
  }
  return groups;
}

function bylineNote(groups, letters, esc) {
  if (!groups.length) return '';
  const pairs = groups.map(({ index, names }) => '与 ' + letters[index] + ' 相同 ' + names.length + ' 处');
  const rows = groups.map(({ index, names }) =>
    '<p><strong>与 ' + letters[index] + ' 对照</strong><br>' + names.map(name => esc(name)).join(' · ') + '</p>');
  return '<details class="compare-names"><summary>署名写法 · ' + pairs.join('，') + '</summary>' +
    '<p>作者可能同名，同一作者也会使用不同数据。请核对原文中的样本或数据来源。</p>' + rows.join('') + '</details>';
}

// Page lifetime only. Neither the picks nor the comparison text are persisted.
export function createComparison({ papers, reading, source, esc, notify, bookmark, save, exportRows, download,
  canSaveGroup, saveGroup, names = () => [], listedPapers = () => [] }) {
  const dialog = document.getElementById('compare-dialog');
  const bar = document.getElementById('compare-strip');
  const show = document.getElementById('compare-open');
  const status = document.getElementById('compare-status');
  const clear = document.getElementById('compare-clear');
  let picks = [], active = 0, secondary = false, lastToggle = null;
  let positions = [], alternate = [], beforeHints = null;
  const selected = id => picks.some(item => item.id === id);
  function button(p) {
    if (!canCompare(p)) return '';
    const pick = `<button type="button" class="compare-pick" data-compare-id="${esc(p.id)}" aria-label="对读：${esc(p.title)}" aria-pressed="${selected(p.id)}">${selected(p.id) ? '已选对读' : '对读'}</button>`;
    return p.catalogPreview ? pick + '<button type="button" class="compare-pick" data-compare-opened aria-haspopup="dialog" hidden></button>' : pick;
  }
  function openedRows(group = false) {
    if (picks.length) return [];
    if (group) {
      const rows = listedPapers();
      if (!rows.length) return [];
      const current = papers();
      // Require the displayed versions and the same public-source checks as export.
      return rows.every(p => comparisonById(current, p.id) === p) && exportRows(rows) ? rows : [];
    }
    const expanded = document.querySelectorAll('.catalog-abstract [data-operation="close"]');
    if (expanded.length < 2 || expanded.length > 3) return [];
    const ids = Array.from(expanded, close =>
      close.closest('.catalog-abstract').querySelector('[data-compare-id]')?.dataset.compareId);
    return openedComparison(ids, papers());
  }
  function syncOpened() {
    const controls = document.querySelectorAll('[data-compare-opened]');
    if (!controls.length) return;
    const expanded = openedRows();
    for (const control of controls) {
      const group = control.hasAttribute('data-compare-group');
      const rows = group ? openedRows(true) : expanded;
      control.hidden = !rows.length;
      control.dataset.compareOpened = rows.map(row => row.id).join(' ');
      if (!rows.length) continue;
      control.textContent = `对读这 ${rows.length} 篇`;
      control.setAttribute('aria-label', control.textContent + (group
        ? '按编号查到的站内摘要，按输入顺序排列' : '已展开的摘要，按页面顺序排列'));
    }
  }
  function openTogether(control) {
    const group = control.hasAttribute('data-compare-group');
    const rows = openedRows(group);
    if (!control.isConnected || !rows.length || control.hidden || rows.map(row => row.id).join(' ') !== control.dataset.compareOpened) {
      syncOpened();
      return notify(group ? '分开查的结果有变化，请重新核对。' : '已展开的摘要有变化，请重新核对。');
    }
    picks = rows;
    lastToggle = group ? control : control.closest('.catalog-abstract').querySelector('[data-compare-id]');
    sync();
    show.focus({ preventScroll: true });
    openDialog();
  }
  function sync() {
    bar.hidden = !picks.length;
    document.body.classList.toggle('has-comparison', Boolean(picks.length));
    status.textContent = picks.length === 1 ? '已选 1 篇，再选 1 篇' : `已选 ${picks.length} / 3 篇`;
    show.disabled = picks.length < 2;
    for (const control of document.querySelectorAll('[data-compare-id]')) {
      const chosen = selected(control.dataset.compareId);
      control.setAttribute('aria-pressed', String(chosen));
      control.textContent = chosen ? '已选对读' : '对读';
    }
    syncOpened();
  }
  function refresh() {
    if (!picks.length) return;
    const next = refreshComparison(picks, papers());
    const changed = next.length !== picks.length;
    picks = next;
    if (changed) {
      if (dialog.open) dialog.close();
      sync();
      notify('所选记录有更新，已移除无法核对原版本的论文。');
    }
  }
  function select(control) {
    const row = comparisonById(papers(), control.dataset.compareId);
    const result = toggleComparison(picks, row);
    if (result.status === 'full') return notify('已选满 3 篇，可先移除一篇。');
    if (result.status === 'duplicate') return notify('已选同一篇文献或相关版本。');
    if (result.status === 'invalid') return notify('当前无法核对这篇论文的原文摘要。');
    lastToggle = control;
    picks = result.picks;
    sync();
  }
  async function copyLink(target) {
    refresh();
    if (!dialog.open || !target.isConnected) return;
    const message = dialog.querySelector('#compare-export-status');
    const link = comparisonLink(exportRows(picks), location.href);
    message.hidden = false;
    if (!link) {
      message.textContent = '无法核对整组公开编号，请逐篇确认。';
      return;
    }
    const count = picks.length;
    const note = '链接只含 ' + count + ' 个公开编号，打开时会重新查找。';
    message.textContent = '';
    try {
      await navigator.clipboard.writeText(link);
      if (target.isConnected && dialog.open && !message.textContent) message.textContent = '已复制。' + note;
    } catch {
      if (!target.isConnected || !dialog.open || message.textContent) return;
      message.textContent = '请手动复制。' + note + ' ';
      const field = document.createElement('input');
      field.readOnly = true;
      field.size = 12;
      field.setAttribute('aria-label', '复查链接');
      field.value = link;
      message.append(field);
      field.focus();
      field.select();
    }
  }
  async function exportGroup(target) {
    refresh();
    if (!dialog.open || !target.isConnected) return;
    const message = dialog.querySelector('#compare-export-status');
    const format = target.dataset.compareFormat;
    const group = picks;
    message.hidden = false;
    try {
      const rows = exportRows(group);
      if (!rows) {
        message.textContent = '部分题录无法核对或有出版提示，整组未导出。请逐篇核对来源。';
        return;
      }
      const { file, count, missingAuthors } = await catalogFile(rows, { format });
      refresh();
      if (!dialog.open || !target.isConnected) return;
      if (group.some((paper, i) => paper !== picks[i])) {
        message.textContent = '对读记录已变化，请重新核对后导出。';
        return;
      }
      download(file, 'BioScope-comparison-' + count + '.' + format);
      message.textContent = '已导出对读中的 ' + count + ' 篇题录' +
        (missingAuthors ? '，其中 ' + missingAuthors + ' 篇未附署名。' : '。');
    } catch {
      message.textContent = '导出未完成，请核对题录后重试。';
    }
  }
  const languageLabel = count => secondary ? '显示原文' : '看辅助译文 · ' + count + ' 篇';
  const languageButton = count => count
    ? `<button type="button" class="button small" id="compare-language" aria-pressed="${secondary}">${languageLabel(count)}</button>` : '';
  const sourceNote = translation => translation?.sourceNote
    ? `<p class="source-note">${esc(translation.sourceNote)}</p>` : '';

  // A catalog can arrive while someone is reading. Leave the open text,
  // tabs, selections and scroll positions untouched until a language switch.
  function translationsReady() {
    if (!dialog.open) return;
    refresh();
    if (!dialog.open) return;
    let count = 0;
    for (const [i, paper] of picks.entries()) {
      const { translation } = reading(paper);
      if (!translation) continue;
      const column = dialog.querySelector('#compare-item-' + i + ' .compare-text');
      if (translation.sourceNote && !column.querySelector('.source-note')) {
        column.querySelector('.compare-abstract').insertAdjacentHTML('beforebegin', sourceNote(translation));
      }
      if (!translation.abstractZh?.trim()) continue;
      count++;
      const label = column.querySelector('[data-awaiting-translation]');
      if (label) label.innerHTML = `<button type="button" class="button small" data-compare-translate="${i}">查看这篇的辅助译文</button>`;
    }
    if (!count) return;
    const toggle = dialog.querySelector('#compare-language');
    if (toggle) toggle.textContent = languageLabel(count);
    else dialog.querySelector('[data-compare-link], .compare-export').insertAdjacentHTML('beforebegin', languageButton(count));
  }
  function paint(currentPositions = [], otherPositions = []) {
    positions = currentPositions;
    alternate = otherPositions;
    beforeHints = null;
    const rows = picks.map(paper => ({
      paper, translation: reading(paper).translation, cue: secondary ? '' : populationSentence(paper.abstract)
    }));
    const hasCues = rows.some(row => row.cue);
    const translated = rows.filter(row => row.translation?.abstractZh?.trim()).length;
    const letters = ['A', 'B', 'C'];
    const shared = sharedBylines(picks.map(paper => names(paper)));
    const tabs = rows.map(({paper},i) => `<button class="button small" type="button" data-compare-tab="${i}" aria-controls="compare-item-${i}" aria-label="${letters[i]} ${esc(paper.title)}" aria-pressed="${i === active}">论文 ${letters[i]}</button>`).join('');
    const content = rows.map(({paper,translation,cue}, i) => {
      const use = secondary && translation?.abstractZh?.trim();
      const title = use ? translation.titleZh : paper.title;
      const text = use ? translation.abstractZh : paper.abstract;
      const saved = bookmark(paper).status === 'saved';
      const label = saved ? '已收藏' : '收藏';
      const info = [source(paper), paper.publishedAt, paper.isPreprint || paper.publicationType === 'preprint' ? '预印本' : '', paper.provider && paper.version ? 'v' + paper.version : ''].filter(Boolean).join(' · ');
      return `<article class="compare-column ${i === active ? 'is-active' : ''}" id="compare-item-${i}">
        <div class="compare-head"><span>${letters[i]} · ${esc(info)}</span>
          <h3>${esc(title)}</h3>${comparisonReferences(paper, esc)}
          <button type="button" data-compare-save="${i}" aria-label="${label}论文 ${letters[i]}"${saved ? ' disabled' : ''}>${label}</button>
          <button type="button" data-compare-remove="${i}" aria-label="移出对读：论文 ${letters[i]}">移出对读</button>
          <div class="help" role="status" data-save-status></div></div>
        <div class="compare-text">
          ${hasCues ? `<div class="compare-cue" id="compare-cue-${i}" hidden>${cue
            ? `<strong>人群线索 · 摘要原句</strong><blockquote lang="en">${esc(cue)}</blockquote>`
            : '未定位到人群原句，请核对摘要或原文。'}</div>` : ''}
          ${bylineNote(shared[i], letters, esc)}
          <strong${secondary && !use ? ' data-awaiting-translation' : ''}>${use ? '中文辅助译文' : secondary ? '暂无译文，显示原文' : '原文摘要'}</strong>
          ${sourceNote(translation)}
          <p class="compare-abstract">${esc(text)}</p>
          ${paper.attribution ? `<p class="help">${esc(paper.attribution)} · ${paper.rights === 'cc_by' ? 'CC BY' : 'arXiv 元数据'} · 已整理空白与字符实体</p>` : ''}
        </div></article>`;
    }).join('');
    const checked = exportRows?.(picks);
    const link = globalThis.location?.href && comparisonLink(checked, location.href);
    const together = checked && canSaveGroup?.(checked, picks);
    dialog.innerHTML = `<div class="compare-tools"><h2 id="compare-title">摘要对读</h2>
      ${hasCues ? `<button type="button" class="button small" id="compare-hints" aria-expanded="false" aria-controls="compare-cue-note ${rows.map((_, i) => 'compare-cue-' + i).join(' ')}">人群线索</button>` : ''}
      ${languageButton(translated)}
      ${link ? '<button type="button" class="button small" data-compare-link title="仅含公开编号，打开时重新查找">复制复查链接</button>' : ''}
      <div class="compare-export" role="group" aria-label="仅导出对读中的 ${picks.length} 篇题录">
        <span>导出<span class="compare-count">这 ${picks.length} 篇</span></span>
        <button type="button" class="button small" data-compare-format="ris">RIS</button>
        <button type="button" class="button small" data-compare-format="csv">CSV</button>
      </div>
      ${together ? `<button type="button" class="button small" data-compare-save-all aria-live="polite">收藏这 ${picks.length} 篇</button>` : ''}
      <button type="button" class="button small" id="compare-close" autofocus>关闭</button></div>
      <p class="compare-cue-note" id="compare-export-status" role="status" hidden></p>
      <p class="compare-cue-note" id="compare-save-status" role="status" hidden></p>
      <div class="compare-tabs" role="group" aria-label="切换论文">${tabs}</div>
      ${hasCues ? '<p class="compare-cue-note" id="compare-cue-note" hidden>自动定位英文摘要原句，可能误选或遗漏。人群是否重叠请核对原文。</p>' : ''}
      <div class="compare-columns" tabindex="0" role="region" aria-label="所选摘要" style="--papers:${picks.length}">${content}</div>`;
  }
  function openDialog() {
    refresh();
    if (picks.length < 2) return;
    active = 0; secondary = false;
    paint(); dialog.showModal();
  }
  show.addEventListener('click', openDialog);
  clear.addEventListener('click', () => {
    picks = [];
    sync();
    (lastToggle?.isConnected ? lastToggle : document.getElementById('main'))?.focus({preventScroll:true});
  });
  function markSaved(button, paper) {
    button.textContent = '已收藏';
    button.setAttribute('aria-label', '已收藏：' + paper.title);
    button.disabled = true;
  }
  dialog.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.id === 'compare-close') return dialog.close();
    if (target.hasAttribute('data-compare-translate')) {
      refresh();
      if (!secondary || !dialog.open || !target.isConnected) return;
      const i = Number(target.dataset.compareTranslate);
      const translation = picks[i] && reading(picks[i]).translation;
      const column = dialog.querySelector('#compare-item-' + i);
      if (!translation?.abstractZh?.trim() || !column?.contains(target)) return;
      column.querySelector('h3').textContent = translation.titleZh;
      column.querySelector('.compare-abstract').textContent = translation.abstractZh;
      const label = target.closest('[data-awaiting-translation]');
      label.removeAttribute('data-awaiting-translation');
      label.textContent = '中文辅助译文';
      label.tabIndex = -1;
      label.focus({ preventScroll: true });
      return;
    }
    if (target.hasAttribute('data-compare-link')) return copyLink(target);
    if (target.hasAttribute('data-compare-format')) return exportGroup(target);
    if (target.hasAttribute('data-compare-save-all')) {
      refresh();
      if (!dialog.open || !target.isConnected || target.getAttribute('aria-disabled') === 'true') return;
      const group = picks;
      const error = saveGroup(exportRows(group), group);
      if (!dialog.open || !target.isConnected) return;
      const message = dialog.querySelector('#compare-save-status');
      message.hidden = !error;
      message.textContent = error;
      if (error) return;
      target.textContent = `已收藏 ${group.length} 篇`;
      target.setAttribute('aria-disabled', 'true');
      dialog.querySelectorAll('[data-compare-save]').forEach((button, i) => markSaved(button, group[i]));
      return;
    }
    if (target.hasAttribute('data-compare-save')) {
      refresh();
      if (!dialog.open || target.disabled) return;
      const paper = picks[Number(target.dataset.compareSave)];
      if (!paper) return;
      const error = save(paper);
      target.closest('.compare-head').querySelector('[data-save-status]').textContent = error || '已存入我的收藏。';
      if (!error) {
        markSaved(target, paper);
        dialog.querySelector('[data-compare-save-all]')?.remove();
      }
    } else if (target.id === 'compare-hints') {
      const open = target.getAttribute('aria-expanded') !== 'true';
      const columns = dialog.querySelector('.compare-columns');
      if (open) {
        positions[active] = columns.scrollTop;
        beforeHints = positions;
        positions = [];
      } else {
        positions = beforeHints;
        beforeHints = null;
      }
      target.setAttribute('aria-expanded', String(open));
      target.textContent = open ? '收起线索' : '人群线索';
      for (const el of dialog.querySelectorAll('.compare-cue, #compare-cue-note')) el.hidden = !open;
      columns.scrollTop = positions[active] || 0;
    } else if (target.id === 'compare-language') {
      // The selection is unchanged. Keep any export warning with it.
      const status = dialog.querySelector('#compare-export-status');
      // Cues add height above the abstract. Only remember the unexpanded view.
      if (!beforeHints) positions[active] = dialog.querySelector('.compare-columns').scrollTop;
      secondary = !secondary;
      paint(alternate, beforeHints || positions);
      dialog.querySelector('#compare-export-status').replaceWith(status);
      dialog.querySelector('.compare-columns').scrollTop = positions[active] || 0;
      dialog.querySelector('#compare-language').focus();
    } else if (target.hasAttribute('data-compare-tab')) {
      const columns = dialog.querySelector('.compare-columns');
      positions[active] = columns.scrollTop;
      active = Number(target.dataset.compareTab);
      dialog.querySelectorAll('[data-compare-tab]').forEach((tab,i) => tab.setAttribute('aria-pressed', String(i === active)));
      dialog.querySelectorAll('.compare-column').forEach((item,i) => item.classList.toggle('is-active', i === active));
      columns.scrollTop = positions[active] || 0;
    } else if (target.hasAttribute('data-compare-remove')) {
      picks.splice(Number(target.dataset.compareRemove), 1);
      sync();
      if (picks.length < 2) { dialog.close(); clear.focus(); return; }
      active = Math.min(active, picks.length - 1);
      paint();
      dialog.querySelector('#compare-close').focus();
    }
  });
  return { button, select, refresh, translationsReady, syncOpened, openTogether };
}
