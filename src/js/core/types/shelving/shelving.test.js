import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { partsList, summary, describe as describeSections } from './parts.js';
import { annotations } from './annotations.js';
import { validateShelving } from './validate.js';
import { PRESETS } from './presets.js';
import { modelGeometry } from './geometry.js';
import { noEdges, expectGeometryMatchesParts } from '../../test-fixtures.js';
import { drawerRuns } from '../../common/sections.js';

// plinth: 60 — висота, під яку пораховані очікування (типова в пресетах інша)
const preset = (id, extra = {}) => ({
  version: 2,
  type: 'shelving',
  ...structuredClone(PRESETS[id].data),
  plinth: 60,
  ...extra,
});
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
    expect(panel(P, 'part.plinth')).toMatchObject([{ a: 1164, b: 51, q: 1 }]); // 60 - 8 - 1
    expect(panel(P, 'part.divider')).toMatchObject([{ a: 1704, b: 350, q: 2 }]); // 1800 - 18 - (60 + 18)
  });

  it('полиці втоплені на 4 мм від переднього краю', () => {
    // 3 секції × 3 полиці: середня — на мініфіксах, нижня й верхня — знімні, вужчі на 2 × 1
    expect(panel(P, 'part.shelf')).toMatchObject([{ a: 376, b: 346, q: 3 }]); // 350 - 4
    expect(panel(P, 'part.removableShelf')).toMatchObject([{ a: 374, b: 346, q: 6 }]);
  });

  it('задня стінка ДВП зі шурупами (прибирають її налаштування проєкту, core/common/back.js)', () => {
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
    expect(summary(s, L).map(r => r.label.key)).toEqual(['export.overall', 'export.plinth']);
  });

  it('підписи зон і підсвітка вибраної секції', () => {
    const A = annotations(s, L, { sel: 1 });
    expect(A.labels).toHaveLength(3);
    expect(A.highlight).toMatchObject({ x: 18 + 376 + 18, w: 376 });
  });
});

describe('стелаж із шухлядами', () => {
  const P = specOf(preset('drawers'));

  it('полиця між полицями й шухлядами, фасади з зазорами', () => {
    // секція (1200 - 2*18 - 18) / 2 = 573
    expect(panel(P, 'part.zoneShelf')).toMatchObject([{ a: 573, b: 396, q: 2 }]); // 400 - 4
    // (400 - 3 - 3 - 3) / 2 = 195,5 → 196 у специфікації (до мм); ширина 573 - 2*3
    expect(panel(P, 'part.drawerFront')).toMatchObject([{ a: 567, b: 196, q: 4 }]);
    expect(item(P, 'part.handle').q).toBe(4);
  });

  it('плита за зоною шухляд: на ширину секції й висоту зони (400 мм)', () =>
    expect(panel(P, 'part.drawerZoneBack')).toMatchObject([{ a: 400, b: 573, q: 2 }]));
});

describe('drawerRuns — ряди зон шухляд секції', () => {
  // стелаж 1000 × 1800 × 350, цоколь 60: простір секції від 60 + 18 = 78 до 1800 - 18 = 1782
  const runsOf = zones => {
    const s = preset('open', { W: 1000, sections: [{ width: 'auto', zones }] });
    return drawerRuns(computeLayout(s).secs[0]);
  };

  it('зони шухляд підряд (без полиці між ними) — один ряд', () =>
    // знизу дві зони по 300 → ряд 78…678
    expect(
      runsOf([
        { type: 'shelves', count: 2, height: 'auto' },
        { type: 'drawers', count: 2, height: 300 },
        { type: 'drawers', count: 2, height: 300 },
      ]),
    ).toEqual([{ top: 678, bottom: 78 }]));

  it('полиця між зонами шухляд — два ряди', () =>
    // зверху 300 від кришки (1782…1482), знизу 300 від дна (78…378), між ними полиці й порожня зона
    expect(
      runsOf([
        { type: 'drawers', count: 2, height: 300 },
        { type: 'empty', height: 'auto' },
        { type: 'drawers', count: 2, height: 300 },
      ]),
    ).toEqual([
      { top: 1782, bottom: 1482 },
      { top: 378, bottom: 78 },
    ]));

  it('без шухляд — без рядів', () => expect(runsOf([{ type: 'shelves', count: 3, height: 'auto' }])).toEqual([]));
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

  it('невідомі поля відкидаються (задня стінка — у settings.back, а не в полі back)', () => {
    const res = validateShelving(preset('open', { back: false, top: { mount: 'over' } }));
    expect(res.ok && 'back' in res.project).toBe(false);
    expect(res.ok && 'top' in res.project).toBe(false);
  });
});

it('типова висота цоколя в пресетах — 100', () => {
  Object.values(PRESETS).forEach(p => expect(p.data.plinth).toBe(100));
});

describe('двері на зони стелажа', () => {
  const withDoor = (over = {}) => {
    const s = preset('open');
    s.sections[0].zones[0].door = 'own';
    return { ...s, ...over };
  };

  it('без поля door нічого не змінюється', () => {
    const s = preset('open');
    expect(computeLayout(s).inD).toBe(s.D);
    expect(computeLayout(s).doors).toEqual([]);
  });

  it('двері в специфікації й моделі, наповнення відступає на 21 мм', () => {
    const s = withDoor();
    const L = computeLayout(s);
    expect(L.inD).toBe(s.D - 21);
    const P = partsList(s, L);
    expect(P.panels.some(p => p.key === 'part.door')).toBe(true);
    expect(P.panels.find(p => p.key === 'part.side').b).toBe(s.D - 21); // приховані боковини
    expectGeometryMatchesParts(modelGeometry(s, L), P);
  });

  it('видимі боковини — на всю глибину', () => {
    const s = withDoor({ hingedStyle: 'visible' });
    const P = partsList(s, computeLayout(s));
    expect(P.panels.find(p => p.key === 'part.side').b).toBe(s.D);
  });
});
