<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { SvedocsSearchRecord } from '../core/types.js';
  import { createBrowserSearchAdapter } from '../search/client.js';
  import type { SearchResult, SearchScope } from '../search/types.js';
  import { fallbackTranslate } from './controllers/context.js';
  import { createSearchControllerWithAdapter } from './controllers/search-controller.js';
  import { isComposingKey } from './dialog.js';
  import SearchPopup from './SearchPopup.svelte';
  import type {
    SvedocsRecordLoader,
    SvedocsSearchController,
    SvedocsThemeComponentMap,
    SvedocsThemeContext
  } from './types.js';

  interface $$Slots {
    header: {
      query: string;
      setQuery: (value: string) => void;
      close: () => void;
      context: SvedocsThemeContext | undefined;
    };
    'before-results': {
      query: string;
      results: SearchResult[];
      loading: boolean;
      context: SvedocsThemeContext | undefined;
    };
    result: {
      result: SearchResult;
      index: number;
      active: boolean;
      activate: () => void;
      select: () => void;
      context: SvedocsThemeContext | undefined;
    };
    empty: {
      query: string;
      context: SvedocsThemeContext | undefined;
    };
    footer: {
      query: string;
      results: SearchResult[];
      activeIndex: number;
      close: () => void;
      context: SvedocsThemeContext | undefined;
    };
  }

  export let records: SvedocsSearchRecord[] = [];
  export let loadRecords: SvedocsRecordLoader | undefined = undefined;
  export let scope: SearchScope = {};
  export let provider = 'local';
  export let endpoint = '/api/search';
  export let buildMode = 'edge';
  export let controller: SvedocsSearchController | undefined = undefined;
  export let context: SvedocsThemeContext | undefined = undefined;
  export let themeComponents: Partial<SvedocsThemeComponentMap> = {};
  export let framed = true;
  export let popupClass = '';
  export let smoothResize = true;

  const internalController = createSearchControllerWithAdapter({ records, loadRecords, scope, provider, endpoint, buildMode }, createBrowserSearchAdapter());
  let activeController: SvedocsSearchController = internalController;
  let open = false;
  let query = '';
  let activeIndex = 0;
  let results: SearchResult[] = [];
  let remoteStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  let remoteError = '';
  let recordsStatus: 'idle' | 'loading' | 'ready' | 'error' = records.length > 0 ? 'ready' : 'idle';
  let trigger: HTMLButtonElement | undefined;
  let previousFocus: HTMLElement | undefined;
  let boundController: SvedocsSearchController | undefined;
  let unsubscribeController: (() => void) | undefined;
  let loadingVisible = false;
  let loadingTimer: ReturnType<typeof setTimeout> | undefined;

  $: t = context?.t ?? fallbackTranslate;
  $: activeController = controller ?? internalController;
  $: activeController.setOptions({ records, loadRecords, scope, provider, endpoint, buildMode, t });
  $: bindController(activeController);
  $: usingLocal = remoteStatus === 'error' || buildMode !== 'edge' || provider === 'local' || provider === 'local-json';
  $: localLoading = recordsStatus === 'loading' && usingLocal;
  $: pending = remoteStatus === 'loading' || localLoading;
  $: updateLoading(open && results.length === 0 && pending);
  $: CustomPopup = themeComponents.SearchPopup;

  function updateLoading(waiting: boolean): void {
    if (!waiting) {
      clearTimeout(loadingTimer);
      loadingTimer = undefined;
      loadingVisible = false;
    } else if (!loadingTimer) {
      // Fast loads and background index preparation should not flash a status row.
      loadingTimer = setTimeout(() => { loadingVisible = true; }, 500);
    }
  }

  function show() {
    if (!open) previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    activeController.show();
  }

  function hide() {
    activeController.hide();
    tick().then(() => (previousFocus ?? trigger)?.focus());
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isComposingKey(event)) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      show();
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      hide();
    }
  }

  function bindController(nextController: SvedocsSearchController): void {
    if (boundController === nextController) return;
    unsubscribeController?.();
    boundController = nextController;
    const unsubscribers = [
      nextController.open.subscribe((value) => (open = value)),
      nextController.query.subscribe((value) => (query = value)),
      nextController.activeIndex.subscribe((value) => (activeIndex = value)),
      nextController.results.subscribe((value) => (results = value)),
      nextController.remoteStatus.subscribe((value) => (remoteStatus = value)),
      nextController.remoteError.subscribe((value) => (remoteError = value)),
      nextController.recordsStatus.subscribe((value) => (recordsStatus = value))
    ];
    unsubscribeController = () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('svedocs:open-search', show);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('svedocs:open-search', show);
    };
  });

  onDestroy(() => {
    clearTimeout(loadingTimer);
    internalController.destroy?.();
    internalController.hide();
    unsubscribeController?.();
  });
</script>

<button bind:this={trigger} class="sd-search-trigger" type="button" aria-label={t('search.dialog')} aria-haspopup="dialog" aria-expanded={open} on:click={(event) => { event.currentTarget.focus(); show(); }} data-theme-component="search-trigger">
  <span>{t('search.trigger')}</span>
  <kbd>⌘K</kbd>
</button>

{#if CustomPopup}
  <svelte:component
    this={CustomPopup}
    {open}
    {query}
    {activeIndex}
    {results}
    loading={pending}
    {loadingVisible}
    {remoteStatus}
    {remoteError}
    {recordsStatus}
    {usingLocal}
    controller={activeController}
    {context}
    {framed}
    {smoothResize}
    class={popupClass}
    onClose={hide}
  />
{:else}
  <SearchPopup
    {open}
    {query}
    {activeIndex}
    {results}
    loading={pending}
    {loadingVisible}
    {remoteStatus}
    {remoteError}
    {recordsStatus}
    {usingLocal}
    controller={activeController}
    {context}
    {framed}
    {smoothResize}
    class={popupClass}
    onClose={hide}
    hasHeaderSlot={Boolean($$slots.header)}
    hasBeforeResultsSlot={Boolean($$slots['before-results'])}
    hasResultSlot={Boolean($$slots.result)}
    hasEmptySlot={Boolean($$slots.empty)}
    hasFooterSlot={Boolean($$slots.footer)}
  >
    <svelte:fragment slot="header" let:query let:setQuery let:close let:context>
      <slot name="header" {query} {setQuery} {close} {context} />
    </svelte:fragment>
    <svelte:fragment slot="before-results" let:query let:results let:loading let:context>
      <slot name="before-results" {query} {results} {loading} {context} />
    </svelte:fragment>
    <svelte:fragment slot="result" let:result let:index let:active let:activate let:select let:context>
      <slot name="result" {result} {index} {active} {activate} {select} {context} />
    </svelte:fragment>
    <svelte:fragment slot="empty" let:query let:context>
      <slot name="empty" {query} {context} />
    </svelte:fragment>
    <svelte:fragment slot="footer" let:query let:results let:activeIndex let:close let:context>
      <slot name="footer" {query} {results} {activeIndex} {close} {context} />
    </svelte:fragment>
  </SearchPopup>
{/if}
