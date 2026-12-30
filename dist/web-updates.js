// The web reader opens only its own canonical page. A manifest can announce
// a stable version but can never choose a URL or supply executable code.
const site = 'https://jimmy-ui456.github.io/bioscope-daily/';
const stable = value => typeof value === 'string' &&
  /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/.test(value);
const pollMs = 30 * 60 * 1000;

export function isPublishedReader(href) {
  const url = new URL(href);
  return !url.username && !url.password && [site, site + 'index.html'].includes(url.origin + url.pathname);
}

// Revalidate only these fixed shared files. Status, private imports and any
// unrecognized URL must never opt in by having a .json suffix alone.
const publicFiles = new Set(['./library.json', './sample.json', './translations.json', './public-reports.json', './earlier-papers.json', './discovery.json']);
export function sharedCacheMode(url) {
  return publicFiles.has(url) ? 'no-cache' : 'no-store';
}

// Only the first public navigation can claim an early response. All later
// reads use their normal revalidation or explicit refresh policy.
const opening = new Map();

export async function fetchReaderJson(url, { refresh = false, headers, request = fetch } = {}) {
  const early = !refresh && !headers && request === fetch && opening.get(url);
  if (early) opening.delete(url);
  const controller = early ? early.controller : new AbortController();
  // Give the application its original 15 seconds from the time it needs
  // the file. A slow script graph must not use up the network deadline.
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await (early ? early.result : requestJson(url, controller.signal, refresh, headers, request));
  } finally { clearTimeout(timer); }
}

async function requestJson(url, signal, refresh = false, headers, request = fetch) {
  try {
    const cache = refresh ? 'no-store' : sharedCacheMode(url);
    const response = await request(url, { cache, signal, headers });
    return { response, data: response.ok ? await response.json() : null };
  } catch { return null; }
}

export function onPublishedSite(view) {
  return view.top === view && !view.document.querySelector('meta[name="bioscope-share-base"]') &&
    isPublishedReader(view.location.href);
}

// Text searches and comparison links have their own startup work. Empty
// search and single IDs need the same public files as the landing page.
export function startsWithLibrary(view) {
  if (!onPublishedSite(view) || view.location.search || view.navigator?.connection?.saveData) return false;
  const { hash } = view.location;
  return ['', '#overview', '#recommendations', '#library'].includes(hash) ||
    /^#library\/quick\?q=(?:[1-9]\d{4,11}|PMC[1-9]\d{0,11})$/.test(hash);
}

if (typeof document !== 'undefined' && document.getElementById('start-public-reader') && startsWithLibrary(window)) {
  for (const url of ['./library.json', './public-reports.json', './sample.json']) {
    const controller = new AbortController();
    // Discard an abandoned request so a late start still gets its normal read.
    const guard = setTimeout(() => { if (opening.delete(url)) controller.abort(); }, 30000);
    const result = requestJson(url, controller.signal).finally(() => clearTimeout(guard));
    opening.set(url, { controller, result });
  }
}

export function versionAtLeast(actual, minimum) {
  if (!stable(actual) || !stable(minimum)) return false;
  const a = actual.split('.').map(Number), b = minimum.split('.').map(Number);
  return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0;
}

