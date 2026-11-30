import { describe, it, expect } from 'vitest';
import { exportRows, toCsv, fileBase, panelSize, projectReport } from './export.js';
import { presetProject, PLINTH } from './test-fixtures.js';
import { createProject } from './project-format.js';
import { PRESETS } from './types/wardrobe/presets.js';
import { clone } from '../utils/helpers.js';

describe('exportRows', () => {
  const rows = exportRows(presetProject('wardrobe', PLINTH));

  it('починається з габаритів', () => {
    expect(rows[0]).toEqual(['Габарит (Ш × В × Г), мм', '1800 × 2400 × 600', '']);
    expect(rows[1]).toEqual(['Цоколь, мм', 80, '']);
  });

  it('кришка: за замовчуванням — між боковинами, одинарна', () => {
    expect(rows[2]).toEqual(['Кришка', 'Між боковинами', '']);
  });

  it('кришка: над боковинами, потовщена', () => {
    const r = exportRows({ ...presetProject('wardrobe', PLINTH), top: { mount: 'over', double: true } });
    expect(r[2]).toEqual(['Кришка', 'Над боковинами, потовщена (2 плити)', '']);
    // деталі відповідають налаштуванню (розрахунок — див. parts.test.js)
    expect(r).toContainEqual(['Кришка', '1800 × 600', 2, 'ПВХ 1 мм: 2 × 1800, 2 × 600']);
    expect(r).toContainEqual(['Боковина', '2356 × 600', 2, 'ПВХ 1 мм: 1 × 2356, 2 × 600']); // 2400 - 2*18 - 8; без заднього торця
  });

  it('кришка: виступи у рядку кришки', () => {
    const r = exportRows({
      ...presetProject('wardrobe', PLINTH),
      top: { mount: 'over', overhang: { back: 0, front: 20, left: 0, right: 0 } },
    });
    expect(r[2]).toEqual(['Кришка', 'Над боковинами; виступи: ззаду 0, спереду 20, зліва 0, справа 0 мм', '']);
    expect(r).toContainEqual(['Кришка', '1800 × 620', 1, 'ПВХ 1 мм: 2 × 1800, 2 × 620']); // 600 + 20
  });

  it('містить перекладені деталі та опис', () => {
    expect(rows).toContainEqual(['Деталь', 'Розмір, мм', 'К-сть', 'Кромка']);
    expect(rows).toContainEqual(['Боковина', '2392 × 600', 2, 'ПВХ 1 мм: 1 × 2392, 2 × 600']); // 2400 - 8 (ніжки в торці)
    expect(rows).toContainEqual(['Ніжка в торець боковини', 'М6, регульована, 25 мм, з муфтою', 6]);
    expect(rows).toContainEqual(['Напрямні (пара)', '550 мм', 3]);
  });

  // площа листа: 2800 * 2070 = 5 796 000 мм² ≈ 5,80 м²
  it('містить площу й кількість листів (числа — див. parts.test.js)', () => {
    expect(rows).toContainEqual(['Матеріал', 'Площа, м²', 'Листів']);
    expect(rows).toContainEqual(['ДСП, лист 2800 × 2070 (5,80 м²)', '11,64', 3]);
    expect(rows).toContainEqual(['ДВП, лист 2800 × 2070 (5,80 м²)', '5,11', 1]);
    expect(rows.at(-1)).toEqual(['Секція 3 (564 мм): порожньо 400 → штанга, висота 1866']);
  });
});

describe('exportRows — кромка', () => {
  const rows = exportRows(createProject('wardrobe', clone(PRESETS.tumba.data)));

  it('плита без кромки (ДВП)', () => {
    // тумба без цоколя: від низу дна на ніжках у торці (8) до верху мінус 2 — 700 - 2 - 8 = 690
    expect(rows).toContainEqual(['Задня стінка (ДВП)', '690 × 596', 1, 'Без кромки']);
  });

  // Тумба: 10 616 мм кромки (розрахунок — core/types/wardrobe/parts.test.js)
  it('підсумок погонних метрів за типами', () => {
    expect(rows).toContainEqual(['Кромка', 'Довжина, м']);
    expect(rows).toContainEqual(['ПВХ 1 мм', '10,62']);
  });
});

describe('toCsv', () => {
  it('BOM, роздільник «;», CRLF, лапки екрануються', () => {
    expect(toCsv([['a"b', null, 3], []])).toBe('﻿"a""b";"";"3"\r\n');
  });
});

describe('імена та розміри', () => {
  it('fileBase', () => expect(fileBase(presetProject('wardrobe', PLINTH))).toBe('shafa-1800x2400x600'));
  it('panelSize', () => expect(panelSize({ a: 2400, b: 600 })).toBe('2400 × 600'));
});

describe('projectReport — виробничі попередження', () => {
  it('задня стінка ширша за лист ДВП: W 2500, H 2400', () => {
    // задня стінка (2400 - 2 - 80) × (2500 - 4) = 2318 × 2496; лист 2800 × 2070: 2496 > 2070 і 2318 > 2070
    const R = projectReport({ ...presetProject('wardrobe', PLINTH), W: 2500 });
    expect(R.warns).toContainEqual(
      expect.objectContaining({ key: 'check.panelTooBig', params: expect.objectContaining({ a: 2318, b: 2496 }) }),
    );
  });

  it('боковина вища за робочу площу ДСП: H 2800 > 2780', () => {
    const R = projectReport({ ...presetProject('penal', PLINTH), H: 2800 });
    expect(R.warns).toContainEqual(
      expect.objectContaining({
        key: 'check.panelTooBig',
        params: expect.objectContaining({ part: { key: 'part.side' } }),
      }),
    );
  });

  it('errs і warns типу теж у звіті', () => {
    const R = projectReport({ ...presetProject('wardrobe', PLINTH), W: 200 });
    expect(R.errs.map(e => e.key)).toContain('check.tooSmall');
  });
});
