import { limit, requestFor } from './context.mjs';

const $ = id => document.getElementById(id);
const host = window.frameElement;
const txt = (root, selector) => root.querySelector(selector)?.textContent?.trim() || '';
const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.textContent = text;
  return el;
};
let context, original, previous, task, provider = {}, sourceDoc, detach, currentBlock;
const note = message => { $('feedback').textContent = message; };

function expand(open) {
  host.toggleAttribute('data-closed', !open);
  $('expand').hidden = open;
  document.querySelector('aside').hidden = !open;
}
$('collapse').onclick = () => { if (previous) back(); expand(false); };
$('expand').onclick = () => expand(true);
const identity = data => JSON.stringify([data.title, data.reference, data.scope, data.text]);
function stop() {
  if (task) {
    task.abort();
    task = null;
    note('已停止等待，已发送的内容无法撤回。');
    render();
  }
}
function render() {
  const tooLong = context?.text.length > limit;
  const unavailable = !context || tooLong || !!task;
  $('translate').disabled = $('ask').disabled = unavailable || !provider.ready;
  $('copy').disabled = unavailable;
  $('stop').hidden = !task;
  $('refresh').disabled = !!task;
  $('full').hidden = !context?.pmc || !!previous;
  $('full').disabled = !!task;
  $('reset').hidden = !original;
  $('reset').textContent = original?.scope === '原文摘要' ? '返回摘要' : '返回整段';
  $('preview').hidden = !context;
  $('empty').hidden = !!context;
  if (!context) return;
  $('title').textContent = context.title || '当前选段';
  $('scope').textContent = context.scope;
  $('count').textContent = context.text.length.toLocaleString('zh-CN') + ' 字符';
  $('ref').textContent = context.reference;
  $('source').textContent = context.text;
  if (tooLong) note('原文超过 10,000 字符，请选取其中一段。不会截断后发送。');
}
function choose(next, resetTo = null, reveal = false) {
  if (!next.text) return;
  if (identity(next) !== (context && identity(context))) {
    stop();
    context = next;
    original = resetTo;
    $('history').replaceChildren();
    $('question').value = '';
    $('preview').open = ['所选文字', '粘贴原文'].includes(next.scope);
    note('');
    render();
    document.querySelector('.scroll').scrollTop = 0;
  }
  if (reveal) expand(true);
}
$('reset').onclick = () => { if (original) choose(original); };
$('paste').onclick = () => { $('manual').hidden = !$('manual').hidden; if (!$('manual').hidden) $('excerpt').focus(); };
$('use').onclick = () => {
  const field = $('excerpt');
  const text = (field.value.slice(field.selectionStart, field.selectionEnd) || field.value).trim();
  if (!text) return note('请先粘贴一段原文。');
  choose({ title: '', reference: '', text, scope: '粘贴原文' });
  $('manual').hidden = true;
  field.value = '';
};
async function call(action, input, signal) {
  const response = await fetch('./' + action, { cache: 'no-store', signal, ...(input && {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BioScope-Reader': '1' },
    body: JSON.stringify(input),
  }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '请刷新后重试。');
  return result;
}
async function refresh() {
  try { provider = await call('status'); }
  catch { provider = { label: '连接未就绪', hint: '请刷新模型，或复制任务。' }; }
  $('model').textContent = provider.label;
  $('hint').textContent = provider.hint;
  if (!provider.ready) $('notice').textContent = '复制任务会带入所示题名、标识与原文。有问题时复制提问，留空则复制翻译任务。';
  else $('notice').textContent = '只提交所示题名、标识、原文和本次问题。模型使用可能计费，请核对原文。';
  render();
}
$('refresh').onclick = refresh;
$('stop').onclick = stop;
$('evidence').onclick = () => { $('question').value = '作者的主要发现是什么？请引用支持结论的原句。'; $('question').focus(); };
$('limitations').onclick = () => { $('question').value = '这段材料能支持哪些结论？有哪些研究局限或证据缺口？'; $('question').focus(); };
function input(action) {
  const { title, reference, scope, text } = context;
  return { action, title, reference, scope, text, question: $('question').value.trim(), model: provider.label };
}
$('copy').onclick = async () => {
  try {
    const data = requestFor(input($('question').value.trim() ? 'ask' : 'translate'));
    await navigator.clipboard.writeText(data.system + '\n\n' + data.prompt);
    note('已复制任务和原文，可粘贴到编程助手。');
  } catch { note('未能复制，请展开原文手动选择。'); }
};
async function perform(label, work) {
  if (task) return;
  const ticket = task = new AbortController();
  note(label);
  render();
  try { await work(ticket.signal); }
  catch (error) { if (task === ticket) note(error.message || '暂时无法完成。'); }
  finally { if (task === ticket) { task = null; render(); } }
}
function submit(action) {
  if (!context || !provider.ready) return;
  const payload = input(action);
  if (action === 'ask' && !payload.question) { $('question').focus(); return note('请输入你的问题。'); }
  void perform(action === 'ask' ? '正在等待回答…' : '正在翻译所示原文…', async signal => {
    const { answer } = await call('ask', payload, signal);
    if (signal.aborted) return;
    const card = node('div', '', 'answer');
    card.append(node('b', action === 'translate' ? '对照译文' : payload.question), node('div', answer),
      node('small', payload.scope + ' · ' + payload.model));
    if (action === 'translate') $('preview').open = true;
    $('history').append(card);
    if (action === 'ask' && $('question').value.trim() === payload.question) $('question').value = '';
    note('');
    card.scrollIntoView({ block: 'nearest' });
  });
}
$('ask').onclick = () => submit('ask');
$('translate').onclick = () => submit('translate');
$('question').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !$('ask').disabled) submit('ask'); };

