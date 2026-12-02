<script lang="ts">
  import { goto } from '$app/navigation';
  import { onDestroy, onMount, tick } from 'svelte';
  import type { SearchResult } from '../search/types.js';
  import { fallbackTranslate } from './controllers/context.js';
  import { createPortalThemeStyle } from './controllers/style.js';
  import { dialogBehavior, isComposingKey } from './dialog.js';
  import { classNames } from './forms.js';
  import { prefersReducedMotion, waitForAnimations } from './motion.js';
  import { portal } from './portal.js';
  import { smoothSearchSize } from './search-motion.js';
  import type { SvedocsSearchController, SvedocsThemeContext } from './types.js';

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

  export let open = false;
  export let query = '';
  export let activeIndex = 0;
  export let results: SearchResult[] = [];
  export let loading = false;
  export let loadingVisible = false;
  export let remoteStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  export let remoteError = '';
  export let recordsStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  export let usingLocal = true;
  export let controller: SvedocsSearchController;
  export let context: SvedocsThemeContext | undefined = undefined;
  export let framed = true;
  export let smoothResize = true;
  let className = '';
  export { className as class };
  export let onClose: () => void = () => controller.hide();
  export let onSelect: ((result: SearchResult) => void) | undefined = undefined;
  export let hasHeaderSlot: boolean | undefined = undefined;
  export let hasBeforeResultsSlot: boolean | undefined = undefined;
  export let hasResultSlot: boolean | undefined = undefined;
  export let hasEmptySlot: boolean | undefined = undefined;
  export let hasFooterSlot: boolean | undefined = undefined;

  let dialog: HTMLDialogElement | undefined;
  let input: HTMLInputElement | undefined;
  let rendered = open;
  let closing = false;
  let mounted = false;
  let previousOpen = open;
  let closeToken = 0;

  $: t = context?.t ?? fallbackTranslate;
  $: portalStyle = context ? createPortalThemeStyle(context.config) : undefined;
  $: showHeaderSlot = hasHeaderSlot ?? Boolean($$slots.header);
  $: showBeforeResultsSlot = hasBeforeResultsSlot ?? Boolean($$slots['before-results']);
  $: showResultSlot = hasResultSlot ?? Boolean($$slots.result);
  $: showEmptySlot = hasEmptySlot ?? Boolean($$slots.empty);
  $: showFooterSlot = hasFooterSlot ?? Boolean($$slots.footer);
  $: if (mounted && open !== previousOpen) {
    previousOpen = open;
    void syncOpenState(open);
  }

  async function focusDialogInput(): Promise<void> {
    await tick();
    if (!open) return;
    const target = input ?? dialog?.querySelector<HTMLElement>(
      'input, [role="combobox"], button, [tabindex]:not([tabindex="-1"])'
    );
    target?.focus();
  }

  async function syncOpenState(nextOpen: boolean): Promise<void> {
    const token = ++closeToken;
    if (nextOpen) {
      closing = false;
      rendered = true;
      void focusDialogInput();
      return;
    }

    if (!rendered) return;
    if (!mounted || prefersReducedMotion() || !dialog) {
      closing = false;
      rendered = false;
      return;
    }

    closing = true;
    await tick();
    if (token !== closeToken || open || !dialog) return;
    await waitForAnimations(dialog, { subtree: true });
    if (token === closeToken && !open) {
      closing = false;
      rendered = false;
    }
  }

  function setQuery(value: string): void {
    controller.setQuery(value);
  }

  function selectResult(index?: number): void {
    const result = controller.select(index);
    if (!result) return;
    if (onSelect) {
      onSelect(result);
    } else {
      void goto(result.url);
    }
  }

  function handleInput(event: Event): void {
    setQuery((event.currentTarget as HTMLInputElement).value);
  }

  function scrollActiveOptionIntoView(): void {
    void tick().then(() => {
      dialog?.querySelector<HTMLElement>(`#svedocs-search-option-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' });
    });
  }

  function handleDialogKeydown(event: KeyboardEvent): void {
    if (isComposingKey(event)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      controller.moveActive(event.key === 'ArrowDown' ? 1 : -1);
      scrollActiveOptionIntoView();
    }
    if (
      event.key === 'Enter'
      && (event.target === input || (event.target instanceof HTMLInputElement && event.target.getAttribute('role') === 'combobox'))
    ) {
      event.preventDefault();
      selectResult();
    }
  }

  onMount(() => {
    mounted = true;
    if (open) {
      rendered = true;
      void focusDialogInput();
    }
  });

  onDestroy(() => {
    closeToken += 1;
  });
</script>

{#if rendered}
  <div class="sd-dialog-portal" style={portalStyle} use:portal>
    <dialog
      use:dialogBehavior={{ open, modal: true, onClose }}
      bind:this={dialog}
      class={classNames('sd-search-dialog', className)}
      data-state={open ? 'open' : closing ? 'closing' : 'closed'}
      data-sd-frame={framed ? undefined : 'none'}
      aria-label={t('search.dialog')}
      tabindex="-1"
      on:keydown={handleDialogKeydown}
      data-theme-component="search"
    >
      {#if showHeaderSlot}
        <slot name="header" {query} {setQuery} close={onClose} {context} />
      {:else}
        <div class="sd-search-header">
          <label class="sd-search-box">
            <span class="sd-visually-hidden">{t('search.query')}</span>
            <input
              value={query}
              placeholder={t('search.placeholder')}
              role="combobox"
              aria-autocomplete="list"
              aria-controls="svedocs-search-results"
              aria-expanded={open}
              aria-activedescendant={results[activeIndex] ? `svedocs-search-option-${activeIndex}` : undefined}
              on:input={handleInput}
              bind:this={input}
            />
          </label>
          <button class="sd-search-close" type="button" aria-label={t('search.close')} title={t('search.close')} on:click={onClose}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      {/if}
      {#if showBeforeResultsSlot}
        <div class="sd-search-before-results">
          <slot name="before-results" {query} {results} {loading} {context} />
        </div>
      {/if}
      <div
        id="svedocs-search-results"
        class="sd-search-results"
        role="listbox"
        aria-label={t('search.results')}
        aria-busy={loading && results.length === 0}
        use:smoothSearchSize={{ enabled: smoothResize, freeze: !open }}
      >
        <div class="sd-search-content">
          {#if loadingVisible}
            <p class="sd-empty-state" role="status">{t(remoteStatus === 'loading' ? 'search.loading' : 'search.loadingIndex')}</p>
          {/if}
          {#if recordsStatus === 'error' && usingLocal}
            <p class="sd-empty-state">{t('search.indexError')}</p>
          {/if}
          {#if remoteError}
            <p class="sd-empty-state">{t('search.remoteFallback', { error: remoteError })}</p>
          {/if}
          {#if results.length > 0}
            <div class="sd-search-options">
              {#each results as result, index}
                {#if showResultSlot}
                  <slot
                    name="result"
                    {result}
                    {index}
                    active={index === activeIndex}
                    activate={() => controller.activate(index)}
                    select={() => selectResult(index)}
                    {context}
                  />
                {:else}
                  <a
                    id={`svedocs-search-option-${index}`}
                    class:sd-active={index === activeIndex}
                    href={result.url}
                    role="option"
                    aria-selected={index === activeIndex}
                    on:mouseenter={() => controller.activate(index)}
                    on:click={onClose}
                  >
                    <span>{result.section ?? result.title}</span>
                    {#if result.section}
                      <small>{result.title}</small>
                    {/if}
                    <p>{result.excerpt}</p>
                  </a>
                {/if}
              {/each}
            </div>
          {:else if remoteStatus !== 'loading' && recordsStatus !== 'loading'}
            {#if showEmptySlot}
              <slot name="empty" {query} {context} />
            {:else}
              <p class="sd-empty-state">{t('search.empty')}</p>
            {/if}
          {/if}
        </div>
      </div>
      {#if showFooterSlot}
        <footer class="sd-search-footer">
          <slot name="footer" {query} {results} {activeIndex} close={onClose} {context} />
        </footer>
      {/if}
    </dialog>
  </div>
{/if}
