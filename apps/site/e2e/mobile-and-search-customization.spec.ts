import { expect, test } from '@playwright/test';

test.describe('mobile dropdown animations', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('animates mobile topbar menu expand and collapse with customizable tokens and keyframes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/docs/reference/cli');
    await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/reference/cli');

    const menuButton = page.locator('.sd-menu-button');
    const menu = page.locator('.sd-topbar-menu');
    await expect(menu).toHaveAttribute('data-state', 'closed');
    await expect(menu).toHaveCSS('display', 'none');
    await expect(page.locator('.sd-mobile-docnav')).toHaveCount(0);

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toHaveAttribute('data-state', 'open');
    await expect(menu).toHaveCSS('display', 'grid');
    await expect(page.locator('.sd-mobile-docnav a[aria-current="page"]')).toBeInViewport({ ratio: 1 });
    await expect.poll(() => menu.evaluate((node) => node.getAnimations().length)).toBe(0);

    await page.addStyleTag({
      content: `
        :root { --sd-mobile-menu-close-duration: 240ms; }
        @keyframes e2e-menu-close {
          from { opacity: 1; transform: translateY(0); }
          to { opacity: 0; transform: translateY(-10px); }
        }
        .sd-topbar-menu[data-state="closing"] {
          animation: e2e-menu-close 260ms ease both;
        }
      `
    });

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toHaveAttribute('data-state', 'closing');
    await expect(menu).toHaveCSS('display', 'grid');
    await expect(menu).toHaveAttribute('data-state', 'closed');
    await expect(menu).toHaveCSS('display', 'none');

    // Reopening mid-collapse cleanly cancels closing and returns to open.
    await menuButton.click();
    await expect(menu).toHaveAttribute('data-state', 'open');
    await expect.poll(() => menu.evaluate((node) => node.getAnimations().length)).toBe(0);
    await menuButton.click();
    await expect(menu).toHaveAttribute('data-state', 'closing');
    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toHaveAttribute('data-state', 'open');
    await expect(menu).toHaveCSS('display', 'grid');
    await expect.poll(() => menu.evaluate((node) => node.getAnimations().length)).toBe(0);
    await expect(menu).toHaveCSS('opacity', '1');

    // Reduced motion closes immediately without waiting on exit animations.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await menuButton.click();
    await expect(menu).toHaveAttribute('data-state', 'closed');
    await expect(menu).toHaveCSS('display', 'none');
  });

  test('animates mobile table of contents expand and collapse while preserving anchor navigation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/docs/zh/configuration');
    await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/zh/configuration');

    await page.addStyleTag({
      content: `
        :root {
          --sd-mobile-toc-duration: 180ms;
          --sd-mobile-toc-close-duration: 240ms;
        }
      `
    });

    const toc = page.locator('.sd-mobile-toc');
    const summary = toc.locator('summary');
    await expect(toc).toHaveAttribute('data-state', 'closed');
    await expect(toc).not.toHaveAttribute('open', '');

    await summary.click();
    await expect(toc).toHaveAttribute('open', '');
    await expect(toc).toHaveAttribute('data-state', 'open');
    await expect(toc.getByRole('link', { name: '主题', exact: true })).toBeVisible();
    await expect.poll(() => toc.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);

    await summary.click();
    await expect(toc).toHaveAttribute('data-state', 'closing');
    await expect(toc).toHaveAttribute('open', '');
    await expect(toc).toHaveAttribute('data-state', 'closed');
    await expect(toc).not.toHaveAttribute('open', '');

    // Clicking an anchor link closes immediately and reveals the target heading.
    await summary.click();
    await expect(toc).toHaveAttribute('data-state', 'open');
    await toc.getByRole('link', { name: '主题', exact: true }).click();
    await expect(page).toHaveURL(/#%E4%B8%BB%E9%A2%98$/);
    await expect(toc).toHaveAttribute('data-state', 'closed');
    await expect(toc).not.toHaveAttribute('open', '');
    await expect(page.getByRole('heading', { name: '主题 链接到此章节', exact: true })).toBeInViewport();
  });
});

test('supports CSS customization of search popup position, radius, and top-layer motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/docs/configuration');
  await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/configuration');

  await page.addStyleTag({
    content: `
      :root {
        --sd-search-top: 96px;
        --sd-search-transform: translateX(-50%);
        --sd-search-radius: 14px;
        --sd-search-close-duration: 220ms;
      }
    `
  });

  const trigger = page.locator('.sd-search-trigger');
  const dialog = page.locator('.sd-search-dialog');

  await trigger.click();
  await expect(dialog).toHaveAttribute('data-state', 'open');
  await expect(page.getByRole('combobox')).toBeFocused();
  await expect(dialog).toHaveCSS('border-top-left-radius', '14px');
  await expect.poll(async () => Math.round((await dialog.boundingBox())?.y ?? -1)).toBeGreaterThanOrEqual(94);
  await expect.poll(async () => Math.round((await dialog.boundingBox())?.y ?? -1)).toBeLessThanOrEqual(98);

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(dialog).toHaveAttribute('data-state', 'closing');
  await expect(dialog).toHaveCSS('pointer-events', 'none');
  await expect(dialog).toHaveCount(0);

  // Reopening mid-close restores modal state without losing the dialog.
  await trigger.click();
  await expect(dialog).toHaveAttribute('data-state', 'open');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveAttribute('data-state', 'closing');
  await trigger.click();
  await expect(dialog).toHaveAttribute('data-state', 'open');
  await expect.poll(() => dialog.evaluate((node) => node.matches(':modal'))).toBe(true);
  await expect(page.getByRole('combobox')).toBeFocused();
});

test.describe('custom SearchPopup component override', () => {
  test.skip(!process.env.SVEDOCS_E2E_SEARCH_POPUP, 'Requires the custom SearchPopup fixture');

  for (const mobile of [false, true]) {
    test(`replaces only SearchPopup with custom slots and framed=false on ${mobile ? 'mobile' : 'desktop'}`, async ({ page }) => {
      await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 });
      await page.goto('/docs/configuration');
      await expect(page.locator('html')).toHaveAttribute('data-svedocs-route', '/docs/configuration');

      const trigger = page.locator(mobile ? '.sd-mobile-search-button' : '.sd-search-trigger');
      await trigger.click();

      const popup = page.locator('.custom-search-popup');
      await expect(popup).toBeVisible();
      await expect(popup).toHaveAttribute('data-sd-frame', 'none');
      await expect(popup).toHaveCSS('border-top-width', '0px');
      await expect(popup.getByTestId('custom-search-banner')).toHaveText('Recommended pages');
      await expect(popup.locator('[data-custom-result]').first()).toBeVisible();
      await expect(popup.getByTestId('custom-search-footer')).toBeVisible();

      await page.getByRole('combobox').fill('theme');
      await expect(popup.getByTestId('custom-search-banner')).toContainText('Searching for “theme”');
      await page.getByRole('combobox').press('Escape');
      await expect(popup).toHaveCount(0);
      await expect(trigger).toBeFocused();

      await page.keyboard.press('Control+k');
      await expect(popup).toBeVisible();
      await page.getByRole('combobox').fill('theme');
      await expect(popup.locator('[data-custom-result]').first()).toBeVisible();
      await page.getByRole('combobox').press('Enter');
      await expect(page).toHaveURL(/configuration\/theme/);
    });
  }
});
