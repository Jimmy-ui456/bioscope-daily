// Only standalone uppercase operators have meaning. A phrase remains a single
// token, including spaces in titles and the prefix in "PMID: 123".
const operator = /(?:^|[\s()（）])(?:AND|OR|NOT)(?=$|[\s()（）])/u;
const syntax = '请检查括号、双引号和运算符，例如 (酵母 OR yeast) AND 代谢。';
const tooLong = '组合检索式过长或括号层级过多，请分成几次检索。';

function tokenize(raw) {
  let start = 0, quoted = false, literalDepth = 0, groups = 0;
  const tokens = [];
  function term(end) {
    const value = raw.slice(start, end).trim();
    if (value) tokens.push({ value });
  }
  for (const match of raw.matchAll(/"|[()（）]|(?<![^\s()（）])(?:AND|OR|NOT)(?![^\s()（）])/gu)) {
    const i = match.index, part = match[0] === '（' ? '(' : match[0] === '）' ? ')' : match[0];
    if (part === '"') {
      if (raw[i - 1] !== '\\') quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    // Keep parentheses within a term (e.g. a DOI suffix) intact.
    if (part === '(' && (literalDepth || raw.slice(start, i).trim())) { literalDepth++; continue; }
    if (literalDepth) {
      if (part === ')') literalDepth--;
      continue;
    }
    if (part === '(') groups++;
    if (part === ')') groups--;
    if (groups > 24) return { error: tooLong };
    if (groups < 0) return { error: syntax };
    term(i);
    tokens.push(part);
    if (tokens.length > 128) return { error: tooLong };
    start = i + part.length;
  }
  if (quoted || groups || literalDepth) return { error: syntax };
  term(raw.length);
  return { tokens };
}

function literal(value, matchTerm) {
  const unquoted = value.replace(/^"([^"]+)"$/u, '$1');
  return matchTerm(unquoted, unquoted !== value);
}

export function compileReaderQuery(raw, matchTerm, { traceAlternatives = false } = {}) {
  if (!operator.test(raw) && !(/^[（(]/u.test(raw) && /[）)]$/u.test(raw))) {
    return { test: literal(raw, matchTerm) };
  }
  if (raw.length > 4096) return { error: tooLong };
  const { tokens, error } = tokenize(raw);
  if (error) return { error };
  let pos = 0;
  function take(token) {
    if (tokens[pos] !== token) return false;
    pos++;
    return true;
  }
  function factor() {
    if (take('NOT')) {
      const child = factor();
      // An exclusion must never produce positive highlighting.
      return child && ((paper, text) => !child(paper, text));
    }
    if (take('(')) {
      const child = disjunction();
      return take(')') && child;
    }
    const word = tokens[pos++]?.value;
    if (!word || /^"\s*"$/.test(word)) return null;
    return literal(word, matchTerm);
  }
  function conjunction() {
    const tests = [factor()];
    // "A NOT B" is shorthand for "A AND NOT B".
    while (take('AND') || tokens[pos] === 'NOT') tests.push(factor());
    if (!tests.every(Boolean)) return null;
    return (paper, text, hits) => {
      const start = hits?.length;
      const ok = tests.every(test => test(paper, text, hits));
      if (!ok && hits) hits.length = start;
      return ok;
    };
  }
  function disjunction() {
    const tests = [conjunction()];
    while (take('OR')) tests.push(conjunction());
    if (!tests.every(Boolean)) return null;
    return (paper, text, hits) => {
      if (!traceAlternatives || !hits) return tests.some(test => test(paper, text, hits));
      // A second successful OR branch may match the title even if the first
      // matched only an abstract. Failed conjunctions already roll back hits.
      let found = false;
      for (const test of tests) if (test(paper, text, hits)) found = true;
      return found;
    };
  }
  const test = disjunction();
  return test && pos === tokens.length ? { test, compound: tokens.length > 1 } : { error: syntax };
}
