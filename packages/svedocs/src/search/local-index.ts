import MiniSearch from 'minisearch';
import type { SvedocsSearchRecord } from '../core/types.js';
import { tokenizeSearchText } from './terms.js';
import { normalizeSearchText } from './utils.js';
import { createIndexCache } from './index-cache.js';

interface IndexedRecord {
  record: SvedocsSearchRecord;
  label: string;
  pageTitle: string;
  phraseText?: string;
}

export function containsSearchPhrase(doc: IndexedRecord, phrase: string): boolean {
  // Most CJK matches can be verified directly in the original string.
  if (doc.label.includes(phrase) || doc.record.content.includes(phrase)) return true;
  doc.phraseText ??= normalizeSearchText([doc.pageTitle, doc.record.url, ...Object.values(doc.record.metadata), doc.record.content].join(' '));
  return doc.phraseText.includes(phrase);
}

function createIndex() {
  return {
    index: new MiniSearch({
      fields: ['title', 'parentTitle', 'section', 'url', 'content', 'metadataText'],
      tokenize: tokenizeSearchText,
      processTerm: (term) => term
    }),
    documents: new Map<string, IndexedRecord>()
  };
}

export type LocalSearchIndex = ReturnType<typeof createIndex>;

function add(entry: LocalSearchIndex, record: SvedocsSearchRecord) {
  const pageTitle = normalizeSearchText(record.title);
  entry.documents.set(record.id, { record, label: record.section ? normalizeSearchText(record.section) : pageTitle, pageTitle });
  entry.index.add({
    id: record.id,
    // A section inherits the page title as context. Its own heading is stronger evidence.
    title: record.section ? '' : record.title,
    parentTitle: record.section ? record.title : '',
    section: record.section ?? '',
    content: record.content,
    url: record.url,
    metadataText: Object.values(record.metadata).flat().join(' ')
  });
}

export const keywordIndexes = createIndexCache(createIndex, add);
