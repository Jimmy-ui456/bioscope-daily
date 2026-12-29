const focusableSelector = 'a[href],button,input,select,textarea,summary,[tabindex]';

function canFocus(element) {
  return !!element && !element.disabled && !element.closest('[inert],[hidden]');
}

// Store logical identities rather than DOM references, which do not survive a render.
export function focusSnapshot(root, active = root?.ownerDocument?.activeElement) {
  if (!active || !root?.contains(active)) return null;
  const data = { ...active.dataset };
  if (!active.id && !Object.keys(data).length && !active.getAttribute('href')) return null;
  return {
    id: active.id || null, tagName: active.tagName, data,
    href: active.getAttribute('href'), paperTitle: active.classList.contains('paper-title'),
    selection: typeof active.selectionStart === 'number'
      ? { start: active.selectionStart, end: active.selectionEnd, direction: active.selectionDirection } : null,
  };
}

export function restoreFocus(root, snapshot, { preventScroll = true } = {}) {
  if (!root || !snapshot) return false;
  const target = [...root.querySelectorAll(focusableSelector)].find(element => {
    if (snapshot.id) return element.id === snapshot.id;
    return element.tagName === snapshot.tagName
      && element.getAttribute('href') === snapshot.href
      && element.classList.contains('paper-title') === snapshot.paperTitle
      && Object.entries(snapshot.data).every(([key, value]) => element.dataset[key] === value);
  });
  if (!canFocus(target)) return false;
  target.focus({ preventScroll });
  if (snapshot.selection && typeof target.setSelectionRange === 'function') {
    target.setSelectionRange(snapshot.selection.start, snapshot.selection.end, snapshot.selection.direction);
  }
  return true;
}

export function applyNavigationState({ narrow, open, sidebar, shade, workspace, trigger, body, skipLink }) {
  const expanded = narrow && open;
  if (sidebar) {
    sidebar.inert = narrow && !expanded;
    sidebar.setAttribute('aria-hidden', String(sidebar.inert));
    sidebar.classList.toggle('open', expanded);
  }
  if (workspace) workspace.inert = expanded;
  if (skipLink) skipLink.inert = expanded;
  shade?.classList.toggle('open', expanded);
  trigger?.setAttribute('aria-expanded', String(expanded));
  body?.classList.toggle('menu-open', expanded);
}

export function trapFocus(event, container) {
  if (event.key !== 'Tab' || !container) return false;
  const elements = [...container.querySelectorAll(focusableSelector)]
    .filter(element => canFocus(element) && element.tabIndex >= 0 && element.getClientRects().length);
  if (!elements.length) { event.preventDefault(); return true; }
  const active = container.ownerDocument.activeElement;
  const first = elements[0], last = elements.at(-1);
  if (!container.contains(active) || (event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
    return true;
  }
  return false;
}

export function focusNewResults(container, previousCount) {
  if (!container) return false;
  const titles = container.querySelectorAll('.paper-card .paper-title');
  const target = titles[previousCount] || container.querySelector('[data-action="more"]') || titles[titles.length - 1];
  if (!canFocus(target)) return false;
  target.focus();
  return true;
}

// Replacing a control between pointerdown and click (or Space and keyup)
// can silently discard the activation. Only optional updates wait here.
export function waitForControlRelease(root) {
  const view = root.ownerDocument.defaultView;
  const down = new Set(), waiting = new Set();
  let tapTimer;
  function end(key) {
    if (!down.delete(key)) return;
    if (key === 'tap') view.clearTimeout(tapTimer);
    if (down.size || !waiting.size) return;
    // Give the browser its native click first. A cancelled press never clicks.
    view.setTimeout(() => {
      if (down.size) return;
      for (const resume of waiting) resume();
      waiting.clear();
    }, 0);
  }
  root.addEventListener('pointerdown', event => {
    if (event.button === 0 && event.target.closest?.(focusableSelector)) down.add(event.pointerId);
  }, true);
  root.addEventListener('keydown', event => {
    if (event.key === ' ' && !event.repeat && event.target.closest?.('button,summary,input')) down.add('space');
  }, true);
  view.addEventListener('pointerup', event => {
    // Touch clicks can arrive a task later. A scroll or long press may send none.
    if (event.pointerType === 'touch' && down.has(event.pointerId)) {
      down.add('tap');
      view.clearTimeout(tapTimer);
      tapTimer = view.setTimeout(() => end('tap'), 400);
    }
    end(event.pointerId);
  }, true);
  view.addEventListener('click', () => end('tap'), true);
  view.addEventListener('pointercancel', event => end(event.pointerId), true);
  view.addEventListener('pointerover', event => { if (!event.buttons) end(event.pointerId); }, true);
  view.addEventListener('keyup', event => { if (event.key === ' ') end('space'); }, true);
  view.addEventListener('blur', () => { for (const key of down) end(key); });
  return () => down.size ? new Promise(resolve => waiting.add(resolve)) : undefined;
}

export function shouldFocusSearchShortcut(event, activeElement) {
  return event?.key === '/'
    && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
    && !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement?.tagName)
    && !activeElement?.isContentEditable;
}
