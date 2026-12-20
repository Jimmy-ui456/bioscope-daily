import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWebVersion, isPublishedReader, readerTarget, trialReady, tryWebUpgrade, versionAtLeast } from '../dist/web-updates.js';

const site = 'https://jimmy-ui456.github.io/bioscope-daily/';
const previous = '2026-12-19T23:01:00.000Z';
const data = { bioscopeLibrary: '2026-12-20T00:01:00.000Z', bioscopeReady: '1.10.0' };
function documentFor(dataset, css = true) {
  return { documentElement: { dataset }, readyState: 'complete',
    querySelector: selector => selector === '#main' || selector === '#app',
    querySelectorAll: () => [{ sheet: { cssRules: css ? [{}] : [] } }],
  };
}

test('only the official site accepts web update checks and preserves only the section', () => {
  assert.ok(isPublishedReader(site + 'index.html?private=foo#online'));
  assert.ok(isPublishedReader(site + '?v=1.2.0#bookmarks'));
  for (const other of ['http://localhost:4173/', site + 'guide.html', site + 'u/', site.replace('https:', 'http:'),
    site.replace('https://', 'https://user@'), site.replace('.io/', '.io.example.org/')]) {
    assert.equal(isPublishedReader(other), false);
  }
  assert.equal(readerTarget('1.10.0', 'topics'), site + '?v=1.10.0#topics');
  assert.equal(readerTarget('1.10.0', 'topics?q=private'), site + '?v=1.10.0');
  assert.throws(() => readerTarget('https://example.org/', 'topics'));
});

test('rejects malformed versions, compares numeric parts and allows a release overtaking a pending update', () => {
  assert.ok(versionAtLeast('1.10.0', '1.9.99'));
  assert.ok(versionAtLeast('1.10.0', '1.10.0'));
  assert.equal(versionAtLeast('1.9.10', '1.10.0'), false);
  for (const value of ['1.00.0', 'v1.2.3', '1.2.3-rc', '1.2.3\n', '0.2.', '1.1.123456789', [], 1, null]) {
    assert.equal(versionAtLeast(value, '0.0.1'), false);
  }
});

test('checks one fixed public metadata file without credentials or referral URL, ignores unrecognized data', async () => {
  const release = { format: 1, version: '1.10.0', signature: 'A'.repeat(86) + '==', url: 'https://example.org/' };
  const manifest = { format: 1, release };
  const read = (body, status = 200) => checkWebVersion(async (input, options) => {
    assert.equal(input, site + 'reader-update.json');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.referrerPolicy, 'no-referrer');
    return { status, json: async () => body };
  });
  assert.equal(await read(manifest), '1.10.0');
  for (const body of [null, { format: 1, release: null }, { format: 2, release }, { format: 1, release: { ...release, signature: '' } },
    { format: 1, release: { ...release, version: '1.1.7#private' } }]) assert.equal(await read(body), null);
  assert.equal(await read(manifest, 403), null);
  assert.equal(await checkWebVersion(async () => { throw new Error('offline'); }), null);
});

test('a half-deployed page, older library, unstyled document or sample screen never passes startup', () => {
  assert.ok(trialReady(documentFor(data), '1.9.9', previous));
  assert.equal(trialReady(documentFor(data), '1.11.0', previous), false);
  assert.equal(trialReady(documentFor(data), '1.10.0', '2026-12-25'), false);
  assert.equal(trialReady(documentFor(data, false), '1.10.0', previous), false);
  assert.equal(trialReady({ ...documentFor(data), querySelectorAll: () => [] }, '1.10.0', previous), false);
  assert.equal(trialReady(documentFor({ ...data, bioscopeLibrary: '' }), '1.10.0'), false);
  assert.equal(trialReady({ ...documentFor(data), querySelector: () => null }, '1.9.9', previous), false);
});

test('only closes a failed candidate, leaving the current tab open in all cases', async () => {
  for (const [doc, expected] of [[documentFor(data), 'opened'], [documentFor({ ...data, bioscopeReady: '1.1.0' }), 'failed'],
    [documentFor(data, false), 'failed']]) {
    const tab = { document: doc, location: { replace(url) { this.href = url; } }, close() { this.closed = true; } };
    const browser = { open: () => tab, setTimeout: fn => fn() };
    assert.equal(await tryWebUpgrade('1.10.0', 'bookmarks', previous, browser), expected);
    assert.equal(tab.opener, null);
    assert.equal(tab.location.href, site + '?v=1.10.0#bookmarks');
    assert.equal(Boolean(tab.closed), expected === 'failed');
  }
  for (const open of [() => null, () => { throw Error('blocked'); }]) {
    assert.equal(await tryWebUpgrade('1.10.0', 'topics', previous, { open }), 'blocked');
  }
});
