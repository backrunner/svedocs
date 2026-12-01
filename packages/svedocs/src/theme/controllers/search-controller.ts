import { derived, get, writable } from 'svelte/store';
import { matchesSearchScope } from '../../search/scope.js';
import type { LocalSearchAdapter } from '../../search/client-types.js';
import { sanitizeNavigationUrl } from '../../search/utils.js';
import type { SvedocsSearchRecord } from '../../core/types.js';
import type { SearchResult, SearchScope } from '../../search/types.js';
import type { SvedocsSearchController, SvedocsSearchControllerOptions } from '../types.js';
import { createRecordSource } from './search-records.js';
import { fallbackTranslate } from './context.js';

export function createSearchControllerWithAdapter(initial: SvedocsSearchControllerOptions, local: LocalSearchAdapter): SvedocsSearchController {
  const options = writable(normalizeSearchOptions(initial));
  const open = writable(false);
  const query = writable('');
  const activeIndex = writable(0);
  const remoteResults = writable<SearchResult[]>([]);
  const remoteStatus = writable<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const remoteError = writable('');
  let source = createRecordSource(initial.records ?? [], initial.loadRecords, initial.scope?.locale);
  const recordsStatus = writable<'idle' | 'loading' | 'ready' | 'error'>(initial.records?.length ? 'ready' : 'idle');
  let remoteKey = '';
  let remoteRequestId = 0;
  let remoteAbort: AbortController | undefined;
  let remoteTimer: ReturnType<typeof setTimeout> | undefined;

  const usesRemoteSearch = derived(options, ($options) => isRemoteSearch($options));
  const localResults = derived(
    [query, options, remoteStatus, open],
    ([$query, $options, $remoteStatus, $open], set) => {
      const remote = isRemoteSearch($options);
      const searching = Boolean($query.trim());
      const remoteFailed = $remoteStatus === 'error' && remoteKey === createRemoteKey($options.provider, $options.endpoint, $query, $options.scope);
      if ((!$open && local.prepare) || (remote && searching && !remoteFailed)) {
        set([]);
        return;
      }
      let active = true;
      const data = searching ? source.full : source.preview;
      const records = data.cached ?? ($open && (!remote || searching) ? data.read() : []);
      function rank(rows: SvedocsSearchRecord[]) {
        if (!active) return [];
        return searching ? local.search(rows, { query: $query, limit: 8, ...$options.scope })
          : createDefaultSearchResults(rows, $options.scope);
      }
      const next = records instanceof Promise ? records.then(rank) : rank(records);
      if (next instanceof Promise) {
        recordsStatus.set('loading');
        set([]);
        void next.then((hits) => {
          if (active) { recordsStatus.set('ready'); set(hits.map(sanitizeSearchResult)); }
        }).catch(() => {
          if (active) { recordsStatus.set('error'); set([]); }
        });
      } else {
        recordsStatus.set(data.cached && ($open || data.cached.length > 0) ? 'ready' : 'idle');
        set(next.map(sanitizeSearchResult));
      }
      return () => { active = false; };
    },
    [] as SearchResult[]
  );
  const results = derived(
    [usesRemoteSearch, query, remoteStatus, remoteResults, localResults],
    ([$usesRemoteSearch, $query, $remoteStatus, $remoteResults, $localResults]) => (
      $usesRemoteSearch && $query.trim()
        ? $remoteStatus === 'error' ? $localResults : $remoteResults
        : $localResults
    )
  );

  const unsubscribe = results.subscribe((nextResults) => {
    activeIndex.update((value) => Math.min(value, Math.max(nextResults.length - 1, 0)));
  });

  function setOptions(nextOptions: Partial<SvedocsSearchControllerOptions>): void {
    const current = get(options);
    const next = normalizeSearchOptions({ ...current, ...nextOptions });
    // Generated routes pass a fresh empty seed on same-locale navigation.
    const emptySeeds = next.loadRecords?.preview && !next.records.length && !current.records.length;
    const recordsChanged = next.records !== current.records && !emptySeeds;
    if (recordsChanged || next.loadRecords !== current.loadRecords || next.scope.locale !== current.scope.locale) {
      local.release?.();
      source = createRecordSource(next.records, next.loadRecords, next.scope.locale);
    }
    if (isRemoteSearch(current) && !isRemoteSearch(next)) {
      cancelRemoteRequest();
      remoteKey = '';
      remoteStatus.set('idle');
      remoteResults.set([]);
      remoteError.set('');
    }
    options.set(next);
    syncRemoteResults();
  }

  function show(): void {
    open.set(true);
    syncRemoteResults();
  }

  function hide(): void {
    open.set(false);
    setQuery('');
    activeIndex.set(0);
    cancelRemoteRequest();
    (local.suspend ?? local.release)?.();
  }

  function setQuery(value: string): void {
    query.set(value);
    activeIndex.set(0);
    if (!value.trim()) {
      remoteResults.set([]);
      remoteStatus.set('idle');
      remoteError.set('');
      remoteKey = '';
      cancelRemoteRequest();
      return;
    }
    syncRemoteResults();
  }

  function moveActive(delta: number): void {
    const nextResults = get(results);
    activeIndex.update((value) => Math.min(Math.max(value + delta, 0), Math.max(nextResults.length - 1, 0)));
  }

  function activate(index: number): void {
    activeIndex.set(index);
  }

  function select(index = get(activeIndex)): SearchResult | undefined {
    const result = get(results)[index];
    if (result) hide();
    return result;
  }

  async function ensureRecords(): Promise<SvedocsSearchRecord[]> {
    const current = source;
    if (current.full.cached) return current.full.cached;
    if (!get(open)) recordsStatus.set('loading');
    try {
      const records = await current.full.read();
      if (current !== source) return source.full.cached ?? [];
      // An explicit preload also updates headless controllers queried before opening.
      options.update((value) => value);
      if (!get(open)) recordsStatus.set('ready');
      return records;
    } catch {
      if (current === source) recordsStatus.set('error');
      return [];
    }
  }

  async function loadRemoteResults(currentQuery: string, scope: SearchScope, requestId: number, signal: AbortSignal): Promise<void> {
    const currentOptions = get(options);
    remoteResults.set([]);
    remoteStatus.set('loading');
    remoteError.set('');
    try {
      const fetcher = currentOptions.fetcher ?? globalThis.fetch;
      if (!fetcher) throw new Error(currentOptions.t('search.fetchUnavailable'));
      const response = await fetcher(createSearchUrl(currentOptions.endpoint, currentQuery, scope, currentOptions.provider, currentOptions.origin), { signal });
      if (!response.ok) throw new Error(currentOptions.t('search.requestError', { status: response.status }));
      const payload = await response.json() as { results?: SearchResult[] };
      if (requestId !== remoteRequestId) return;
      remoteResults.set((payload.results ?? []).map(sanitizeSearchResult));
      remoteStatus.set('ready');
    } catch (error) {
      if (requestId !== remoteRequestId || signal.aborted) return;
      remoteResults.set([]);
      remoteError.set(error instanceof Error ? error.message : currentOptions.t('search.failed'));
      remoteStatus.set('error');
    }
  }

  function syncRemoteResults(): void {
    const currentOptions = get(options);
    const currentQuery = get(query);
    if (!get(open) || !currentQuery.trim() || !isRemoteSearch(currentOptions)) return;
    const nextKey = createRemoteKey(currentOptions.provider, currentOptions.endpoint, currentQuery, currentOptions.scope);
    if (nextKey === remoteKey) return;
    remoteKey = nextKey;
    cancelRemoteRequest();
    remoteResults.set([]);
    remoteStatus.set('loading');
    remoteError.set('');
    const requestId = ++remoteRequestId;
    remoteTimer = setTimeout(() => {
      remoteTimer = undefined;
      remoteAbort = new AbortController();
      void loadRemoteResults(currentQuery, currentOptions.scope, requestId, remoteAbort.signal);
    }, 150);
  }

  function cancelRemoteRequest(): void {
    if (remoteTimer) clearTimeout(remoteTimer);
    remoteTimer = undefined;
    remoteAbort?.abort();
    remoteAbort = undefined;
    remoteRequestId += 1;
  }

  function sanitizeSearchResult(result: SearchResult): SearchResult {
    return { ...result, url: sanitizeNavigationUrl(result.url) };
  }

  return {
    open,
    query,
    activeIndex,
    results,
    remoteStatus,
    remoteError,
    recordsStatus,
    setOptions,
    show,
    hide,
    setQuery,
    moveActive,
    activate,
    select,
    ensureRecords,
    destroy() {
      hide();
      local.release?.();
      unsubscribe();
    }
  };
}

