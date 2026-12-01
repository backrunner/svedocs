import type { SvedocsSearchRecord } from '../core/types.js';
import { serializeSearchRecords } from './modules.js';

export const searchFilePrefix = 'virtual:svedocs/search-files/';

function recordLocale(record: SvedocsSearchRecord): string {
  return typeof record.metadata.locale === 'string' ? record.metadata.locale : '';
}

/** A manifest owns these partitions. Content changes replace the entire snapshot. */
export function createSearchModules(records: SvedocsSearchRecord[]) {
  const shards = new Map<string, SvedocsSearchRecord[]>();
  const runs: { locale: string; start: number; end: number }[] = [];
  for (const record of records) {
    const locale = recordLocale(record);
    let shard = shards.get(locale);
    if (!shard) {
      shard = [];
      shards.set(locale, shard);
    }
    const last = runs.at(-1);
    if (last?.locale === locale) last.end++;
    else runs.push({ locale, start: shard.length, end: shard.length + 1 });
    shard.push(record);
  }

  const files = new Map<string, () => string>();
  const imports: string[] = [];
  const names = new Map<string, string>();
  const loaders: string[] = [];
  function addLoader(locale: string | undefined, fullId: string, previewId: string, source: SvedocsSearchRecord[]) {
    files.set(previewId, () => `export default ${JSON.stringify(createPreviews(source))};`);
    loaders.push(`[${JSON.stringify(locale) ?? 'undefined'}, {
      records: () => import(${JSON.stringify(fullId)}),
      preview: () => import(${JSON.stringify(previewId)})
    }]`);
  }
  for (const [locale, source] of shards) {
    const name = `shard${names.size}`;
    names.set(locale, name);
    // Stable, path-safe IDs, including a site without configured locales.
    const suffix = Buffer.from(locale).toString('base64url') || '_';
    const id = `${searchFilePrefix}records-${suffix}.js`;
    imports.push(`import ${name} from ${JSON.stringify(id)};`);
    files.set(id, () => createRecordsModule(source));
    if (locale) addLoader(locale, id, `${searchFilePrefix}preview-${suffix}.js`, source);
  }
  addLoader(undefined, 'virtual:svedocs/search', `${searchFilePrefix}preview.js`, records);

  return (id: string): string | undefined => {
    if (id === 'virtual:svedocs/search-loader') {
      return `const shards = new Map([\n${loaders.join(',\n')}\n]);
const empty = [];
async function load(locale, field) {
  const shard = shards.get(locale || undefined);
  return shard ? (await shard[field]()).default : empty;
}
function loadSearch(locale) { return load(locale, 'records'); }
loadSearch.preview = (locale) => load(locale, 'preview');
export default loadSearch;`;
    }
    if (id === 'virtual:svedocs/search') {
      // Unscoped consumers retain manifest order, even when locales interleave.
      const parts = runs.map(({ locale, start, end }) => {
        const name = names.get(locale)!;
        return start === 0 && end === shards.get(locale)!.length ? name : `${name}.slice(${start}, ${end})`;
      });
      const array = parts.length === 1 ? parts[0] : `[${parts.join(', ')}].flat()`;
      return `${imports.join('\n')}\nexport default ${array};`;
    }
    return files.get(id)?.();
  };
}

function createRecordsModule(records: SvedocsSearchRecord[]): string {
  const texts: string[] = [];
  const rows: string[] = [];
  for (let start = 0; start < records.length;) {
    const page = records[start]!;
    let end = start + 1;
    while (end < records.length && records[end]!.pageId === page.pageId) end++;
    const name = `text${texts.length}`;
    texts.push(`const ${name} = ${JSON.stringify(page.content)};`);
    for (const row of serializeSearchRecords(records.slice(start, end), page.content, name)) rows.push(row);
    start = end;
  }
  return `${texts.join('\n')}\nexport default [${rows.join(',\n')}];`;
}

function createPreviews(records: SvedocsSearchRecord[]): SvedocsSearchRecord[] {
  const counts = new Map<unknown, number>();
  return records.flatMap((record) => {
    if (record.section) return [];
    // Keep enough distinct pages for both the unfiltered list and a kind filter.
    const count = counts.get(record.metadata.kind) ?? 0;
    if (count >= 6) return [];
    counts.set(record.metadata.kind, count + 1);
    return [{ ...record, content: record.content.slice(0, 150) }];
  });
}
