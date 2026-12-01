import type { SvedocsSearchRecord } from '../../core/types.js';
import type { SvedocsRecordLoader } from '../types.js';

/** Keep previews and full records separate, even when their requests finish out of order. */
export function createRecordSource(records: SvedocsSearchRecord[], load: SvedocsRecordLoader | undefined, locale?: string) {
  const full = lazyRecords(records, load, locale);
  return { full, preview: load?.preview ? lazyRecords(records, load.preview, locale) : full };
}

function lazyRecords(records: SvedocsSearchRecord[], load: SvedocsRecordLoader | undefined, locale?: string) {
  let cached = records.length || !load ? records : undefined;
  let pending: Promise<SvedocsSearchRecord[]> | undefined;
  return {
    get cached() { return cached; },
    read() {
      if (cached) return cached;
      pending ??= Promise.resolve().then(() => load!(locale))
        .then((next) => cached = next)
        .finally(() => { pending = undefined; });
      return pending;
    }
  };
}
