import { createHash, verify } from 'node:crypto';

export const readerDataFiles = Object.freeze([
  'library.json', 'public-reports.json', 'translations.json', 'earlier-papers.json', 'discovery.json',
]);
export const maxBundleBytes = 8 * 1024 * 1024;
export const maxDataBytes = 16 * 1024 * 1024;
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const readerAsset = name => /^(?:[a-z0-9][a-z0-9_-]*\.(?:js|css|svg)|(?:index|guide|setup)\.html)$/.test(name);
export const stableVersion = value => typeof value === 'string' &&
  /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/.test(value);

export function compareVersion(left, right) {
  if (!stableVersion(left) || !stableVersion(right)) throw new Error('版本号无效。');
  const a = left.split('.').map(Number), b = right.split('.').map(Number);
  return Math.sign(a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

export function validDigest(row, limit) {
  return Boolean(row && typeof row.sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.sha256)
    && Number.isSafeInteger(row.bytes) && row.bytes > 0 && row.bytes <= limit);
}

// Sign a domain-separated envelope. Never accept a publisher key or a URL from the download.
export function signatureInput(info) {
  if (info?.format !== 1 || !stableVersion(info.version) || !validDigest(info, maxBundleBytes)) {
    throw new Error('版本信息格式不正确。');
  }
  return Buffer.from(['bioscope-reader', '1', info.version, info.sha256, String(info.bytes)].join('\n'));
}

export function verifyRelease(info, publicKey) {
  const payload = signatureInput(info);
  if (typeof info.signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(info.signature)
    || !verify(null, payload, publicKey, Buffer.from(info.signature, 'base64'))) {
    throw new Error('功能版本签名不匹配。');
  }
  const { format, version, sha256, bytes, signature } = info;
  return { format, version, sha256, bytes, signature };
}

export function verifyBundle(info, bytes, publicKey) {
  const proof = verifyRelease(info, publicKey);
  if (!Buffer.isBuffer(bytes) || bytes.length !== proof.bytes || sha256(bytes) !== proof.sha256) {
    throw new Error('功能更新文件不完整。');
  }
  const { version, files } = JSON.parse(bytes.toString('utf8'));
  if (version !== proof.version || !files || Array.isArray(files) || typeof files !== 'object'
      || !Object.hasOwn(files, 'index.html') || !Object.hasOwn(files, 'app.js') || !Object.hasOwn(files, 'core.js')
      || Object.keys(files).length > 200 || Object.entries(files).some(([name, value]) =>
        !readerAsset(name) || typeof value !== 'string' || !value || value.includes('\0'))) {
    throw new Error('功能更新内容不完整或版本不符。');
  }
  return { version, files };
}
