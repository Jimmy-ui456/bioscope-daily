// A location is always verified against a single unmodified field. Normalized
// query offsets cannot be used directly when whitespace or Unicode expands.
const fold = text => text.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
let segmenter, sentences;

const wordPart = char => Boolean(char) && /[\p{Script=Latin}\p{M}\p{Nd}_]/u.test(char);

// Both strings have already been normalized by the caller. Only require
// boundaries at English word edges, so Chinese text can sit next to an acronym.
export function phraseOffset(text, phrase, wholeWords = false) {
  if (!phrase) return -1;
  let offset = text.indexOf(phrase);
  if (!wholeWords || offset < 0) return offset;
  const left = wordPart(phrase[0]), right = wordPart(phrase.at(-1));
  while (offset >= 0) {
    if ((!left || !wordPart(text[offset - 1])) && (!right || !wordPart(text[offset + phrase.length]))) return offset;
    offset = text.indexOf(phrase, offset + 1);
  }
  return -1;
}


function originalRange(text, needle, offset) {
  const start = offset;
  if (fold(text.slice(start, start + needle.length)) === needle &&
      fold(text.slice(0, start + needle.length)).length === start + needle.length) {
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
  const needles = new Map();
  for (const term of terms) {
    const wholeWords = term?.wholeWords === true;
    const text = wholeWords ? term.text : term;
    if (typeof text !== 'string') continue;
    const needle = fold(text);
    if (needle && needle.length <= 180) {
      needles.set(Number(wholeWords) + needle, { needle, wholeWords });
    }
  }
  if (!needles.size) return null;
  for (const [source, text] of [['title', paper.title], ['titleZh', translation?.titleZh?.trim()],
    ['abstract', paper.abstract], ['abstractZh', translation?.abstractZh]]) {
    if (typeof text !== 'string' || !text) continue;
    const folded = fold(text);
    for (const { needle, wholeWords } of needles.values()) {
      const offset = phraseOffset(folded, needle, wholeWords);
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
