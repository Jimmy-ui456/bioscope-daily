import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFile, readdir, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { buildReader, stageReader } from '../scripts/reader-publication.mjs';
import { readerAsset, readerDataFiles, compareVersion, sha256, signatureInput, verifyRelease, verifyBundle } from '../scripts/reader-integrity.mjs';
import { publicShareBase } from '../dist/report-navigation.js';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'reader-check-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'dist'));
  await mkdir(join(dir, 'config'));
  await writeFile(join(dir, 'package.json'), JSON.stringify({ version: '1.4.10' }));
  const files = {
    'app.js': 'const x = true;\r\n',
    'core.js': "export const APP_VERSION = '1.4.10';",
    'index.html': '<script type="module" src="./app.js?v=1.4.10"></script>',
    'extra.txt': 'excluded', '.invisible.js': 'excluded',
    'feed.xml': '<rss/>', 'sample.json': '{}', 'translation-report.html': 'unrelated',
  };
  for (const name of readerDataFiles) files[name] = '{"day":1}\r\n';
  await Promise.all(Object.entries(files).map(([name, value]) => writeFile(join(dir, 'dist', name), value)));
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  await writeFile(join(dir, 'config', 'reader-public-key.pem'), publicKey.export({ type: 'spki', format: 'pem' }));
  const built = await buildReader(dir);
  const proof = { ...built.info, signature: sign(null, signatureInput(built.info), privateKey).toString('base64') };
  await writeFile(join(dir, 'config', 'reader-release.json'), JSON.stringify(proof));
  return { dir, ...built, proof, publicKey };
}

test('reader release ordering is numeric, strict and independent of dates', () => {
  assert.equal(compareVersion('0.2.100', '0.2.99'), 1);
  assert.equal(compareVersion('0.2.100', '0.3.0'), -1);
  assert.equal(compareVersion('1.0.0', '1.0.0'), 0);
  for (const bad of ['02.0.0', '0.2.1-rc', '0.1', 'x', '0.1.1/extra', null]) assert.throws(() => compareVersion('1.0.0', bad));
  for (const bad of ['../app.js', '/app.js', '.local.js', 'x.mjs', 'private.json', 'folder/file.js']) assert.equal(readerAsset(bad), false);
});

test('deployment exposes only signed reader files and fingerprints of the five public collections', async t => {
  const { dir, bytes, proof, publicKey } = await fixture(t);
  const stage = join(dir, 'stage');
  const manifest = await stageReader(dir, stage);
  assert.deepEqual(Object.keys(manifest.data), readerDataFiles);
  assert.equal(manifest.data['library.json'].sha256, sha256('{"day":1}\n'));
  assert.deepEqual(manifest.release, proof);
  const name = 'reader-code-' + proof.sha256 + '.json';
  assert.deepEqual((await readdir(stage)).sort(), [name, 'reader-update.json']);
  assert.deepEqual(await readFile(join(stage, name)), bytes);
  const bundle = verifyBundle(proof, bytes, publicKey);
  assert.deepEqual(Object.keys(bundle.files), ['app.js', 'core.js', 'index.html']);
  assert.equal(bundle.files['app.js'], 'const x = true;\n');
  await writeFile(join(dir, 'dist', 'library.json'), '{"day":2}');
  const second = await stageReader(dir, stage);
  assert.deepEqual(second.release, proof);
  assert.notEqual(second.data['library.json'].sha256, manifest.data['library.json'].sha256);
});

test('altered releases, incomplete downloads and a different publisher are not accepted', async t => {
  const { dir, bytes, proof, publicKey } = await fixture(t);
  for (const patch of [{ sha256: '0'.repeat(64) }, { bytes: proof.bytes + 1 }, { version: '2.0.0' }, { signature: 'invalid' }, { format: 2 }]) {
    assert.throws(() => verifyRelease({ ...proof, ...patch }, publicKey));
  }
  assert.throws(() => verifyRelease(proof, generateKeyPairSync('ed25519').publicKey));
  assert.throws(() => verifyBundle(proof, bytes.subarray(1), publicKey));
  await writeFile(join(dir, 'dist', 'app.js'), 'unreleased');
  const bad = await stageReader(dir, join(dir, 'changed'));
  assert.equal(bad.release, null);
  assert.equal(Object.keys(bad.data).length, 5);
  assert.deepEqual(await readdir(join(dir, 'changed')), ['reader-update.json']);
});

test('share link base is optional and only accepts a bare HTTPS site location', () => {
  const local = 'http://localhost/reader/';
  const site = 'https://example.org/daily/';
  assert.equal(publicShareBase(local, site), site);
  for (const bad of ['javascript:void(0)', 'https://secret@example.org', 'https://example.org/?key=x', 'bad']) {
    assert.equal(publicShareBase(local, bad), local);
  }
});
