import { writeFileSync } from 'node:fs';
import { test, expect, open, ref, download, expectGolden, expectPlinth } from './fixtures.js';

// Очікування задані тут, а не імпортом з src: тест має ловити й випадкові зміни пресетів.
const PRESETS = {
  open: { W: 1200, H: 1800, D: 350, plinth: 100, sections: 3 },
  books: { W: 800, H: 2000, D: 300, plinth: 100, sections: 2 },
  drawers: { W: 1200, H: 1500, D: 400, plinth: 100, sections: 2 },
};

const preset = (page, key) => page.click(`[data-preset="shelving.${key}"]`);
const sections = page => page.locator('[data-section]');
const sec = (i, sel) => `[data-section="${i}"] ${sel}`;

test.beforeEach(async ({ page }) => open(page));

test('пресети стелажа заповнюють габарити й секції', async ({ page }) => {
  for (const [key, p] of Object.entries(PRESETS)) {
    await preset(page, key);
    for (const k of ['W', 'H', 'D']) await expect(page.locator(ref(k))).toHaveValue(String(p[k]));
    await expectPlinth(page, p.plinth);
    await expect(sections(page)).toHaveCount(p.sections);
    await expect(page.locator(`[data-preset="shelving.${key}"]`)).toHaveAttribute('aria-pressed', 'true');
    // розділу кришки шафи в налаштуваннях немає
    await page.click(ref('settings'));
    await expect(page.locator('[data-settings-tab="top"]')).toHaveCount(0);
    await page.locator('button[data-modal-close]').first().click();
  }
});

test('редагування: зони, секції, задня стінка в налаштуваннях', async ({ page }) => {
  await preset(page, 'open');
  await page.selectOption(sec(0, '[data-zone="0"] [data-field="zType"]'), 'drawers');
  await expect(page.locator(sec(0, '[data-zone="0"] [data-field="zCount"]'))).toHaveValue('3');
  await page.click(sec(0, '[data-act="zAdd"]'));
  await expect(page.locator(sec(0, '[data-zone]'))).toHaveCount(2);

  await page.click(ref('addSec'));
  await expect(sections(page)).toHaveCount(4);

  // ширина, що не вміщується, — помилка; повернули auto — зникла
  await page.fill(sec(1, '[data-field="secWidth"]'), '2000');
  await expect(page.locator('[data-msg="error"]')).toHaveCount(1);
  await page.fill(sec(1, '[data-field="secWidth"]'), '');
  await expect(page.locator('[data-msg="error"]')).toHaveCount(0);

  // задня стінка — у налаштуваннях проєкту: прибрали → у підсумку листів немає білої ДВП,
  // а зону шухляд ззаду закриває плита ДСП
  await expect(page.locator(ref('tS'))).toContainText('ДВП, білий');
  await expect(page.locator(ref('tP'))).not.toContainText('Задня плита зони шухляд');
  await page.click(ref('settings'));
  await page.click('[data-settings-tab="back"]');
  await expect(page.locator('[data-field="backEnabled"]')).toBeChecked();
  await page.uncheck('[data-field="backEnabled"]');
  await page.click(ref('modalSubmit'));
  await expect(page.locator(ref('tS'))).not.toContainText('ДВП, білий'); // ДВП дна шухляд лишається
  await expect(page.locator(ref('tP'))).toContainText('Задня плита зони шухляд');
  const json = await download(page, ref('saveJson'));
  expect(JSON.parse(json.text)).toMatchObject({
    type: 'shelving',
    settings: { back: { enabled: false, color: 'white' } },
  });
});

test('еталонні JSON стелажа', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'еталони перевіряємо в одному браузері');
  for (const [key, p] of Object.entries(PRESETS)) {
    await preset(page, key);
    const json = await download(page, ref('saveJson'));
    expect(json.name).toBe(`stelazh-${p.W}x${p.H}x${p.D}.json`);
    expectGolden(`shelving.${key}.json`, json.text);
  }
});

test('збереження й відкриття JSON стелажа', async ({ page }, info) => {
  await preset(page, 'books');
  await page.fill(ref('W'), '900');
  const json = await download(page, ref('saveJson'));
  expect(JSON.parse(json.text)).toMatchObject({ version: 2, type: 'shelving', W: 900 });
  const file = info.outputPath('shelving.json');
  writeFileSync(file, json.text);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.setInputFiles(ref('fileIn'), file);
  await expect(page.locator(ref('W'))).toHaveValue('900');
  await expect(sections(page)).toHaveCount(2);
  await expect(page.locator(ref('D'))).toHaveValue('300');
});

test('PNG стелажа', async ({ page }) => {
  await preset(page, 'drawers');
  const png = await download(page, ref('png'));
  expect(png.name).toBe('stelazh-1200x1500x400.png');
});

test('двері на зону: вмикаються шестернею, потрапляють у 3D і проєкт', async ({ page }, info) => {
  await preset(page, 'open');
  await expect(page.locator(ref('doorsToggle'))).toBeHidden();
  await page.click(sec(0, '[data-zone="0"] [data-act="zSettings"]'));
  await page.selectOption('[data-field="zoneDoor"]', 'own');
  await page.click(ref('modalSubmit'));
  await expect(page.locator(ref('doorsToggle'))).toBeVisible();

  const json = await download(page, ref('saveJson'));
  expect(JSON.parse(json.text).sections[0].zones[0].door).toBe('own');
  if (info.project.name === 'desktop') expectGolden('shelving.zone-door.json', json.text);
});
