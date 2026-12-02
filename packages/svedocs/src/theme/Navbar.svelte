<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Brand from './Brand.svelte';
  import MobileNav from './MobileNav.svelte';
  import { animateCollapse, animateExpand, prefersReducedMotion } from './motion.js';
  import ScopeSwitcher from './ScopeSwitcher.svelte';
  import SearchDialog from './SearchDialog.svelte';
  import SocialNav from './SocialNav.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import TopNav from './TopNav.svelte';
  import type { SvedocsThemeComponentMap, SvedocsThemeContext } from './types.js';
  import type { SvedocsTreeItem } from '../core/types.js';

  export let context: SvedocsThemeContext;
  export let mobileTree: SvedocsTreeItem[] = [];
  export let mobileCurrentPath = '';
  export let mobileMenuId = 'sd-mobile-menu-site';
  export let mobileMenuOpen = false;
  export let themeComponents: Partial<SvedocsThemeComponentMap> = {};
  export let onToggleMobileMenu: () => void = () => undefined;

  let mobileNavMounted = false;
  let menuEl: HTMLDivElement | undefined;
  let mounted = false;
  let previousOpen = mobileMenuOpen;
  let menuState: 'open' | 'closing' | 'closed' = mobileMenuOpen ? 'open' : 'closed';
  let menuToken = 0;

  $: if (mobileMenuOpen) mobileNavMounted = true;
  $: animateMenu = context.config.theme.mobileMenuTransition !== false;
  $: if (mounted && mobileMenuOpen !== previousOpen) {
    previousOpen = mobileMenuOpen;
    void syncMenuState(mobileMenuOpen);
  }

  $: BrandComponent = themeComponents.Brand ?? Brand;
  $: TopNavComponent = themeComponents.TopNav ?? TopNav;
  $: Search = themeComponents.Search ?? SearchDialog;
  $: Toggle = themeComponents.ThemeToggle ?? ThemeToggle;
  $: Mobile = themeComponents.MobileNav ?? MobileNav;
  $: Social = themeComponents.SocialNav ?? SocialNav;

  function clearMenuStyles(): void {
    if (!menuEl) return;
    menuEl.style.removeProperty('--sd-mobile-menu-height');
    menuEl.style.removeProperty('transition');
    delete menuEl.dataset.starting;
  }

  async function syncMenuState(nextOpen: boolean): Promise<void> {
    const token = ++menuToken;
    const canAnimate =
      animateMenu
      && Boolean(menuEl)
      && typeof window !== 'undefined'
      && window.matchMedia('(max-width: 980px)').matches
      && !prefersReducedMotion();

    if (!canAnimate || !menuEl) {
      menuState = nextOpen ? 'open' : 'closed';
      clearMenuStyles();
      return;
    }

    if (nextOpen) {
      const fromHeight = menuState === 'closing' ? menuEl.offsetHeight : undefined;
      menuState = 'open';
      await tick();
      if (token !== menuToken || !menuEl) return;
      await animateExpand(menuEl, '--sd-mobile-menu-height', fromHeight);
      if (token === menuToken && menuState === 'open') {
        clearMenuStyles();
      }
      return;
    }

    if (menuState === 'closed') return;
    await animateCollapse(menuEl, '--sd-mobile-menu-height', async () => {
      menuState = 'closing';
      await tick();
    });
    if (token === menuToken && !mobileMenuOpen) {
      menuState = 'closed';
      clearMenuStyles();
    }
  }

  onMount(() => {
    mounted = true;
    const media = window.matchMedia('(max-width: 980px)');
    function onMediaChange() {
      if (media.matches) return;
      menuToken += 1;
      menuState = mobileMenuOpen ? 'open' : 'closed';
      clearMenuStyles();
    }
    media.addEventListener('change', onMediaChange);
    return () => {
      menuToken += 1;
      media.removeEventListener('change', onMediaChange);
    };
  });
</script>

<header
  class:sd-mobile-menu-open={mobileMenuOpen}
  class:sd-mobile-menu-active={menuState !== 'closed'}
  class="sd-topbar"
  data-mobile-menu-state={menuState}
  data-theme-component="navbar"
>
  <svelte:component this={BrandComponent} {context} />
  <div
    bind:this={menuEl}
    id={mobileMenuId}
    class="sd-topbar-menu"
    class:sd-open={mobileMenuOpen}
    class:sd-closing={menuState === 'closing'}
    data-state={menuState}
    data-motion={animateMenu ? undefined : 'none'}
  >
    <svelte:component this={TopNavComponent} {context} />
    <div class="sd-topbar-spacer" aria-hidden="true"></div>
    <div class="sd-topbar-tools">
      {#if context.config.search.enabled}
        <svelte:component
          this={Search}
          records={context.search}
          loadRecords={context.loadSearch}
          scope={context.searchScope}
          provider={context.config.search.provider}
          buildMode={context.config.build.mode}
          {context}
          {themeComponents}
        />
      {/if}
      <ScopeSwitcher page={context.page} pages={context.pages} locales={context.config.i18n.locales} {context} />
    </div>
    <svelte:component this={Social} {context} />
    {#if context.config.theme.defaultMode === 'system'}
      <svelte:component this={Toggle} defaultMode={context.config.theme.defaultMode} {context} />
    {/if}
    {#if mobileNavMounted || themeComponents.MobileNav || themeComponents.Sidebar}
      <svelte:component this={Mobile} items={mobileTree} currentPath={mobileCurrentPath} {themeComponents} {context} />
    {/if}
  </div>
  {#if context.config.search.enabled}
    <button
      class="sd-mobile-search-button"
      type="button"
      aria-label={context.t('search.dialog')}
      aria-haspopup="dialog"
      on:click={(event) => {
        event.currentTarget.focus();
        window.dispatchEvent(new Event('svedocs:open-search'));
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
    </button>
  {/if}
  <button
    class="sd-menu-button"
    type="button"
    aria-label={mobileMenuOpen ? context.t('nav.mobile.close') : context.t('nav.mobile.open')}
    aria-expanded={mobileMenuOpen}
    aria-controls={mobileMenuId}
    on:click={onToggleMobileMenu}
  >
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {#if mobileMenuOpen}
        <path d="M6 6l12 12M18 6 6 18" />
      {:else}
        <path d="M4 7h16M4 12h16M4 17h16" />
      {/if}
    </svg>
  </button>
</header>
