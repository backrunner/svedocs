// Serve two production static builds with identical content; pass their origins in order.
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const origins = process.argv.slice(2);
assert.equal(origins.length, 2, 'Pass the baseline and candidate origins');
const routes = ['/docs/configuration', '/docs/configuration/theme'];
const browser = await chromium.launch({ channel: 'chromium' });
const samples = [];

async function open(context, origin, path) {
  const page = await context.newPage();
  await page.goto(new URL(path + '/', origin).href, { waitUntil: 'networkidle' });
  await page.waitForFunction((path) => document.documentElement.dataset.svedocsRoute === path, path);
  return page;
}

async function measure(page, link, path, tap) {
  await page.evaluate((path) => {
    window.navigationSample = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Missing destination heading for ' + path)), 5000);
      document.addEventListener('click', () => {
        const start = performance.now();
        const root = document.documentElement;
        const observer = new MutationObserver(() => {
          if (root.dataset.svedocsRoute !== path) return;
          observer.disconnect();
          const body = document.querySelector('.sd-prose');
          const heading = document.querySelector('#content h1');
          if (!body?.firstElementChild || !heading) return;
          body.getBoundingClientRect();
          const layout = performance.now() - start;
          function frame() {
            const rect = heading.getBoundingClientRect();
            if (rect.top < 0 || rect.bottom > innerHeight) return requestAnimationFrame(frame);
            clearTimeout(timeout);
            resolve({ layoutMs: +layout.toFixed(1), headingFrameMs: +(performance.now() - start).toFixed(1) });
          }
          requestAnimationFrame(frame);
        });
        observer.observe(root, { attributes: true, attributeFilter: ['data-svedocs-route'] });
      }, { capture: true, once: true });
    });
  }, path);
  if (tap) await link.tap();
  else await link.evaluate((element) => element.click());
  return page.evaluate(() => window.navigationSample);
}

async function warmSidebar(build) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    const page = await open(context, origins[build], '/docs');
    for (let i = 0; i < 24; i++) {
      const path = routes[i % routes.length];
      const sample = await measure(page, page.locator(`.sd-sidebar a[href="${path}"]`).first(), path, false);
      if (i >= 4) samples.push({ build, scenario: 'warm-sidebar', path, ...sample });
      await delay(75);
    }
  } finally {
    await context.close();
  }
}

async function coldFooter(build) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference'
  });
  try {
    const page = await open(context, origins[build], routes[0]);
    // Inject a fixed delay only into new JS requests after the initial page has hydrated.
    await page.route('**/*.js', async (route) => { await delay(75); await route.continue(); });
    const next = page.locator('.sd-prev-next[data-direction="next"]');
    const path = await next.getAttribute('href');
    assert.equal(path, routes[1]);
    await next.scrollIntoViewIfNeeded();
    await delay(300);
    const sample = await measure(page, next, path, true);
    samples.push({ build, scenario: 'cold-footer-tap', path, ...sample });
  } finally {
    await context.close();
  }
}

try {
  for (const build of [0, 1, 1, 0, 1, 0, 0, 1]) {
    await warmSidebar(build);
    for (let i = 0; i < 3; i++) await coldFooter(build);
  }
  console.log(JSON.stringify({ browser: browser.version(), samples }, null, 2));
} finally {
  await browser.close();
}
