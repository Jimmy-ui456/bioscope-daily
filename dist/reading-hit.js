// A location is always verified against a single unmodified field. Normalized
// query offsets cannot be used directly when whitespace or Unicode expands.
const fold = text => text.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
let segmenter, sentences;

function originalRange(text, needle, offset) {
  const start = text.toLowerCase().indexOf(needle);
  if (start >= 0 && fold(text.slice(start, start + needle.length)) === needle) {
    return { start, end: start + needle.length };
  }
  if (typeof Intl.Segmenter !== 'function') return null;
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let pos = 0, left = null, space = true;
  for (const { segment, index } of segmenter.segment(text)) {
    let normalized = segment.normalize('NFKC').toLowerCase();
    if (/^\s+$/u.test(normalized)) {
      if (space) continue;
      normalized = ' ';
    }
    space = normalized === ' ';
    if (pos === offset) left = index;
    pos += normalized.length;
    if (pos >= offset + needle.length) {
      const end = index + segment.length;
      return left !== null && fold(text.slice(left, end)) === needle
        ? { start: left, end } : null;
    }
  }
  return null;
}

export function readingHit(paper, translation, terms = []) {
  const needles = [...new Set(terms.filter(t => typeof t === 'string').map(fold).filter(t => t && t.length <= 180))];
  if (!needles.length) return null;
  for (const [source, text] of [['title', paper.title], ['titleZh', translation?.titleZh?.trim()],
    ['abstract', paper.abstract], ['abstractZh', translation?.abstractZh]]) {
    if (typeof text !== 'string' || !text) continue;
    const folded = fold(text);
    for (const needle of needles) {
      const offset = folded.indexOf(needle);
      if (offset < 0) continue;
      const range = originalRange(text, needle, offset);
      if (range) return { source, ...range, match: text.slice(range.start, range.end) };
    }
  }
  return null;
}

export function readingHitContext(text, hit, compact = false) {
  if (!hit?.match || text.slice(hit.start, hit.end) !== hit.match) return null;
  let left = compact ? Math.max(0, hit.start - 54) : 0;
  let right = compact ? Math.min(text.length, hit.end + 72) : text.length;
  if (compact && (left || right < text.length) && typeof Intl.Segmenter === 'function') {
    sentences ??= new Intl.Segmenter(undefined, { granularity: 'sentence' });
    const sentence = sentences.segment(text).containing(hit.start);
    if (sentence && sentence.segment.length <= 190 && sentence.index + sentence.segment.length >= hit.end) {
      left = sentence.index;
      right = left + sentence.segment.trimEnd().length;
    } else {
      // Keep the hit even if a sentence is exceptionally long or a query spans two sentences.
      if (left) {
        const boundary = text.slice(left, hit.start).search(/[\s，。、；！？]/u);
        if (boundary >= 0 && boundary < 24) left += boundary + 1;
      }
      if (right < text.length) {
        const boundary = text.slice(hit.end, right).match(/[\s，。、；！？][^\s，。、；！？]*$/u);
        if (boundary && boundary[0].length < 24) right -= boundary[0].length;
      }
    }
  }
  if (left > 0 && /[\uDC00-\uDFFF]/.test(text[left])) left--;
  if (right < text.length && /[\uD800-\uDBFF]/.test(text[right - 1])) right++;
  return { before: text.slice(left, hit.start), match: hit.match, after: text.slice(hit.end, right),
    truncatedBefore: left > 0, truncatedAfter: right < text.length };
}
