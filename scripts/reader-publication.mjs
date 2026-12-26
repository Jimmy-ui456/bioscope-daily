import { generateKeyPairSync, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, readdir, mkdir, lstat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readerAsset, readerDataFiles, signatureInput, sha256, verifyBundle, maxDataBytes } from './reader-integrity.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const canonical = async file => (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
const publicKeyFile = 'reader-public-key.pem';
const releaseFile = 'reader-release.json';

export async function buildReader(root = project) {
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const dist = join(root, 'dist');
  const names = (await readdir(dist, { withFileTypes: true }))
    .filter(entry => entry.isFile() && readerAsset(entry.name)).map(entry => entry.name).sort();
  const files = Object.fromEntries(await Promise.all(names.map(async name => [name, await canonical(join(dist, name))])));
  if (!files['core.js']?.includes("export const APP_VERSION = '" + version + "'")
      || !files['index.html']?.includes('./app.js?v=' + version + '"')) throw new Error('请先同步静态资源版本。');
  const bytes = Buffer.from(JSON.stringify({ version, files }));
  const info = { format: 1, version, sha256: sha256(bytes), bytes: bytes.length };
  return { names, bytes, info };
}

async function initialize(key, config) {
  const pub = join(config, publicKeyFile);
  if (await lstat(pub).then(() => true, error => error.code !== 'ENOENT')) throw new Error('已有发布公钥，不会覆盖。');
  await mkdir(dirname(key), { recursive: true });
  const pair = generateKeyPairSync('ed25519');
  await writeFile(key, pair.privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
  await writeFile(pub, pair.publicKey.export({ type: 'spki', format: 'pem' }), { flag: 'wx' });
}

export async function authorizeReader(root, key) {
  const { names, info, bytes } = await buildReader(root);
  // The signed code bundle only contains top-level reader assets. Listing
  // every nested data shard can exceed the child process output buffer.
  const tracked = new Set(execFileSync('git', ['ls-files', '-z', '--', ':(glob)dist/*'], { cwd: root, encoding: 'utf8' }).split('\0'));
  if (names.some(name => !tracked.has('dist/' + name))) throw new Error('有未纳入版本管理的页面资源，请先核对。');
  const config = join(root, 'config');
  const proof = { ...info, signature: sign(null, signatureInput(info), await readFile(key)).toString('base64') };
  verifyBundle(proof, bytes, await readFile(join(config, publicKeyFile)));
  await writeFile(join(config, releaseFile), JSON.stringify(proof, null, 2) + '\n');
  return info;
}

// Only deployment output goes in destination. Keep daily data independent of feature releases.
export async function stageReader(root, destination) {
  const data = {};
  for (const name of readerDataFiles) {
    const bytes = Buffer.from(await canonical(join(root, 'dist', name)));
    if (!bytes.length || bytes.length > maxDataBytes) throw new Error('文献文件大小异常。');
    JSON.parse(bytes.toString());
    data[name] = { sha256: sha256(bytes), bytes: bytes.length };
  }
  await mkdir(destination, { recursive: true });
  let release = null;
  try {
    const { bytes } = await buildReader(root);
    const info = JSON.parse(await readFile(join(root, 'config', releaseFile), 'utf8'));
    verifyBundle(info, bytes, await readFile(join(root, 'config', publicKeyFile)));
    await writeFile(join(destination, 'reader-code-' + info.sha256 + '.json'), bytes);
    release = info;
  } catch {
    console.warn('未发布功能升级包。请核对版本、文件和签名。文献同步仍可用。');
  }
  const manifest = { format: 1, release, data };
  await writeFile(join(destination, 'reader-update.json'), JSON.stringify(manifest) + '\n');
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === '--stage') {
    const result = await stageReader(project, join(project, 'dist'));
    console.log('已生成同步清单，功能版本', result.release?.version || '暂无');
  } else if (['--init', '--sign'].includes(command)) {
    const key = resolve(process.argv[3] || join(project, '.data', 'reader-release-key.pem'));
    if (command === '--init') await initialize(key, join(project, 'config'));
    const { version } = await authorizeReader(project, key);
    console.log('功能版本已签名并通过公钥校验', version);
  } else throw new Error('请选择 --stage、--sign 或首次初始化 --init。');
}
