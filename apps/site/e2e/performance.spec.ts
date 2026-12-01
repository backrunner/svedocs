import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.skip(!process.env.SVEDOCS_E2E_PREVIEW, 'Performance assertions require a production build.');

for (const route of ['/docs', '/docs/zh/not-a-real-page']) {
  test(`loads local search only when opened on ${route}`, async ({ page }) => {
    const manifest = JSON.parse(await readFile('.svelte-kit/output/client/.vite/manifest.json', 'utf8')) as Record<string, { file: string; name?: string }>;
    const searchFiles = Object.entries(manifest).filter(([id, entry]) => id.startsWith('virtual:svedocs/search') || entry.name === 'local');
    const locale = route.includes('/zh') ? 'zh' : 'en';
    const fileId = (stage: string) => `virtual:svedocs/search-files/${stage}-${Buffer.from(locale).toString('base64url')}.js`;
    const requests: string[] = [];
    const errors: string[] = [];
    const workers: string[] = [];
    const requestedFiles = () => searchFiles.filter(([, { file }]) => requests.some((url) => url.endsWith(file))).map(([id]) => id);
    page.on('request', (request) => requests.push(request.url()));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('worker', (worker) => workers.push(worker.url()));
    await page.goto(route, { waitUntil: 'networkidle' });
    expect(requestedFiles()).toEqual([]);
    await page.locator('.sd-search-trigger').click();
    const first = page.getByRole('option').first();
    await expect(first).toBeVisible();
    expect(requestedFiles()).toEqual([fileId('preview')]);
    expect(workers).toHaveLength(0);
    const input = page.getByRole('combobox');
    await input.fill(locale === 'zh' ? '自定义页面' : 'Custom pages');
    const config = locale === 'zh' ? '/docs/zh/configuration' : '/docs/configuration';
    await expect(first).toHaveAttribute('href', `${config}/pages`);
    expect(requestedFiles().sort()).toEqual([fileId('preview'), fileId('records')].sort());
    expect(workers).toHaveLength(1);
    await input.fill(locale === 'zh'
      ? '文章周围那圈装饰和会动的网格能一起关掉吗？'
      : 'Can I get rid of the animated grid and corner marks around an article?');
    await expect(first).toHaveAttribute('href', config + '/theme#' + (locale === 'zh' ? '阅读样式' : 'reading-style'));
    await input.press('Escape');
    await page.locator('.sd-search-trigger').click();
    const heading = locale === 'zh' ? '本地搜索' : 'Local search';
    const destination = (locale === 'zh' ? '/docs/zh' : '/docs') + '/integrations/search-ai#' + (locale === 'zh' ? heading : 'local-search');
    await input.fill(heading);
    await expect(first).toHaveAttribute('href', destination);
    expect(workers).toHaveLength(1);
    await input.press('Enter');
    await expect.poll(() => decodeURI(new URL(page.url()).hash)).toBe(destination.slice(destination.indexOf('#')));
    await expect(page.locator('h2' + destination.slice(destination.indexOf('#')))).toBeInViewport();
    expect(requests.some((url) => url.includes('/api/search'))).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('keeps local search usable when worker creation fails', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class { constructor() { throw new Error('Worker disabled by host'); } } as unknown as typeof Worker;
  });
  await page.goto('/docs');
  await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs');
  await page.locator('.sd-search-trigger').click();
  const input = page.getByRole('combobox');
  const first = page.getByRole('option').first();
  await input.fill('Can I show a filename above a code example and draw attention to one particular line?');
  await expect(first).toHaveAttribute('href', '/docs/writing/content#code-blocks');
  await input.fill('configuration');
  await expect(first).toHaveAttribute('href', '/docs/configuration');
});
