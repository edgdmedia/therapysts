import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HANDLES } from './fixtures.mjs';

/**
 * WCAG 2.1 A/AA on every page the profiles site serves, in every layout and
 * palette (spec §6.5). Serious and critical violations fail the run; minor and
 * moderate ones are reported but do not, so the gate stays about real barriers.
 */
// No /pricing: on this site it only redirects to the Desk's pricing in
// production, and wrangler dev can't serve a page as the app's host. The Desk
// home is covered through its copy here at /desk (the same DeskHome).
const URLS = ['/', '/desk', '/privacy', '/terms', ...HANDLES.map((h) => `/${h}`)];
const BLOCKING = new Set(['serious', 'critical']);

for (const path of URLS) {
  test(`no serious or critical accessibility violations on ${path}`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status(), `${path} should render`).toBe(200);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const blocking = results.violations.filter((v) => BLOCKING.has(v.impact ?? ''));
    for (const v of results.violations) {
      console.log(`[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s)) — ${v.helpUrl}`);
    }
    expect(
      blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`),
      `serious/critical violations on ${path}`,
    ).toEqual([]);
  });
}

// WCAG 1.4.10 reflow: no sideways scrolling on a phone. The privacy policy's
// tables once made its page 560px wide at 390px.
for (const path of ['/privacy', '/terms']) {
  test(`${path} fits a phone screen without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path, { waitUntil: 'load' });
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `${path} is wider than the screen`).toBeLessThanOrEqual(clientWidth);
  });
}

/* ── The 1 Dec 2026 design adjustments, on the pages as they are served ─────
   These are about markup a unit test can't see (does the list actually render
   as a list, does the comparison table have its headers), so they run here,
   against the built Worker, not against a copy of the component source. */

const HOMES = ['/', '/desk'];

for (const path of HOMES) {
  test(`${path}: the hero's headline rotates without a pause control and rests on one line when motion is reduced`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'load' });
    expect(await page.locator('.rotator-pause').count()).toBe(0);
    expect(await page.getByText('Pause headlines').count()).toBe(0);
    const items = page.locator('.rotator-item');
    expect(await items.count()).toBeGreaterThan(1);
    await expect(items.nth(0)).toBeVisible();
    await expect(items.nth(1)).toBeHidden();
  });

  test(`${path}: the hero fits a laptop and a phone with the next section showing`, async ({ page }) => {
    for (const size of [
      { width: 1366, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto(path, { waitUntil: 'load' });
      const hero = page.locator('.home-hero');
      await expect(hero, `hero at ${size.width}x${size.height}`).toBeInViewport();
      const box = await hero.boundingBox();
      if (!box) throw new Error(`no hero at ${size.width}x${size.height} on ${path}`);
      expect(box.height, `hero height at ${size.width}x${size.height}`).toBeLessThanOrEqual(size.height * 0.7);
      // The main call to action, and the first line of the section after it.
      await expect(hero.locator('.cta-row .btn').first(), `cta at ${size.width}x${size.height}`).toBeInViewport();
      await expect(page.locator('.strip h2'), `next heading at ${size.width}x${size.height}`).toBeInViewport();
    }
  });

  test(`${path}: its run-on facts are a real list with a marker on every item`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    const list = page.locator('.strip-list');
    await expect(list).toHaveCount(1);
    expect(await list.evaluate((el) => el.tagName)).toBe('UL');
    const items = list.locator('li');
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < count; i += 1) {
      const item = items.nth(i);
      expect(await item.evaluate((el) => el.querySelector('svg') !== null), `marker on item ${i}`).toBe(true);
      expect((await item.innerText()).trim().length, `text on item ${i}`).toBeGreaterThan(0);
    }
  });
}