export function createDefaultSearchResults(records: SvedocsSearchRecord[], scope: SearchScope): SearchResult[] {
  const results: SearchResult[] = [];
  for (const record of records) {
    if (!matchesSearchScope(record, scope)) continue;
    results.push({
      id: record.id,
      title: record.title,
      url: record.url,
      ...(record.section ? { section: record.section } : {}),
      excerpt: record.content.slice(0, 150),
      score: 0.1,
      metadata: record.metadata
    });
    if (results.length === 6) break;
  }
  return results;
}

export function createSearchUrl(endpoint: string, query: string, scope: SearchScope, provider: string, origin?: string): string {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const url = new URL(endpoint, base);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '8');
  url.searchParams.set('provider', provider);
  if (scope.locale) url.searchParams.set('locale', scope.locale);
  if (scope.kind) url.searchParams.set('kind', scope.kind);
  return url.toString();
}

function isRemoteSearch(options: Required<Pick<SvedocsSearchControllerOptions, 'provider' | 'buildMode'>>): boolean {
  return options.buildMode === 'edge' && options.provider !== 'local' && options.provider !== 'local-json';
}

function normalizeSearchOptions(options: SvedocsSearchControllerOptions): Required<Omit<SvedocsSearchControllerOptions, 'loadRecords' | 'fetcher' | 'origin'>> & Pick<SvedocsSearchControllerOptions, 'loadRecords' | 'fetcher' | 'origin'> {
  return {
    records: options.records ?? [],
    scope: options.scope ?? {},
    provider: options.provider ?? 'local',
    endpoint: options.endpoint ?? '/api/search',
    buildMode: options.buildMode ?? 'edge',
    t: options.t ?? fallbackTranslate,
    ...(options.loadRecords ? { loadRecords: options.loadRecords } : {}),
    ...(options.fetcher ? { fetcher: options.fetcher } : {}),
    ...(options.origin ? { origin: options.origin } : {})
  };
}

function createRemoteKey(provider: string, endpoint: string, query: string, scope: SearchScope): string {
  return JSON.stringify([provider, endpoint, query.trim(), scope.locale, scope.kind]);
}
