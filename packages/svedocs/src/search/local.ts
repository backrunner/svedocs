import type { SvedocsSearchRecord } from '../core/types.js';
import { containsSearchPhrase, keywordIndexes, type LocalSearchIndex } from './local-index.js';
import { scopedSearchRecords } from './scope.js';
import { analyzeSearchQuery, hasCjkPassage, isCjkTerm } from './terms.js';
import type { SearchProvider, SearchQuery, SearchResult, SearchScope } from './types.js';
import { createExcerpt, jsonResponse } from './utils.js';
import { rankProse, wordIndexes } from './word-index.js';
import { isProseQuery } from './words.js';

export { filterSearchRecords, matchesSearchScope } from './scope.js';

export function prepareSearchIndex(records: SvedocsSearchRecord[], cooperative = true, input?: SearchQuery): Promise<void> {
  const scoped = scopedSearchRecords(records, input);
  const indexes = input && isProseQuery(input.query) ? wordIndexes : keywordIndexes;
  return indexes.prepare(scoped, cooperative);
}

export function createLocalSearchProvider(records: SvedocsSearchRecord[] = []): SearchProvider {
  let indexed = records;
  return {
    name: 'local-json',
    index(nextRecords) {
      indexed = nextRecords.slice();
    },
    search(input) {
      return searchRecords(indexed, input);
    }
  };
}

export const localSearchProvider = createLocalSearchProvider();

export function searchRecords(records: SvedocsSearchRecord[], input: SearchQuery): SearchResult[] {
  const limit = input.limit ?? 10;
  if (!input.query.trim() || limit <= 0) return [];
  const scoped = scopedSearchRecords(records, input);
  if (!scoped.length) return [];
  if (isProseQuery(input.query)) {
    const hits = rankProse(wordIndexes.get(scoped), input.query, input.locale ?? '', limit);
    return hits.map(({ record, score, words }) => result(record, input.query, score, words));
  }
  const query = analyzeSearchQuery(input.query);
  if (!query.tokens.length) return [];
  const entry = keywordIndexes.get(scoped);
  let hits = rankMatches(entry, input, query, false);
  let complete = hits.filter((hit) => hit.tier > 0);
  if (!complete.length && query.tokens.some(canCorrectSpelling)) {
    hits = rankMatches(entry, input, query, true);
    complete = hits.filter((hit) => hit.tier > 0);
  }
  if (complete.length >= limit || (complete.length && query.terms.length === 1 && query.phrases.length)) {
    hits = complete;
  } else if (query.terms.length > 1 && complete.length !== hits.length) {
    discountPartialMatches(hits);
  }

  // Full term coverage precedes partial matches. Within full matches, exact
  // page and section names are navigation targets, independent of corpus size.
  let maxScore = 0;
  for (const hit of hits) maxScore = Math.max(maxScore, hit.score);
  hits.sort((a, b) => b.tier - a.tier || b.score - a.score);
  return hits.slice(0, limit).map(({ record, score, tier, matchedTerms }) =>
    result(record, input.query, tier * maxScore + score, [...query.terms, ...matchedTerms]));
}

function result(record: SvedocsSearchRecord, query: string, score: number, terms: string[]): SearchResult {
  return {
    id: record.id,
    title: record.title,
    url: record.url,
    ...(record.section ? { section: record.section } : {}),
    excerpt: createExcerpt(record.content, query, terms),
    score: Number(score.toFixed(4)),
    metadata: record.metadata
  };
}

/** Weight coverage by how selective each term is among the scoped candidates.
 * Matching several common words in a question should not swamp its subject. */
function discountPartialMatches(hits: ReturnType<typeof rankMatches>) {
  const weights = new Map<string, number>();
  for (const hit of hits) {
    for (const term of hit.queryTerms) weights.set(term, (weights.get(term) ?? 0) + 1);
  }
  let total = 0;
  for (const [term, frequency] of weights) {
    const weight = Math.log1p(hits.length / frequency);
    weights.set(term, weight);
    total += weight;
  }
  for (const hit of hits) {
    if (hit.tier === 0) hit.score *= hit.queryTerms.reduce((sum, term) => sum + weights.get(term)!, 0) / total;
  }
}

function canCorrectSpelling(term: string): boolean {
  return term.length > 4 && !isCjkTerm(term);
}

function rankMatches(entry: LocalSearchIndex, input: SearchQuery, query: ReturnType<typeof analyzeSearchQuery>, fuzzy: boolean) {
  const matches = entry.index.search(input.query, {
    tokenize: () => query.tokens,
    prefix: (term, i) => !isCjkTerm(term) && (i === query.tokens.length - 1 || term.length >= 3),
    fuzzy: (term) => fuzzy && canCorrectSpelling(term) ? 0.18 : false,
    combineWith: 'OR',
    boost: { title: 5, section: 5, parentTitle: 1, url: 1.5, metadataText: 0.8, content: 1 }
  });
  const hits = [];
  const literal = input.query.trim().toLowerCase();
  for (const match of matches) {
    const doc = entry.documents.get(match.id)!;
    const { record, label } = doc;
    const complete = match.queryTerms.length === query.tokens.length
      && query.phrases.every((phrase) => containsSearchPhrase(doc, phrase.text));
    if (!complete && query.terms.length === 1 && !hasCjkPassage(query.phrases, match.queryTerms, (part) => containsSearchPhrase(doc, part))) continue;
    let tier = complete ? 1 : 0;
    let score = match.score;
    if (label === query.normalized) tier = record.section ? 4 : 5;
    else if (query.tokens.length === 1 && match.terms.includes(label)) tier = record.section ? 2 : 3;
    else if (label.startsWith(query.normalized)) score *= 1.35;
    else if (label.includes(query.normalized)) score *= 1.2;
    if (complete && query.tokens.length > 1 && record.content.toLowerCase().includes(literal)) score *= 1.2;
    if (query.parts.some((part) => label.includes(part) || doc.pageTitle.includes(part))) score *= 1.35;
    hits.push({ record, score, tier, matchedTerms: match.terms, queryTerms: match.queryTerms });
  }
  return hits;
}

export async function createSearchResponse(records: SvedocsSearchRecord[], request: Request): Promise<Response> {
  const url = new URL(request.url);
  const query = url.searchParams.get('q') ?? url.searchParams.get('query') ?? '';
  const limit = clampLimit(Number(url.searchParams.get('limit') ?? 10));
  const locale = readScopeParam(url, 'locale');
  const kind = readScopeParam(url, 'kind');
  const results = searchRecords(records, {
    query,
    limit,
    ...(locale ? { locale } : {}),
    ...(kind ? { kind } : {})
  });
  return jsonResponse({ query, results });
}

function readScopeParam(url: URL, key: keyof SearchScope): string | undefined {
  const value = url.searchParams.get(key);
  return value?.trim() || undefined;
}

function clampLimit(value: number): number {
  if (!Number.isFinite(value)) return 10;
  return Math.min(50, Math.max(1, Math.floor(value)));
}
