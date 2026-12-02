import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('theme styles', () => {
  it.each(['styles.css', 'base.css'])('smoothly scrolls to anchors in %s', async (file) => {
    const styles = await readStyles(new URL(`../src/theme/${file}`, import.meta.url));

    expect(styles).toMatch(/html\s*\{[^}]*scroll-behavior:\s*smooth;/s);
    expect(styles).toMatch(/html\.sd-restoring-scroll\s*\{\s*scroll-behavior:\s*auto;/);
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?scroll-behavior:\s*auto !important;/
    );
  });

  it('scopes root sidebar chevron alignment to direct menu items', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain(
      '.sd-sidebar-list[data-depth="0"] > .sd-sidebar-item > .sd-sidebar-group > .sd-sidebar-summary > .sd-sidebar-chevron {'
    );
    expect(styles).not.toMatch(/\.sd-sidebar-list\[data-depth="0"\]\s+\.sd-sidebar-chevron\s*\{/);
  });

  it('selects the theme toggle icon before hydration', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('[data-theme-icon="light"]');
    expect(styles).toContain(':is(:root[data-theme="dark"], html:has(.sd-root[data-theme="dark"])) .sd-theme-toggle [data-theme-icon="dark"]');
  });

  it('supports fixed dark tokens on the rendered theme root', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('.sd-root[data-theme="dark"] {');
    expect(styles).toContain('html:has(.sd-root[data-theme="dark"])');
  });

  it('forces Shiki token colors over global text styles', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('.sd-code.shiki [style*="--shiki-light:"]');
    expect(styles).toContain('color: var(--shiki-light) !important;');
    expect(styles).toContain('.sd-code.shiki [style*="--shiki-dark:"]');
    expect(styles).toContain('color: var(--shiki-dark) !important;');
  });

  it('centers the search dialog via customizable tokens and animates top-layer entry and exit', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('--sd-search-top: 50%;');
    expect(styles).toContain('--sd-search-transform: translate(-50%, -50%);');
    expect(styles).toMatch(/\.sd-search-dialog\s*\{[^}]*top:\s*var\(--sd-search-top\);[^}]*transform:\s*var\(--sd-search-transform\);/s);
    expect(styles).toContain('transition-property: opacity, translate, scale, display, overlay;');
    expect(styles).toContain('transition-behavior: allow-discrete;');
    expect(styles).toContain('.sd-search-dialog[open]:where(:not([data-state="closing"], [data-closing]))');
    expect(styles).toContain('@starting-style');
    expect(styles).toContain('.sd-search-dialog');
    expect(styles).toContain('data-sd-frame="none"');
  });

  it('animates mobile dropdown menus with customizable variables and closing states', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('--sd-mobile-menu-duration:');
    expect(styles).toContain('--sd-mobile-menu-close-duration:');
    expect(styles).toContain('--sd-mobile-toc-duration:');
    expect(styles).toContain('.sd-topbar-menu[data-state="open"]');
    expect(styles).toContain('.sd-topbar-menu:is([data-state="closing"], [data-starting])');
    expect(styles).toContain('.sd-topbar-menu[data-motion="none"]');
    expect(styles).toContain('.sd-mobile-toc[data-state="closing"] .sd-mobile-toc-panel');
    expect(styles).toContain('.sd-mobile-toc[data-motion="none"] .sd-mobile-toc-panel');
  });

  it('suppresses duplicate dividers and keeps table layouts full-width without vertical scroll traps', async () => {
    const styles = await readStyles(new URL('../src/theme/styles.css', import.meta.url));

    expect(styles).toContain('.sd-prose > :is(h2:first-child, hr:first-child + h2):where(:not(.not-prose, .not-prose *))');
    expect(styles).toContain('.sd-prose hr:where(:not(.not-prose, .not-prose *)):has(+ :is(h2, hr):where(:not(.not-prose, .not-prose *)))');
    expect(styles).toContain('.sd-prose .sd-table-scroll > table:where(:not(.not-prose, .not-prose *))');
    expect(styles).toContain('.sd-prose .sd-table-scroll:has(> table[data-sd-frame="none"])');
    expect(styles).toContain('display: table;');
    expect(styles).not.toContain('max-height: min(32rem, 72vh)');
  });
});

async function readStyles(url: URL): Promise<string> {
  const source = await readFile(url, 'utf8');
  const imports = [...source.matchAll(/@import ["'](\.\/[^"']+)["'](?:\s+layer\([^)]*\))?;/g)];
  const children = await Promise.all(imports.map((match) => readStyles(new URL(match[1]!, url))));
  return [source, ...children].join('\n');
}
