import type { SvedocsSearchRecord } from '../core/types.js';
import { createIndexCache } from './index-cache.js';
import { normalizeSearchText } from './utils.js';
import { proseWords } from './words.js';

// Field order is the record's own label, parent title, then body. Each
// posting stores the row number followed by the three term frequencies.
const boosts = [5, 0.6, 1] as const;
const lengthWeights = [0.3, 0.3, 0.75] as const;
const stride = 1 + boosts.length;

function createWordIndex(records: SvedocsSearchRecord[]) {
  const sections = new Map<string, SvedocsSearchRecord[]>();
  for (const row of records) {
    if (!row.section || !row.content) continue;
    const group = sections.get(row.pageId);
    if (group) group.push(row);
    else sections.set(row.pageId, [row]);
  }
  return {
    records, sections, locales: new Set<string>(),
    terms: new Map<string, number[]>(),
    labels: new Map<string, number[]>(),
    lengths: [] as number[][],
    totals: [0, 0, 0]
  };
}

type WordIndex = ReturnType<typeof createWordIndex>;

/** Page and section records can contain identical passages. Retain every
 * part of the page that cannot be accounted for by an actual scoped section. */
function pageText(page: SvedocsSearchRecord, sections?: SvedocsSearchRecord[]): string {
  if (!sections) return page.content;
  let cursor = 0;
  const remaining: string[] = [];
  for (const section of sections) {
    if (section.url.split('#', 1)[0] !== page.url) continue;
    const start = page.content.indexOf(section.content, cursor);
    if (start < 0) continue;
    let gap = page.content.slice(cursor, start).trim();
    const heading = section.section!;
    if (gap.endsWith(heading)) {
      const boundary = gap.length - heading.length;
      if (boundary === 0 || /\s/u.test(gap[boundary - 1]!)) gap = gap.slice(0, boundary);
    }
    if (gap) remaining.push(gap);
    cursor = start + section.content.length;
    if (cursor === page.content.length) break;
  }
  if (!cursor) return page.content;
  remaining.push(page.content.slice(cursor));
  return remaining.join(' ');
}

function add(entry: WordIndex, record: SvedocsSearchRecord) {
  const row = entry.lengths.length;
  const label = record.section || record.title;
  const key = normalizeSearchText(label);
  const exact = entry.labels.get(key);
  if (exact) exact.push(row);
  else entry.labels.set(key, [row]);
  const fields = [label, record.section ? record.title : '', record.section ? record.content : pageText(record, entry.sections.get(record.pageId))];
  const lengths: number[] = [];
  const locale = typeof record.metadata.locale === 'string' ? record.metadata.locale : '';
  entry.locales.add(locale);
  for (const [field, value] of fields.entries()) {
    const words = proseWords(value, locale);
    lengths.push(words.length);
    entry.totals[field]! += words.length;
    for (const word of words) {
      let postings = entry.terms.get(word);
      if (!postings) {
        postings = [];
        entry.terms.set(word, postings);
      }
      let offset = postings.length - stride;
      if (offset < 0 || postings[offset] !== row) {
        offset = postings.length;
        postings.push(row, 0, 0, 0);
      }
      postings[offset + field + 1]!++;
    }
  }
  entry.lengths.push(lengths);
}

export const wordIndexes = createIndexCache(createWordIndex, add);

/** BM25F with document frequency across fields. A common question word
 * cannot acquire a high score merely by appearing in several headings. */
export function rankProse(entry: WordIndex, text: string, locale: string, limit: number) {
  const languages = locale ? [locale] : [...entry.locales];
  const terms = new Set<string>();
  for (const language of languages) for (const word of proseWords(text, language)) terms.add(word);
  const words = [...terms];
  const scores = new Map<number, number>();
  const count = entry.records.length;
  const averages = entry.totals.map(total => total / count || 1);
  const matches = words.flatMap(word => {
    const postings = entry.terms.get(word);
    return postings ? [postings] : [];
  });
  // Apply the single-word cutoff only where question stopwords were removed.
  const requireHeading = words.length >= 4 && matches.length === 1 && languages.every(lang => /^(en|zh)(-|$)/i.test(lang));
  for (const postings of matches) {
    const frequency = postings.length / stride;
    const idf = Math.log1p((count - frequency + 0.5) / (frequency + 0.5));
    for (let offset = 0; offset < postings.length; offset += stride) {
      if (requireHeading && !postings[offset + 1] && !postings[offset + 2]) continue;
      const row = postings[offset]!;
      const lengths = entry.lengths[row]!;
      let weight = 0;
      for (let field = 0; field < boosts.length; field++) {
        const tf = postings[offset + field + 1]!;
        if (!tf) continue;
        const b = lengthWeights[field]!;
        weight += boosts[field]! * tf / (1 - b + b * lengths[field]! / averages[field]!);
      }
      scores.set(row, (scores.get(row) ?? 0) + idf * 2.2 * weight / (1.2 + weight));
    }
  }
  const exact = entry.labels.get(normalizeSearchText(text));
  if (exact) {
    let best = 0;
    for (const score of scores.values()) best = Math.max(best, score);
    for (const row of exact) scores.set(row, best + (entry.records[row]!.section ? 1 : 2));
  }
  return [...scores].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit)
    .map(([row, score]) => ({ record: entry.records[row]!, score, words }));
}
