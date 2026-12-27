import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test as base, expect } from '@playwright/test';

export { expect };

const GOLDEN_DIR = join(import.meta.dirname, 'golden');

// page з фіксованою мовою (uk) і перевіркою, що в консолі немає помилок.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      // браузер сам просить /favicon.ico, якого в теми немає
      if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text());
    });
    await page.addInitScript(() => localStorage.setItem('lego-locale', 'uk'));
    await use(page);
    expect(errors, 'помилки в консолі').toEqual([]);
  },
});

export const open = page => page.goto('/index.html');

// Селектор статичного хука розмітки конфігуратора: ref('W') → [data-ref="W"]
export const ref = name => `[data-ref="${name}"]`;

// Зображення, збереження, відкриття й мова — у випадаючому меню тулбара
export const openMenu = page => page.click(ref('menuToggle'));

// Вміст завантаженого файлу після кліку по кнопці меню
export async function download(page, selector) {
  await openMenu(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return { name: dl.suggestedFilename(), text: readFileSync(await dl.path(), 'utf8') };
}

// Порівняння з еталонним файлом у e2e/golden/. UPDATE_GOLDEN=1 — перезаписати еталон.
export function expectGolden(name, text) {
  const file = join(GOLDEN_DIR, name);
  if (process.env.UPDATE_GOLDEN) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return;
  }
  expect(text, `еталон ${name} (оновити: npm run test:e2e:golden)`).toBe(readFileSync(file, 'utf8'));
}

// Висота цоколя живе в попапі «Налаштування»: відкрити, перевірити, закрити без змін
export async function expectPlinth(page, height) {
  await page.click(ref('settings'));
  await expect(page.locator('[data-field="plinth"]')).toHaveValue(String(height));
  await page.keyboard.press('Escape');
  await expect(page.locator(ref('modal'))).toBeHidden();
}
