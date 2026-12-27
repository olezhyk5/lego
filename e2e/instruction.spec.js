import { readFile } from 'node:fs/promises';
import { test, expect, ref } from './fixtures.js';

test('інструкція PDF завантажується файлом', async ({ page }) => {
  await page.goto('/');
  const waiting = page.waitForEvent('download');
  await page.locator(ref('instruction')).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe('shafa-1800x2400x600-instrukciya.pdf');
  const file = await readFile(await download.path());
  expect(file.subarray(0, 5).toString()).toBe('%PDF-');
  // з малюнками кроків файл помітно більший за самий текст
  expect(file.length).toBeGreaterThan(100_000);
});
