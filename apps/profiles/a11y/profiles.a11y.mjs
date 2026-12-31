import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HANDLES } from './fixtures.mjs';

/**
 * WCAG 2.1 A/AA on every page the profiles site serves, in every layout and
 * palette (spec §6.5). Serious and critical violations fail the run; minor and
 * moderate ones are reported but do not, so the gate stays about real barriers.
 */
// No /pricing: it is a 301 to the Desk home's plans section now (A4), checked
// as a redirect below. On this site wrangler dev can't serve a page as the
// app's host anyway, so the Desk home is covered through its copy at /desk.
const URLS = ['/', '/desk', '/privacy', '/terms', '/close-your-year-well', ...HANDLES.map((h) => `/${h}`)];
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
for (const path of ['/privacy', '/terms', '/close-your-year-well']) {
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
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.locator('.rotator-pause').count()).toBe(0);
    const items = page.locator('.rotator-item');
    expect(await items.count()).toBeGreaterThan(1);
    await expect(items.nth(0)).toBeVisible();
    await expect(items.nth(1)).toBeHidden();
  });

  // The hero ends one header-height above the bottom of the screen, so the
  // next section peeks out by as much as the header shows: it sits centred.
  test(`${path}: the hero fills the first view, with one header-height of the next section showing`, async ({ page }) => {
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
      const header = await page.locator('.site-top').boundingBox();
      if (!header) throw new Error(`no header on ${path}`);
      expect(size.height - (box.y + box.height), `space below the hero at ${size.width}x${size.height}`).toBeCloseTo(header.height, 0);
      // The main call to action, and the first line of the section after it.
      await expect(hero.locator('.cta-row .btn').first(), `cta at ${size.width}x${size.height}`).toBeInViewport();
      await expect(page.locator('.strip'), `next section at ${size.width}x${size.height}`).toBeInViewport();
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

  test(`${path}: the footer credits us as "by", not "Run by"`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    const footer = page.locator('.site-footer span').first();
    await expect(footer).toContainText('© Therapysts, by EDGD Media Digital Solutions Ltd');
    await expect(footer).not.toContainText('Run by');
  });
}

test('the Desk home holds the plans and a comparison table, and links to it in page', async ({ page }) => {
  await page.goto('/desk', { waitUntil: 'load' });
  await expect(page.locator('#pricing .plans .plan')).not.toHaveCount(0);

  const compare = page.locator('#compare');
  await expect(compare).toHaveCount(1);
  await expect(compare.locator('table')).toHaveCount(1);

  const columns = await page.locator('#compare thead th[scope="col"]').count();
  const planColumns = await page.locator('#pricing .plans .plan').count();
  expect(columns).toBe(planColumns + 1); // one feature column, one per plan
  const rows = page.locator('#compare tbody tr');
  const rowCount = await rows.count();
  expect(rowCount).toBeGreaterThan(6);
  for (let i = 0; i < rowCount; i += 1) {
    await expect(rows.nth(i).locator('th[scope="row"]')).toHaveCount(1);
    expect(await rows.nth(i).locator('td').count()).toBe(planColumns);
  }

  // A tick says "Included" and a dash says "Not included" to a screen reader.
  const named = await page.locator('#compare tbody .sr-only').allInnerTexts();
  expect(new Set(named)).toEqual(new Set(['Included', 'Not included']));
  const cells = await page.locator('#compare tbody td').count();
  expect(cells).toBe(rowCount * planColumns);

  // "Compare plans" is an in-page link, and there is no /pricing left on the page.
  await expect(page.locator('#pricing a[href="#compare"]')).toHaveCount(1);
  expect(await page.locator('a[href$="/pricing"]').count()).toBe(0);
});

test('the old /pricing answers a permanent redirect to the plans section', async ({ request }) => {
  const res = await request.get('/pricing', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  // Absolute, to the Desk home's plans section; the host comes from APP_URL, not this file.
  expect(res.headers().location).toMatch(/^https:\/\/[^/]+\/#pricing$/);
});

test('the free resource form starts unticked and leads to the PDF', async ({ page, request }) => {
  await page.goto('/close-your-year-well', { waitUntil: 'load' });
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(page.locator('main a[href$="/join"]')).toHaveCount(1);
  await page.getByLabel('Name').fill('Ada');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByRole('button', { name: 'Get the PDF' }).click();

  const link = page.getByRole('link', { name: 'Download the PDF' });
  await expect(link).toBeVisible();
  const pdf = await request.get(await link.getAttribute('href'));
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toContain('application/pdf');
});
