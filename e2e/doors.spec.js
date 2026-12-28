import { test, expect, open, ref, download, expectGolden } from './fixtures.js';

const enable = async (page, section, fill) => {
  await page.click(ref('settings'));
  await page.click(`[data-settings-tab="${section}"]`);
  await fill();
  await page.click(ref('modalSubmit'));
};

test.beforeEach(async ({ page }) => open(page));

test('еталонні: розпашні двері й push-to-open', async ({ page }) => {
  await page.click('[data-preset="wardrobe.wardrobe"]');
  await enable(page, 'doors', () => page.check('[data-field="doors"][value="hinged"]'));

  // з ручками: двері, петлі з планками, ручки з гвинтами
  for (const text of ['Двері (фасад)', 'Монтажна планка петлі', 'Ручка', 'Гвинт ручки'])
    await expect(
      page
        .locator(ref('tI'))
        .or(page.locator(ref('tP')))
        .filter({ hasText: text }),
    ).not.toHaveCount(0);

  await enable(page, 'doors', () => page.selectOption('[data-field="openingType"]', 'push'));
  await expect(page.locator(ref('tI'))).toContainText('TIP-ON');
  await expect(page.locator(ref('tI'))).toContainText('без пружини');
  // двері без ручок, шухляди — з ними: лишаються довгі гвинти, дверних (M4 × 22) немає
  await expect(page.locator(ref('tI'))).toContainText('M4 × 40');
  await expect(page.locator(ref('tI'))).not.toContainText('M4 × 22');

  const json = await download(page, ref('saveJson'));
  expectGolden('wardrobe-doors-push.json', json.text);
});

test('пенал кухні: двері зони вимикаються в попапі зони', async ({ page }) => {
  await page.click('[data-preset="kitchen.full"]');
  const zone = page.locator('[data-module] [data-zone]:has([data-act="zSettings"])').first();
  await zone.locator('[data-act="zSettings"]').click();
  await page.selectOption('[data-field="zoneDoor"]', 'none');
  await page.click(ref('modalSubmit'));
  const json = await download(page, ref('saveJson'));
  const zones = JSON.parse(json.text).modules.flatMap(m => m.zones ?? []);
  expect(zones.filter(z => z.door === 'none')).toHaveLength(1);
});
