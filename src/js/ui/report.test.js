// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { setupDom, createTestApp, ref } from './test-dom.js';
import { createReport } from './report.js';
import { projectReport } from '../core/export.js';
import { presetProject } from '../core/presets.js';
import { $$ } from '../utils/dom.js';

let renderReport;
beforeEach(() => {
  setupDom();
  renderReport = createReport(createTestApp()).render;
});

describe('renderReport', () => {
  it('таблиці плит, листів, фурнітури й опис для шафи', () => {
    const R = projectReport(presetProject('wardrobe.wardrobe'));
    renderReport(R);
    expect($$('[data-ref="tP"] tr')).toHaveLength(R.P.panels.length + 1); // + заголовок
    expect($$('[data-ref="tS"] tr')).toHaveLength(R.sheets.length + 1);
    expect($$('[data-ref="tE"] tr')).toHaveLength(R.edges.length + 1);
    expect($$('[data-ref="tC"] tr')).toHaveLength(R.cut.length + 1);
    expect($$('[data-ref="tP"] tr:first-child th')).toHaveLength(6); // + номер, колонки кромки й отворів
    expect($$('[data-ref="tI"] tr')).toHaveLength(R.P.items.length + 1);
    expect($$('[data-ref="desc"] li')).toHaveLength(3); // три секції
    expect(ref('descTitle').textContent).toBe('Опис секцій (зверху вниз)');
    expect($$('[data-msg]')).toHaveLength(0);
  });

  it('кромка плити — без назви типу, поки тип один', () => {
    const R = projectReport(presetProject('wardrobe.tumba'));
    const cells = () => $$('[data-ref="tP"] td:nth-child(5)').map(td => td.textContent);
    renderReport(R);
    expect(cells()[0]).toBe('1 × 692, 1 × 400'); // боковина: передній і верхній торці
    expect(cells().at(-1)).toBe('Без кромки'); // ДВП
    renderReport({ ...R, edges: [...R.edges, ...R.edges] });
    expect(cells()[0]).toBe('ПВХ 1 мм: 1 × 692, 1 × 400');
  });

  it('отвори: кількість на одну плиту, без отворів — тире', () => {
    const R = projectReport(presetProject('wardrobe.komod'));
    renderReport(R);
    const holes = $$('[data-ref="tP"] tr')
      .slice(1)
      .map(tr => [tr.querySelector('td:nth-child(2)')?.textContent, tr.querySelector('td:last-child').textContent]);
    expect(holes).toContainEqual(['Боковина шухляди', '6']); // 2 конфірмати × 2 стінки + 2 у дно (довжина 364)
    expect(holes).toContainEqual(['Передня стінка шухляди', '10']); // 4 конфірмати + 4 шурупи фасаду + 2 гвинти ручки
    expect(holes).toContainEqual(['Дно шухляди', '8']); // 2 конфірмати × 2 торці + 2 фіксатори × 2 шурупи
    expect(holes).toContainEqual(['Задня стінка шухляди', '6']); // 4 конфірмати + 2 під гачки напрямних
    // кришка й дно на мініфіксах: по 2 мініфікси + 2 шканти на стик; у боковині — 2 × 4 отворів + 2 під ніжки + 2 шканти цоколя,
    // і по 3 шурупи напрямної на кожну з 4 шухляд
    expect(holes[0]).toEqual(['Боковина', '24']);
    expect(holes).toContainEqual(['Цоколь', '4']); // по 2 шканти в кожному торці
  });

  it('повідомлення з data-msg і заголовок опису кухні', () => {
    const s = presetProject('kitchen.line240');
    s.modules[0].width = 100; // вузький модуль — помилка
    renderReport(projectReport(s));
    expect($$('[data-msg="error"]')).toHaveLength(1);
    expect(ref('descTitle').textContent).toBe('Опис модулів (зліва направо)');
  });

  it('без фурнітури — рядок-заглушка', () => {
    const R = projectReport(presetProject('wardrobe.tumba'));
    renderReport({ ...R, P: { ...R.P, items: [] } }); // у шафи завжди є ніжки боковин
    expect($$('[data-ref="tI"] tr')).toHaveLength(1);
  });
});