export async function checkWebVersion(fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetchImpl(site + 'reader-update.json', {
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
    });
    if (response.status !== 200) return null;
    const manifest = await response.json();
    const release = manifest?.release;
    return manifest?.format === 1 && release?.format === 1 && stable(release.version)
      && typeof release.signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(release.signature)
      ? release.version : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export function readerTarget(version, view) {
  if (!stable(version)) throw new Error('无法识别版本号。');
  const url = new URL(site);
  url.searchParams.set('v', version);
  if (/^[a-z]{1,24}$/.test(view)) url.hash = view;
  return url.href;
}

export function trialReady(doc, version, previousAt) {
  const marker = doc?.documentElement?.dataset;
  const at = Date.parse(marker?.bioscopeLibrary);
  const styles = doc?.querySelectorAll?.('link[rel="stylesheet"]');
  return versionAtLeast(marker?.bioscopeReady, version) && Number.isFinite(at)
    && (!previousAt || at >= Date.parse(previousAt)) && Boolean(doc.querySelector('#main'))
    && styles?.length > 0 && [...styles].every(link => link.sheet?.cssRules?.length > 0);
}

// A separate, script-opened tab keeps the old document, unsaved input and
// reading position alive even if the new deployment cannot start.
export async function tryWebUpgrade(version, view, previousAt, browser = window) {
  const target = readerTarget(version, view);
  let tab;
  try { tab = browser.open('about:blank', '_blank'); } catch { return 'blocked'; }
  if (!tab) return 'blocked';
  return new Promise(resolve => {
    const until = Date.now() + 25000;
    const fail = () => {
      try { tab.close(); } catch {}
      resolve('failed');
    };
    try {
      tab.opener = null;
      tab.location.replace(target);
    } catch { return fail(); }
    function inspect() {
      try {
        if (tab.closed) return resolve('failed');
        const href = tab.location.href;
        if (href !== 'about:blank') {
          if (!isPublishedReader(href)) return resolve('failed');
          const doc = tab.document;
          if (trialReady(doc, version, previousAt)) return resolve('opened');
          if (doc?.readyState === 'complete' && (doc.documentElement.dataset.bioscopeReady || doc.documentElement.dataset.bioscopeFallback ||
              doc.querySelector('#boot-help:not([hidden])') || !doc.querySelector('#app'))) return fail();
        }
      } catch { return fail(); }
      if (Date.now() >= until) return fail();
      browser.setTimeout(inspect, 400);
    }
    browser.setTimeout(inspect, 400);
  });
}

export function startWebUpdates(current, getView, getLibraryTime) {
  if (window.top !== window || document.querySelector('meta[name="bioscope-share-base"]') ||
      !isPublishedReader(location.href)) return () => {};
  let latest, dismissed, message = '', checking = false, trying = false, last = 0;
  function paint() {
    const panel = document.getElementById('web-release');
    if (!panel) return;
    const settings = getView() === 'settings';
    panel.hidden = !(settings || (latest && latest !== dismissed));
    if (panel.hidden) return;
    const status = panel.querySelector('span'), action = panel.querySelector('button'), later = panel.lastElementChild;
    status.textContent = message || (latest ? `发现新版 ${latest}。在新标签页打开，保留当前阅读位置。` :
      `当前版本 ${current}。打开时自动同步文献，并检查 GitHub 上发布的版本。`);
    action.textContent = trying ? '正在验证…' : latest ? `升级至 ${latest} ↗` : checking ? '正在检查…' : '检查更新';
    action.disabled = trying || (checking && !latest);
    action.onclick = latest ? upgrade : () => check(true);
    later.hidden = settings || trying;
    later.onclick = () => { dismissed = latest; paint(); };
  }
  async function check(manual = false) {
    if (checking || trying || (!manual && (document.hidden || Date.now() - last < 300000))) return;
    last = Date.now();
    checking = true;
    if (manual) message = '';
    paint();
    const version = await checkWebVersion();
    checking = false;
    if (trying) return;
    if (version && version !== latest) {
      latest = versionAtLeast(current, version) ? null : version;
      message = !latest && manual ? `当前已是最新版本 ${current}。` : '';
    } else if (!version && manual) message = '暂时无法检查版本，当前页面仍可使用。';
    paint();
  }
  async function upgrade() {
    if (trying || !latest) return;
    trying = true;
    message = '正在检查新版页面和文献库。';
    paint();
    const result = await tryWebUpgrade(latest, getView(), getLibraryTime()).catch(() => 'failed');
    trying = false;
    message = result === 'opened' ? '新版已在新标签页打开。可以关闭本页。' :
      result === 'blocked' ? '新标签页被拦截。允许此网站打开新标签后重试。' : '新版未能载入，已保留当前页面和收藏。可稍后重试。';
    paint();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
  window.addEventListener('online', () => { last = 0; void check(); });
  setInterval(() => check(), pollMs);
  void check();
  return paint;
}
