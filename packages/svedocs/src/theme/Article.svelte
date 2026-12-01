<script lang="ts">
  import { seoUpdatedTime } from '../core/seo.js';
  import { pageBreadcrumbs, findDocsRoot } from '../core/breadcrumbs.js';
  import type { Component } from 'svelte';
  import type { SvedocsPage } from '../core/types.js';
  import { fallbackTranslate } from './headless.js';
  import Prose from './Prose.svelte';
  import { preloadNext } from './preload-next.js';
  import SafeRenderError from './SafeRenderError.svelte';
  import GoogleAd from './GoogleAd.svelte';
  import type { SvedocsThemeComponentMap, SvedocsThemeContext } from './types.js';

  export let page: SvedocsPage;
  export let framed = true;
  export let content: Component | undefined = undefined;
  export let context: SvedocsThemeContext | undefined = undefined;
  export let hasDocHeaderSlot: boolean | undefined = undefined;
  export let themeComponents: Partial<SvedocsThemeComponentMap> = {};

  $: ErrorComponent = SafeRenderError;
  $: t = context?.t ?? fallbackTranslate;
  $: breadcrumbs = pageBreadcrumbs(page, context?.pages ?? [], t('nav.docs'));
  $: updatedTime = seoUpdatedTime(page);
  $: kind = page.kind === 'doc' ? t('article.kind.doc') : t('article.kind.page');
  $: eyebrow = breadcrumbs.length > 0 ? breadcrumbs : [{ label: kind, path: page.kind === 'doc' ? findDocsRoot(page, context?.pages) : '/' }];
  $: showDocHeaderSlot = hasDocHeaderSlot ?? Boolean($$slots['doc-header']);
  $: adPlacements = context?.config.integrations.googleAdsense && context.config.integrations.googleAdsense.placements;
</script>

<article class="sd-doc" data-sd-frame={framed ? undefined : 'none'} data-theme-component="article" data-site={context?.config.site.name}>
  <span class="sd-doc-corner" data-corner="tl" aria-hidden="true"></span>
  <span class="sd-doc-corner" data-corner="tr" aria-hidden="true"></span>
  {#if showDocHeaderSlot}
    <slot name="doc-header" {page} breadcrumbs={eyebrow} />
  {:else}
    <header class="sd-doc-header">
      <nav class="sd-doc-eyebrow" aria-label={t('article.breadcrumb')}>
        <span class="sd-doc-eyebrow-mark" aria-hidden="true"></span>
        {#each eyebrow as item, i}
          {#if i > 0}<span class="sd-doc-eyebrow-sep" aria-hidden="true">/</span>{/if}
          <a href={item.path}>{item.label}</a>
        {/each}
      </nav>
      <h1>{page.title}</h1>
      {#if page.description}
        <p class="sd-doc-lede">{page.description}</p>
      {/if}
    </header>
  {/if}
  {#if context && adPlacements && adPlacements.articleTop}
    <GoogleAd config={context.config} name={adPlacements.articleTop} routeKey={page.routePath} />
  {/if}
  <svelte:boundary>
    <Prose html={page.html} {content} {t} />
    {#snippet failed(error, reset)}
      <div class="sd-prose">
        <svelte:component
          this={ErrorComponent} component={themeComponents.RenderError}
          {error}
          {reset}
          {page}
          {context}
          variant="content"
          label={t('render.article.label')}
          title={t('render.article.title')}
          message={t('render.article.message')}
        />
      </div>
    {/snippet}
  </svelte:boundary>
  {#if context && adPlacements && adPlacements.articleBottom}
    <GoogleAd config={context.config} name={adPlacements.articleBottom} routeKey={page.routePath} />
  {/if}
  {#if updatedTime || page.editUrl || page.prev || page.next}
    <footer class="sd-doc-footer">
      {#if updatedTime || page.editUrl}
        <div class="sd-doc-meta">
          {#if updatedTime}
            <span>{t('article.updated', { date: new Date(updatedTime).toLocaleDateString(context?.languageTag) })}</span>
          {/if}
          {#if page.editUrl}
            <a href={page.editUrl}>{t('article.edit')}</a>
          {/if}
        </div>
      {/if}
      {#if page.prev}
        <a class="sd-prev-next" data-direction="prev" href={page.prev.path}>
          <span><i aria-hidden="true"></i>{t('article.previous')}</span>
          <strong>{page.prev.title}</strong>
          <em class="sd-prev-next-arrow" aria-hidden="true">←</em>
        </a>
      {/if}
      {#if page.next}
        <a class="sd-prev-next" data-direction="next" href={page.next.path} use:preloadNext={page.next.path}>
          <span>{t('article.next')}<i aria-hidden="true"></i></span>
          <strong>{page.next.title}</strong>
          <em class="sd-prev-next-arrow" aria-hidden="true">→</em>
        </a>
      {/if}
    </footer>
  {/if}
</article>
