import { normalizeSearchText } from './utils.js';

const cjkRuns = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]+)/u;
export const isCjkTerm = (term: string): boolean => cjkRuns.test(term);

export function splitIdentifier(word: string): string {
  return word.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
}

function tokenize(normalized: string, indexing: boolean): string[] {
  const tokens: string[] = [];
  const runs = normalized.split(cjkRuns);
  for (let index = 0; index < runs.length; index++) {
    const run = runs[index]!;
    if (index % 2 === 0) {
      for (const word of run.split(' ')) if (word) tokens.push(word);
    } else {
      const chars = Array.from(run);
      // Single-character lookups remain possible. Longer queries only need the
      // adjacent pairs; looking up each common character as a prefix is costly.
      for (let i = 0; i < chars.length; i++) {
        if (indexing || chars.length === 1) tokens.push(chars[i]!);
        if (i + 1 < chars.length) tokens.push(chars[i]! + chars[i + 1]!);
      }
    }
  }
  return tokens;
}

export function tokenizeSearchText(value: string): string[] {
  if (/[a-z0-9][A-Z]|[A-Z]{2}[a-z]/.test(value)) {
    value = value.replace(/[A-Za-z][A-Za-z0-9]*/g, (word) => {
      const parts = splitIdentifier(word);
      return parts === word ? word : word + ' ' + parts;
    });
  }
  return tokenize(normalizeSearchText(value), true);
}

export function analyzeSearchQuery(value: string) {
  const normalized = normalizeSearchText(value);
  const terms = normalized.split(' ').filter(Boolean);
  const tokens = [...new Set(tokenize(normalized, false))];
  const phrases = normalized.split(cjkRuns).flatMap((text, index) => {
    if (index % 2 === 0) return [];
    const chars = Array.from(text);
    if (chars.length < 3) return [];
    const pairs = chars.slice(1).map((char, i) => chars[i]! + char);
    return [{ text, chars, pairs }];
  });
  const identifier = splitIdentifier(value.trim());
  const parts = terms.length === 1 && identifier.includes(' ') ? normalizeSearchText(identifier).split(' ') : [];
  return { normalized, terms, tokens, phrases, parts };
}

/** Require a contiguous three-character fragment or two distinct, disjoint pairs. */
export function hasCjkPassage(phrases: ReturnType<typeof analyzeSearchQuery>['phrases'], matched: string[], contains: (text: string) => boolean): boolean {
  const pairs = new Set(matched);
  for (const phrase of phrases) {
    let first = -1;
    for (const [i, pair] of phrase.pairs.entries()) {
      if (!pairs.has(pair)) continue;
      if (first < 0) first = i;
      if (i - first >= 2 && pair !== phrase.pairs[first]) return true;
      if (i > 0 && pairs.has(phrase.pairs[i - 1]!) && contains(phrase.chars[i - 1]! + pair)) return true;
    }
  }
  return false;
}