function translated(root) {
  return root.matches('.compare-column') && [...root.querySelectorAll('.compare-text > strong')]
    .some(el => el.textContent.trim() === '中文辅助译文');
}
function paper(root) {
  if (root.matches('.pmc-companion')) {
    const citation = root.querySelector('.pmc-citation');
    const title = citation?.querySelector('br')?.nextSibling?.textContent?.trim() || '';
    const reference = citation?.firstChild?.textContent?.replace(/^Europe PMC · /, '').trim() || '';
    const text = txt(root, '.pmc-abstract');
    return { title, reference, text: text || title, scope: text ? '原文摘要' : '题名' };
  }
  const title = txt(root, '#dialog-title [lang=en],.paper-title [lang=en],.compare-head h3') ||
    txt(root, '#dialog-title,.paper-title,h3 a,h3');
  const compare = root.matches('.compare-column');
  const abstract = txt(root, compare ? '.compare-abstract' :
    '.original-abstract,.bilingual-abstract p[lang=en],.paper-abstract[lang=en],.discovery-full');
  const links = [...root.querySelectorAll('a[href]')].map(a => a.href).join(' ');
  const ids = txt(root, '.detail-meta') + ' ' + links;
  const pmc = ids.match(/\bPMC[1-9]\d{0,11}\b/i)?.[0]?.toUpperCase();
  const pmid = ids.match(/(?:PMID\s+|pubmed\.ncbi\.nlm\.nih\.gov\/|article\/MED\/)([1-9]\d{0,9})\b/i)?.[1];
  const value = [...root.querySelectorAll('dt')].find(el => el.textContent.includes('DOI'))?.nextElementSibling?.firstChild?.textContent || '';
  const doi = value.match(/^10\.\d{4,9}\/\S+/)?.[0] || links.match(/doi\.org\/(10\.\d{4,9}\/\S+)/i)?.[1];
  const reference = [doi && 'DOI ' + doi, pmid && 'PMID ' + pmid, pmc].filter(Boolean).join(' · ');
  return { title, text: abstract || title, pmc, doi, pmid, reference,
    scope: !abstract ? '题名' : compare ? '对读段落' : '原文摘要' };
}

