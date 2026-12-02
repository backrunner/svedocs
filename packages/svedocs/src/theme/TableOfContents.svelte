<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { SvedocsPage } from '../core/types.js';
  import { createTocController, fallbackTranslate } from './headless.js';
  import { animateCollapse, animateExpand, prefersReducedMotion, waitForAnimations } from './motion.js';
  import type { SvedocsThemeContext, SvedocsTocController } from './types.js';

  export let page: SvedocsPage;
  export let controller: SvedocsTocController | undefined = undefined;
  export let context: SvedocsThemeContext | undefined = undefined;

  const internalController = createTocController({ page });
  let activeController: SvedocsTocController = internalController;
  let tocEl: HTMLElement | null = null;
  let mobileTocEl: HTMLDetailsElement | undefined;
  let mobilePanelEl: HTMLDivElement | undefined;
  let activeHeading = page.headings[0]?.id ?? '';
  let indicatorTop = 0;
  let indicatorHeight = 0;
  let indicatorReady = false;
  let boundController: SvedocsTocController | undefined;
  let unsubscribeController: (() => void) | undefined;
  let mobileOpen = false;
  let tocState: 'open' | 'closing' | 'closed' = 'closed';
  let tocToken = 0;
  let mounted = false;
  let lastRoutePath = page.routePath;

  $: activeController = controller ?? internalController;
  $: t = context?.t ?? fallbackTranslate;
  $: animateToc = context?.config.theme.mobileMenuTransition !== false;
  $: activeController.setPage(page);
  $: activeController.setContainer(tocEl);
  $: bindController(activeController);
  $: if (page.routePath !== lastRoutePath) {
    lastRoutePath = page.routePath;
    void closeMobileToc(true);
  }

  function clearTocPanelStyles(): void {
    if (!mobilePanelEl) return;
    mobilePanelEl.style.removeProperty('--sd-mobile-toc-height');
    mobilePanelEl.style.removeProperty('transition');
    delete mobilePanelEl.dataset.starting;
  }

  async function openMobileToc(): Promise<void> {
    if (mobileOpen && tocState === 'open') return;
    const token = ++tocToken;
    const canAnimate = animateToc && mounted && !prefersReducedMotion();
    const fromHeight = tocState === 'closing' && mobilePanelEl ? mobilePanelEl.offsetHeight : undefined;
    mobileOpen = true;
    tocState = 'open';
    if (!canAnimate) {
      clearTocPanelStyles();
      return;
    }
    await tick();
    if (token !== tocToken || !mobilePanelEl) return;
    await animateExpand(mobilePanelEl, '--sd-mobile-toc-height', fromHeight);
    if (token === tocToken && tocState === 'open') {
      clearTocPanelStyles();
    }
  }

  async function closeMobileToc(immediate = false): Promise<void> {
    const token = ++tocToken;
    if (immediate || !animateToc || !mounted || prefersReducedMotion() || !mobilePanelEl || tocState === 'closed') {
      mobileOpen = false;
      tocState = 'closed';
      clearTocPanelStyles();
      return;
    }
    mobileOpen = false;
    await animateCollapse(mobilePanelEl, '--sd-mobile-toc-height', async () => {
      tocState = 'closing';
      await tick();
    });
    if (token === tocToken && mobileTocEl) {
      await waitForAnimations(mobileTocEl, { subtree: true });
    }
    if (token === tocToken && !mobileOpen) {
      tocState = 'closed';
      clearTocPanelStyles();
    }
  }

  function toggleMobileToc(): void {
    if (mobileOpen && tocState !== 'closing') {
      void closeMobileToc();
    } else {
      void openMobileToc();
    }
  }

  onMount(() => {
    mounted = true;
    if (controller) return () => { tocToken += 1; };
    const stopController = internalController.mount();
    return () => {
      tocToken += 1;
      stopController();
    };
  });

  onDestroy(() => {
    tocToken += 1;
    unsubscribeController?.();
  });

  function bindController(nextController: SvedocsTocController): void {
    if (boundController === nextController) return;
    unsubscribeController?.();
    boundController = nextController;
    const unsubscribers = [
      nextController.activeHeading.subscribe((value) => (activeHeading = value)),
      nextController.indicatorTop.subscribe((value) => (indicatorTop = value)),
      nextController.indicatorHeight.subscribe((value) => (indicatorHeight = value)),
      nextController.indicatorReady.subscribe((value) => (indicatorReady = value))
    ];
    unsubscribeController = () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  }
</script>

{#if page.headings.length > 0}
  <details
    bind:this={mobileTocEl}
    class="sd-mobile-toc"
    open={mobileOpen || tocState === 'closing'}
    data-state={tocState}
    data-motion={animateToc ? undefined : 'none'}
  >
    <summary on:click|preventDefault={toggleMobileToc}>
      <span>{t('toc.label')}</span>
      <span class="sd-mobile-toc-chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </span>
    </summary>
    <div bind:this={mobilePanelEl} class="sd-mobile-toc-panel">
      <nav aria-label={t('toc.label')}>
        {#each page.headings as heading}
          <a class="sd-toc-link sd-depth-{heading.depth}" href={'#' + heading.id}
            aria-current={heading.id === activeHeading ? 'location' : undefined}
            on:click={() => { activeController.activate(heading.id); void closeMobileToc(true); }}>
            {heading.text}
          </a>
        {/each}
      </nav>
    </div>
  </details>
{/if}

<aside
  bind:this={tocEl}
  class="sd-toc"
  class:sd-toc-ready={indicatorReady}
  aria-label={t('toc.label')}
  style={`--toc-indicator-top:${indicatorTop}px;--toc-indicator-height:${indicatorHeight}px;`}
  data-theme-component="toc"
>
  {#if page.headings.length > 0}
    <div class="sd-toc-title">{t('toc.label')}</div>
    {#each page.headings as heading}
      <a
        class:sd-active={heading.id === activeHeading}
        class="sd-toc-link sd-depth-{heading.depth}"
        href={'#' + heading.id}
        on:click={() => activeController.activate(heading.id)}
      >
        {heading.text}
      </a>
    {/each}
  {/if}
</aside>
