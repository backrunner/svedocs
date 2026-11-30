import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('fades only incoming pages and restores the reading position before the fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (animation.id === 'svedocs-page') {
        performance.mark('page-fade', { detail: { target: this.id, scroll: window.scrollY } });
      }
      return animation;
    };
  });
  const fades = () => page.evaluate(() => performance.getEntriesByName('page-fade')
    .map((entry) => (entry as PerformanceMark).detail as { target: string; scroll: number }));

  await page.goto('/docs/configuration');
  await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/configuration');
  expect(await fades()).toEqual([]);
  const next = page.locator('.sd-prev-next[data-direction="next"]');
  await next.scrollIntoViewIfNeeded();
  const previousScroll = await page.evaluate(() => scrollY);
  expect(previousScroll).toBeGreaterThan(500);
  await next.click();
  await expect.poll(fades).toEqual([{ target: 'content', scroll: 0 }]);
  await expect(page.locator('#content h1')).toBeInViewport();
  await page.goBack();
  await expect.poll(async () => (await fades()).length).toBe(2);
  expect(Math.abs((await fades())[1]!.scroll - previousScroll)).toBeLessThan(3);

  await page.locator('.sd-toc-link:visible').last().click();
  await expect(page).toHaveURL(/#/);
  expect(await fades()).toHaveLength(2);
  await expect(page.locator('html')).not.toHaveClass(/sd-restoring-scroll/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await next.click();
  await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/configuration/theme');
  expect(await fades()).toHaveLength(2);
});

for (const policy of ['hover', 'tap', 'save-data'] as const) {
  test(`preloads the visible next document according to ${policy} policy`, async ({ page }) => {
    test.skip(!process.env.SVEDOCS_E2E_PREVIEW, 'The production manifest identifies the page chunk.');
    const manifest = JSON.parse(await readFile('.svelte-kit/output/client/.vite/manifest.json', 'utf8'));
    const file = manifest['virtual:svedocs/page/content-docs-configuration-theme.js'].file as string;
    let requests = 0;
    page.on('request', (request) => { if (request.url().endsWith(file)) requests++; });
    if (policy === 'save-data') {
      await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    }
    await page.goto('/docs/configuration', { waitUntil: 'networkidle' });
    expect(requests).toBe(0);
    if (policy === 'tap') await page.locator('body').evaluate((body) => body.dataset.sveltekitPreloadData = 'tap');
    const next = page.locator('.sd-prev-next[data-direction="next"]');
    await next.scrollIntoViewIfNeeded();
    if (policy === 'hover') {
      await expect.poll(() => requests).toBe(1);
    } else {
      // Allow the intersection notification to run without moving the pointer over the link.
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      expect(requests).toBe(0);
    }
    await next.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/configuration/theme');
    expect(requests).toBe(1);
  });
}
