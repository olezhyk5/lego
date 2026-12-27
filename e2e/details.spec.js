import { test, expect, ref } from './fixtures.js';

test('вікно «Деталі»: креслення з отворами, без горизонтального скролу сторінки', async ({ page }) => {
  await page.goto('./');
  await page.locator(ref('details-open')).click();
  const sheet = page.locator(`${ref('detailsSheet')} [data-sheet="1"]`);
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('svg').first()).toBeVisible();
  await page.locator(`${ref('detailsList')} [data-part="2"]`).click();
  await expect(page.locator(`${ref('detailsSheet')} [data-sheet="2"]`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