function quote(doc, base, text) {
  const selected = doc.getSelection();
  if (!selected?.rangeCount || selected.isCollapsed) return;
  const words = (text || selected.toString()).trim();
  if (!words) return;
  choose({ ...base, text: words, scope: '所选文字' }, base.text ? base : null, true);
}
function connect(doc) {
  const dialog = doc.querySelector('#paper-dialog');
  if (!dialog || sourceDoc === doc) return;
  detach?.();
  sourceDoc = doc;
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const mark = (root, target, label) => {
    if (!target) return;
    const caption = translated(root) ? '切到原文伴读' : label;
    const existing = target.querySelector('[data-companion]');
    if (existing) {
      if (existing.textContent !== caption) existing.textContent = caption;
      return;
    }
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'button small';
    button.dataset.companion = '';
    button.textContent = caption;
    button.addEventListener('click', e => {
      e.stopPropagation();
      if (translated(root)) {
        const id = root.id;
        doc.getElementById('compare-language')?.click();
        const column = doc.getElementById(id);
        if (!column || translated(column)) { expand(true); note('请切换到英文原文后再选择伴读。'); return; }
        choose(paper(column), null, true);
      } else choose(paper(root), null, true);
    });
    target.append(button);
  };
  let last;
  const scan = () => {
    if (previous) return;
    if (dialog.open) {
      const next = paper(dialog);
      if (last !== identity(next)) { last = identity(next); choose(next); }
      mark(dialog, dialog.querySelector('.dialog-header .tags'), 'AI 伴读');
    } else last = null;
    for (const col of doc.querySelectorAll('#compare-dialog[open] .compare-column'))
      mark(col, col.querySelector('.compare-head'), 'AI 伴读');
    for (const card of doc.querySelectorAll('.citation-row'))
      mark(card, card.querySelector('.citation-actions'), 'AI 伴读');
  };
  const observer = new MutationObserver(scan);
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  scan();
  function selected() {
    if (previous) return;
    const sel = doc.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return;
    const at = sel.getRangeAt(0).commonAncestorContainer;
    const el = at.nodeType === 1 ? at : at.parentElement;
    if (!el?.closest('#main,#compare-dialog,#paper-dialog') || el.closest('input,textarea,[contenteditable]')) return;
    const current = el.closest('.pmc-companion,#paper-dialog,.compare-column,.paper-card');
    if (current && (translated(current) || el.closest('.bilingual-abstract [lang="zh-CN"],.zh-title'))) {
      expand(true);
      note('这是辅助译文，请选取英文原文。当前发送内容未更改。');
      return;
    }
    if (current === dialog && [...dialog.querySelectorAll('.pmc-companion')].some(other => sel.getRangeAt(0).intersectsNode(other))) {
      note('请选择同一条记录内的文字。');
      return;
    }
    const base = current ? paper(current) : { title: '', reference: '', text: '' };
    quote(doc, base);
  }
  doc.addEventListener('mouseup', selected, opts);
  doc.addEventListener('keyup', selected, opts);
  doc.addEventListener('touchend', selected, opts);
  detach = () => { abort.abort(); observer.disconnect(); };
}

function paragraph(item) {
  currentBlock?.classList.remove('current');
  item.classList.add('current');
  currentBlock = item;
  const text = item.querySelector('p').textContent;
  return { ...previous, text, scope: '开放正文段落' };
}
function displayArticle(article, source) {
  if (article.id !== source.pmc || (source.pmid && article.pmid && String(article.pmid) !== source.pmid) ||
      (source.doi && article.doi && article.doi.toLowerCase() !== source.doi.toLowerCase()))
    throw new Error('正文标识与题录不符，已停止载入。');
  const parts = document.createDocumentFragment();
  const link = node('a', source.pmc + ' · NCBI PMC 原文 ↗');
  link.href = 'https://pmc.ncbi.nlm.nih.gov/articles/' + source.pmc;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  parts.append(link, node('h1', article.title || source.title), node('div', article.authors || ''),
    node('small', '仅显示可提取的正文段落。图表、公式和补充材料请核对原文。' + (article.license || '')));
  let i = 0;
  for (const { heading, text: value } of article.blocks) {
    if (heading) { parts.append(node('h2', value)); continue; }
    const block = node('div', '', 'block');
    const pick = node('button', '第 ' + (++i) + ' 段 · 用于伴读', 'para');
    pick.onclick = () => choose(paragraph(block));
    block.append(pick, node('p', value));
    parts.append(block);
  }
  if (!i) throw new Error('未找到可阅读的正文段落。');
  previous = source;
  $('paper').replaceChildren(parts);
  $('article').hidden = false;
  $('article').scrollTop = 0;
  host.setAttribute('data-reading', '');
  choose(paragraph($('paper').querySelector('.block')));
}
$('paper').onmouseup = $('paper').onkeyup = () => {
  const sel = document.getSelection();
  if (!sel?.rangeCount || sel.isCollapsed) return;
  const element = sel.anchorNode.parentElement.closest('.block');
  if (!element || !element.contains(sel.focusNode)) return note('请在同一正文段落内选取文字。');
  quote(document, paragraph(element));
};
function back() {
  const was = previous;
  previous = null;
  currentBlock = null;
  host.removeAttribute('data-reading');
  $('article').hidden = true;
  $('paper').replaceChildren();
  choose(was);
}
$('back').onclick = back;
$('full').onclick = () => {
  const source = original || context;
  void perform('正在向 NCBI PMC 请求 ' + source.pmc + ' 开放正文…', async signal => {
    const result = await call('fulltext', { id: source.pmc }, signal);
    if (!signal.aborted) displayArticle(result, source);
  });
};
function attach() {
  try {
    const doc = host.parentElement.querySelector('iframe[data-bs-library]')?.contentDocument;
    if (doc && doc !== sourceDoc) connect(doc);
  } catch { note('阅读器暂未就绪，请稍后重试。'); }
}
if (host) {
  expand(!host.hasAttribute('data-closed'));
  const timer = setInterval(attach, 750);
  window.addEventListener('pagehide', () => { clearInterval(timer); detach?.(); stop(); }, { once: true });
  attach();
  if (host.clientWidth && host.parentElement.clientWidth < 740 && !previous) expand(false);
}
render();
void refresh();
