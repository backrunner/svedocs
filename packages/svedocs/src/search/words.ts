import { normalizeSearchText } from './utils.js';
import { splitIdentifier, tokenizeSearchText } from './terms.js';

const englishStops = new Set(('a an the is are was were be been being and or of on at by for from if in into as to with without ' +
  'do does did has have had can could will would should may might i me my we our you your they their that this these those it its ' +
  'there here what which who whom how when where why than then also only very all some any about want like need get make one each still just really them something many much few use using used').split(' '));
const chineseStops = new Set(('的 了 和 是 在 有 与 或 把 被 将 为 从 到 对 也 都 又 及 并 而 就 于 着 过 吗 呢 啊 你 我 他 她 它 我们 你们 ' +
  '他们 这个 那个 这些 那些 怎么 怎样 如何 什么 哪个 时候 可以 一个 一种 如果 因为 所以 以及 其中 需要 可能 想 想要 要 哪里 哪些 几个 使用').split(' '));
const segmenters = new Map<string, Intl.Segmenter>();
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}\p{Script=Myanmar}]/u;

export function isProseQuery(value: string): boolean {
  const text = value.trim();
  return text.split(/\s+/u, 5).length >= 5 || /[?？]$/u.test(text) && /\s/u.test(text)
    || (unspaced.test(value) && (/[?？]/u.test(value) || /[\p{L}\p{M}]{8}/u.test(value)));
}

function segmentLocale(text: string, locale: string): string {
  const language = locale.split('-')[0]!.toLowerCase();
  if (['zh', 'ja', 'ko', 'th', 'lo', 'km', 'my'].includes(language)) return language;
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return 'ja';
  if (/\p{Script=Hangul}/u.test(text)) return 'ko';
  if (/\p{Script=Thai}/u.test(text)) return 'th';
  if (/\p{Script=Khmer}/u.test(text)) return 'km';
  if (/\p{Script=Lao}/u.test(text)) return 'lo';
  if (/\p{Script=Myanmar}/u.test(text)) return 'my';
  return 'zh';
}

/** Query and document use the same word boundaries and inflections. */
export function proseWords(value: string, locale: string): string[] {
  const text = normalizeSearchText(splitIdentifier(value));
  if (!text) return [];
  let words: string[];
  if (!unspaced.test(text)) {
    words = text.split(' ');
  } else if (typeof Intl.Segmenter === 'function') {
    const language = segmentLocale(text, locale);
    let segmenter = segmenters.get(language);
    if (!segmenter) {
      segmenter = new Intl.Segmenter(language, { granularity: 'word' });
      segmenters.set(language, segmenter);
    }
    words = [];
    for (const part of segmenter.segment(text)) if (part.isWordLike) words.push(part.segment);
  } else {
    words = tokenizeSearchText(text);
  }
  const english = !locale || /^(en|zh|ja|ko)(?:-|$)/i.test(locale);
  return words.filter(word => !(english && englishStops.has(word)) && !chineseStops.has(word)).map(word => {
    if (!english) return word;
    if (/^[a-z]{3,}ies$/.test(word)) return word.slice(0, -3) + 'y';
    if (/^[a-z]{3,}s$/.test(word) && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
  });
}
