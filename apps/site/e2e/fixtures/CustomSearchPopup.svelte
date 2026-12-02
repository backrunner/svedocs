<script lang="ts">
  import { SearchPopup } from 'svedocs/theme';
  import type { SvedocsSearchPopupProps } from 'svedocs/theme/types';

  let props: SvedocsSearchPopupProps = $props();
</script>

<SearchPopup {...props} framed={false} class="custom-search-popup">
  <div slot="before-results" class="custom-search-banner" data-testid="custom-search-banner">
    {#if props.query}
      Searching for “{props.query}” ({props.results.length})
    {:else}
      Recommended pages
    {/if}
  </div>

  <a
    slot="result"
    let:result
    let:index
    let:active
    let:activate
    id={`svedocs-search-option-${index}`}
    class:sd-active={active}
    data-custom-result
    href={result.url}
    role="option"
    aria-selected={active}
    onmouseenter={activate}
    onclick={props.onClose}
  >
    <span>{result.section ?? result.title}</span>
    {#if result.section}
      <small>{result.title}</small>
    {/if}
  </a>

  <div slot="footer" let:results let:close data-testid="custom-search-footer">
    <span>{results.length} results</span>
    <button type="button" onclick={close}>Done</button>
  </div>
</SearchPopup>
