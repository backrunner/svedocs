import type { SvedocsSearchRecord } from '../core/types.js';
import type { SearchScope } from './types.js';

export function filterSearchRecords(
  records: SvedocsSearchRecord[],
  scope: SearchScope = {}
): SvedocsSearchRecord[] {
  return records.filter((record) => matchesSearchScope(record, scope));
}

export function matchesSearchScope(record: SvedocsSearchRecord, scope: SearchScope = {}): boolean {
  return matchesMetadata(record.metadata.locale, scope.locale)
    && matchesMetadata(record.metadata.kind, scope.kind);
}

const empty: SvedocsSearchRecord[] = [];
const partitions = {
  locale: new WeakMap<SvedocsSearchRecord[], Map<string, SvedocsSearchRecord[]>>(),
  kind: new WeakMap<SvedocsSearchRecord[], Map<string, SvedocsSearchRecord[]>>()
};

/** The cache holds only values present in the corpus. Already-scoped static
 * shards keep their identity, including when a caller changes only the limit. */
export function scopedSearchRecords(records: SvedocsSearchRecord[], scope?: SearchScope): SvedocsSearchRecord[] {
  for (const field of ['locale', 'kind'] as const) {
    const expected = scope?.[field];
    if (!expected || !records.length) continue;
    let groups = partitions[field].get(records);
    if (!groups) {
      groups = new Map();
      for (const record of records) {
        const value = record.metadata[field];
        const keys = Array.isArray(value) ? new Set(value.map(String)) : typeof value === 'string' ? [value] : [];
        for (const key of keys) {
          const group = groups.get(key);
          if (group) group.push(record);
          else groups.set(key, [record]);
        }
      }
      for (const [key, group] of groups) if (group.length === records.length) groups.set(key, records);
      partitions[field].set(records, groups);
    }
    records = groups.get(expected) ?? empty;
  }
  return records;
}

function matchesMetadata(value: unknown, expected: string | undefined): boolean {
  if (!expected) return true;
  if (Array.isArray(value)) return value.some((item) => String(item) === expected);
  return value === expected;
}
