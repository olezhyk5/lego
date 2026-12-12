import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { partsList, summary, describe as describeSections } from './parts.js';
import { modelGeometry } from './geometry.js';
import { annotations } from './annotations.js';
import { validateShelving } from './validate.js';
import { PRESETS } from './presets.js';
import { noEdges } from '../../test-fixtures.js';

const preset = (id, extra = {}) => ({ version: 2, type: 'shelving', ...structuredClone(PRESETS[id].data), ...extra });
const specOf = s => partsList(s, computeLayout(s));
const panel = (P, key) => noEdges(P.panels).filter(p => p.key === key);
const item = (P, key) => P.items.find(i => i.key === key);

describe('стелаж «Стелаж 3 секції» (1200 × 1800 × 350, цоколь 60)', () => {
  const s = preset('open');
  const L = computeLayout(s);
  const P = specOf(s);

  it('без помилок і попереджень', () => {
    expect(L.errs).toEqual([]);
    expect(L.warns).toEqual([]);
  });

  it('секції ділять ширину порівну', () => {
    // (1200 - 2*18 - 2*18) / 3
    expect(L.secs.map(c => c.w)).toEqual([376, 376, 376]);
  });

  it('корпус і перегородки на всю висоту', () => {
    expect(panel(P, 'part.side')).toEqual([{ key: 'part.side', mat: 'chipboard', a: 1792, b: 350, q: 2 }]); // 1800 - 8 (ніжки в торці)
    expect(panel(P, 'part.top')).toMatchObject([{ a: 1164, b: 350, q: 1 }]); // 1200 - 2*18
    expect(panel(P, 'part.bottom')).toMatchObject([{ a: 1164, b: 350, q: 1 }]);
    expect(panel(P, 'part.plinth')).toMatchObject([{ a: 1164, b: 52, q: 1 }]); // 60 - 8
    expect(panel(P, 'part.divider')).toMatchObject([{ a: 1704, b: 350, q: 2 }]); // 1800 - 18 - (60 + 18)
  });

  it('полиці на всю глибину мінус 20', () => {
    expect(panel(P, 'part.shelf')).toMatchObject([{ a: 376, b: 330, q: 9 }]); // 3 секції × 3
  });

  it('задня стінка ДВП зі шурупами — за замовчуванням', () => {
    expect(panel(P, 'part.back')).toMatchObject([{ mat: 'hardboard', a: 1738, b: 1196, q: 1 }]); // 1800 - 2 - 60; 1200 - 4
    expect(item(P, 'part.backScrew').q).toBe(47); // 2 × (1200 + 1800) / 130 = 46,2 → 47
    expect(item(P, 'part.sideFoot').q).toBe(4); // ширина < 1400: по 2 на боковину
  });

  it('опис і підсумок', () => {
    expect(describeSections(s, L)[0]).toEqual({
      key: 'describe.section',
      params: { n: 1, w: 376 },
      children: [{ key: 'describe.shelves', params: { cnt: 3, h: 1704 } }],
    });
    expect(summary(s, L).at(-1)).toEqual({
      label: { key: 'export.back' },
      value: { key: 'export.backHardboard' },
    });
  });

  it('підписи зон і підсвітка вибраної секції', () => {
    const A = annotations(s, L, { sel: 1 });
    expect(A.labels).toHaveLength(3);
    expect(A.highlight).toMatchObject({ x: 18 + 376 + 18, w: 376 });
  });
});

describe('стелаж без задньої стінки (back: false)', () => {
  const s = preset('open', { back: false });
  const L = computeLayout(s);
  const P = specOf(s);

  it('ні стінки, ні шурупів — ні в специфікації, ні в моделі', () => {
    expect(panel(P, 'part.back')).toEqual([]);
    expect(item(P, 'part.backScrew')).toBeUndefined();
    expect(modelGeometry(s, L).boxes.filter(b => b.key === 'part.back')).toEqual([]);
  });

  it('у підсумку — без задньої стінки', () => {
    expect(summary(s, L).at(-1).value).toEqual({ key: 'export.backNone' });
  });
});

describe('стелаж із шухлядами', () => {
  const P = specOf(preset('drawers'));

  it('полиця між полицями й шухлядами, фасади з зазорами', () => {
    // секція (1200 - 2*18 - 18) / 2 = 573
    expect(panel(P, 'part.zoneShelf')).toMatchObject([{ a: 573, b: 400, q: 2 }]);
    // (400 - 3 - 3 - 3) / 2 = 195,5 → 196 у специфікації (до мм); ширина 573 - 2*3
    expect(panel(P, 'part.drawerFront')).toMatchObject([{ a: 567, b: 196, q: 4 }]);
    expect(item(P, 'part.handle').q).toBe(4);
  });
});

describe('стелаж — перевірки й основа', () => {
  it('ширини секцій, що не сходяться, — помилка', () => {
    const s = preset('books');
    s.sections.forEach(c => (c.width = 300));
    // доступно 800 - 2*18 - 18 = 746
    expect(computeLayout(s).errs).toContainEqual({ key: 'check.widthsMismatch', params: { sum: 600, avail: 746 } });
  });

  it('на ніжках — ряди ніжок біля боковин і під перегородкою', () => {
    const L = computeLayout(preset('books', { base: 'legs', plinth: 100 }));
    expect(L.legs.length).toBeGreaterThanOrEqual(3);
    expect(L.warns).toEqual([]);
  });
});

describe('validateShelving', () => {
  it('пресети валідні', () => {
    Object.keys(PRESETS).forEach(id => expect(validateShelving(preset(id)).ok).toBe(true));
  });

  it('штанга — не вид зони стелажа', () => {
    const s = preset('open');
    s.sections[0].zones[0] = { type: 'rod', height: 'auto' };
    const res = validateShelving(s);
    expect(res.ok).toBe(false);
    expect(res.errors[0].path).toEqual(['sections', 0, 'zones', 0, 'type']);
  });

  it('back — лише boolean; невідомі поля відкидаються', () => {
    expect(validateShelving(preset('open', { back: 'no' })).errors[0].path).toEqual(['back']);
    const res = validateShelving(preset('open', { back: false, top: { mount: 'over' } }));
    expect(res.ok && res.project.back).toBe(false);
    expect(res.ok && 'top' in res.project).toBe(false);
  });
});
