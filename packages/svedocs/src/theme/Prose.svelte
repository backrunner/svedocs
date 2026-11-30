<script lang="ts">
  import type { Component } from 'svelte';
  import type { SvedocsTranslate } from '../core/types.js';
  import { copyCodeToClipboard } from './controllers/tools.js';

  export let html: string;
  export let content: Component | undefined;
  export let t: SvedocsTranslate;
  export let tag: 'section' | 'div' = 'div';
  export let className = 'sd-prose';

  function copyCode(node: HTMLElement) {
    function copy(event: MouseEvent) {
      const button = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('button.sd-code-copy') : null;
      const block = button?.closest<HTMLElement>('.sd-code');
      if (!button || !block) return;
      event.preventDefault();
      const source = block.dataset.copy
        ?? block.querySelector<HTMLElement>('code[data-copy]')?.dataset.copy
        ?? block.querySelector('code')?.textContent
        ?? block.textContent
        ?? '';
      void copyCodeToClipboard(button, source, t('code.copied'), button.getAttribute('aria-label') ?? t('code.copy'));
    }
    node.addEventListener('click', copy);
    return { destroy: () => node.removeEventListener('click', copy) };
  }
</script>

{#if content}
  <svelte:element this={tag} class={className} use:copyCode><svelte:component this={content} /></svelte:element>
{:else if tag === 'section'}
  <section class={className} use:copyCode>{@html html}</section>
{:else}
  <div class={className} use:copyCode>{@html html}</div>
{/if}
