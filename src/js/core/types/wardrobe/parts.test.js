import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { partsList, summary, describe as describeSections } from './parts.js';
import { sheetTotals } from '../../common/sheets.js';
import { edgeTotals } from '../../common/edges.js';
import { MATERIALS } from '../../../config/materials.js';
import { sideRunner, preset, PLINTH, project, noEdges } from '../../test-fixtures.js';

const specOf = s => partsList(sideRunner(s), computeLayout(sideRunner(s)));
const panel = (P, key, a, b) => noEdges(P.panels).find(p => p.key === key && p.a === a && p.b === b);

describe('partsList — пресет «Шафа 3 секції» на цоколі', () => {
  const P = specOf(preset('wardrobe', PLINTH));

  it('корпус', () => {
    expect(panel(P, 'part.side', 2392, 600).q).toBe(2); // 2400 - 8: боковини на ніжках у торці
    expect(panel(P, 'part.top', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.bottom', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.plinth', 1764, 71).q).toBe(1); // 80 - 8 - 1
    expect(panel(P, 'part.divider', 2284, 600).q).toBe(2);
    expect(panel(P, 'part.back', 2318, 1796).q).toBe(1); // 2400 - 2 - 80
  });

  it('групує однакові деталі й сумує кількість', () => {
    // полиці втоплені на 4 мм: 600 - 4 = 596
    expect(panel(P, 'part.zoneShelf', 564, 596).q).toBe(3); // 2 у секції 1 + 1 у секції 3
    expect(panel(P, 'part.zoneShelf', 600, 596).q).toBe(2); // секція 2: під порожньою зоною й над шухлядами
    expect(panel(P, 'part.shelf', 600, 596).q).toBe(1); // з трьох полиць зони — середня
    expect(panel(P, 'part.removableShelf', 598, 596).q).toBe(2); // нижня й верхня: 600 - 2 × 1
  });

  it('фасади шухляд — окремі плити ДСП', () => {
    // секція 2: 600 мм, зона шухляд 600 мм ×3; ширина 600 - 2*3 = 594, висота (600 - 4*3) / 3 = 196
    expect(panel(P, 'part.drawerFront', 594, 196)).toMatchObject({
      key: 'part.drawerFront',
      mat: 'chipboard',
      a: 594,
      b: 196,
      q: 3,
    });
    // 4 отвори під шурупи до передньої стінки корпусу (координати — core/common/drawer-holes.test.js)
    expect(panel(P, 'part.drawerFront', 594, 196).holes).toHaveLength(4);
  });

  it('плита за зоною шухляд (лишається лише без задньої стінки — core/common/back.js)', () => {
    // секція 2: ширина 600, зона шухляд 600 мм від дна до полиці над нею; кромки немає — торці закриті
    expect(P.panels.filter(p => p.key === 'part.drawerZoneBack')).toEqual([
      {
        key: 'part.drawerZoneBack',
        mat: 'chipboard',
        a: 600,
        b: 600,
        q: 1,
        edges: { a1: null, a2: null, b1: null, b2: null },
      },
    ]);
  });

  it('фурнітура та блоки', () => {
    expect(P.items).toEqual([
      { key: 'part.rod', size: { key: 'itemSize.rod', params: { w: 556 } }, q: 3, color: 'chrome' }, // 564 - 8
      { key: 'part.rodHolder', size: { key: 'itemSize.rodHolder' }, q: 6, color: 'chrome' }, // 2 на штангу × 3
      { key: 'part.rodScrew', size: { key: 'itemSize.rodScrew' }, q: 18 }, // 3 на тримач × 6
      { key: 'part.shelfSupport', size: { key: 'itemSize.shelfSupport' }, q: 8 }, // 2 знімні полиці × 4
      { key: 'part.runner', size: { key: 'itemSize.runner', params: { l: 550 } }, q: 3 }, // пара на шухляду
      { key: 'part.runnerScrew', size: { key: 'itemSize.runnerScrew' }, q: 30 }, // (3 у корпус + 2 у боковину) × 2 × 3
      { key: 'part.drawerConfirmat', size: { key: 'itemSize.drawerConfirmat' }, q: 24 }, // стінки 156 ≤ 200: 4 кути × 2 × 3
      // дно 574 × 550: 2 × (574 + 550) / 100 = 22,48 → 23 на шухляду × 3
      { key: 'part.drawerBottomScrew', size: { key: 'itemSize.drawerBottomScrew' }, q: 69 },
      { key: 'part.drawerFrontScrew', size: { key: 'itemSize.drawerFrontScrew' }, q: 12 }, // 4 на фасад × 3
      { key: 'part.handle', size: { key: 'itemSize.handle' }, q: 3 }, // по ручці на фасад
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 6 }, // W 1800 ≥ 1400 → по 3 на боковину
      { key: 'part.backScrew', size: { key: 'itemSize.backScrew' }, q: 65 }, // 2 × (1800 + 2400) / 130 = 64,6 → 65
    ]);
  });

  it('специфікація машиночитна: лише ключі та числа', () => {
    P.panels.forEach(p => {
      expect(p.key).toMatch(/^part\./);
      expect(Object.keys(MATERIALS)).toContain(p.mat);
      expect([p.a, p.b, p.q].every(Number.isInteger)).toBe(true);
    });
  });
});

describe('partsList — кришка над боковинами', () => {
  const P = specOf({ ...preset('wardrobe', PLINTH), top: { mount: 'over' } });

  it('боковини коротші на товщину кришки, кришка на всю ширину', () => {
    expect(panel(P, 'part.side', 2374, 600).q).toBe(2); // 2400 - 18 - 8
    expect(panel(P, 'part.top', 1800, 600).q).toBe(1); // W
    expect(P.panels.some(p => p.key === 'part.side' && p.a === 2400)).toBe(false);
  });

  it('решта корпусу не змінюється', () => {
    expect(panel(P, 'part.bottom', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.divider', 2284, 600).q).toBe(2);
    expect(panel(P, 'part.back', 2318, 1796).q).toBe(1); // 2400 - 2 - 80
  });
});

describe('partsList — виступи кришки', () => {
  it('кришка більша на виступи, задня стінка закінчується під кришкою', () => {
    const P = specOf({
      ...preset('wardrobe', PLINTH),
      top: { mount: 'over', overhang: { back: 10, front: 20, left: 30, right: 40 } },
    });
    expect(panel(P, 'part.top', 1870, 630).q).toBe(1); // 1800 + 30 + 40; 600 + 10 + 20
    expect(panel(P, 'part.back', 2300, 1796).q).toBe(1); // 2400 - 18 - 2 - 80
    expect(panel(P, 'part.side', 2374, 600).q).toBe(2); // 2400 - 18 - 8
  });

  it('без виступу ззаду задня стінка як без виступів', () => {
    const P = specOf({ ...preset('wardrobe', PLINTH), top: { mount: 'over', overhang: { front: 20 } } });
    expect(panel(P, 'part.top', 1800, 620).q).toBe(1); // 600 + 20
    expect(panel(P, 'part.back', 2318, 1796).q).toBe(1); // 2400 - 2 - 80
  });
});

describe('partsList — потовщена кришка', () => {
  it('між боковинами: дві плити кришки, перегородки коротші на 18', () => {
    const P = specOf({ ...preset('wardrobe', PLINTH), top: { mount: 'between', double: true } });
    expect(panel(P, 'part.top', 1764, 600).q).toBe(2);
    expect(panel(P, 'part.side', 2392, 600).q).toBe(2); // 2400 - 8
    expect(panel(P, 'part.divider', 2266, 600).q).toBe(2); // 2400 - 80 - 18 - 2*18
  });

  it('над боковинами: дві плити на всю ширину, боковини 2400 - 2*18', () => {
    const P = specOf({ ...preset('wardrobe', PLINTH), top: { mount: 'over', double: true } });
    expect(panel(P, 'part.top', 1800, 600).q).toBe(2);
    expect(panel(P, 'part.side', 2356, 600).q).toBe(2); // 2400 - 2*18 - 8
  });
});

describe('partsList — умовні деталі', () => {
  it('без цоколя немає деталі «Цоколь»', () => {
    expect(specOf(preset('tumba')).panels.some(p => p.key === 'part.plinth')).toBe(false);
  });

  it('одна секція — без перегородок', () => {
    expect(specOf(preset('komod')).panels.some(p => p.key === 'part.divider')).toBe(false);
  });

  it('без шухляд немає фасадів шухляд', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'shelves', count: 2, height: 'auto' }] }]);
    expect(specOf(s).panels.some(p => p.key === 'part.drawerFront')).toBe(false);
  });

  it('без штанг і шухляд у фурнітурі лише полицетримачі, ніжки боковин і шурупи задньої стінки', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'shelves', count: 2, height: 'auto' }] }]);
    // W 1000 < 1400 → по 2 на боковину
    expect(specOf(s).items).toEqual([
      { key: 'part.shelfSupport', size: { key: 'itemSize.shelfSupport' }, q: 4 }, // 1 знімна з 2 полиць
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 4 },
      { key: 'part.backScrew', size: { key: 'itemSize.backScrew' }, q: 47 }, // 2 × (1000 + 2000) / 130 = 46,2 → 47
    ]);
  });
});

describe('кромка — пресет «Тумба»', () => {
  // 600 × 700 × 400, без цоколя: боковина 692 × 400 ×2 (700 - 8 на ніжки), кришка й дно 564 × 400, полиця 564 × 380 і знімна 562 × 380, ДВП.
  // боковини — спереду й зверху: 2 × (692 + 400) = 2184; кришка, дно й полиця — спереду: 3 × 564, знімна полиця — 562; разом 2254;
  // задня стінка (ДВП) — 0. Разом 4438 мм = 4,44 м.
  const P = specOf(preset('tumba'));

  it('погонні метри ПВХ 1 мм', () => expect(edgeTotals(P.panels)).toEqual([{ edge: 'pvc1', length: 4.44 }]));

  it('боковина — без заднього й нижнього торців, ДВП — без кромки', () => {
    expect(P.panels.find(p => p.key === 'part.side').edges).toEqual({ a1: 'pvc1', a2: null, b1: 'pvc1', b2: null });
    expect(P.panels.find(p => p.key === 'part.back').edges).toEqual({ a1: null, a2: null, b1: null, b2: null });
  });
});

describe('sheetTotals', () => {
  it('пресет «Шафа 3 секції»: площа й листи по матеріалах', () => {
    const P = specOf(preset('wardrobe', PLINTH));
    // ДСП, мм²: боковини 2392*600*2 = 2 870 400; кришка + дно 1764*600*2 = 2 116 800;
    // цоколь 1764*71 = 125 244 (80 - 8 - 1); перегородки 2284*600*2 = 2 740 800;
    // полиці між зонами 564*596*3 + 600*596*2 = 1 723 632; полиці 600*596*3 = 1 072 800;
    // фасади шухляд 594*196*3 = 349 272; корпуси шухляд: боковини 550*156*6 = 514 800, стінки 538*156*6 = 503 568;
    // плита за шухлядами 600*600 = 360 000 (специфікація типу, до налаштувань задньої стінки)
    // разом за переліком 12 377 316, мінус зазори знімних полиць (≈ 3 576) ≈ 12.37 м²; лист 2800*2070 = 5 796 000 → 2.14 → 3 листи
    // ДВП: задня стінка 2318*1796 = 4 163 128 + дна шухляд 574*550*3 = 947 100 → 5 110 228 мм² ≈ 5.11 м² → 1 лист
    expect(sheetTotals(P.panels)).toEqual([
      { mat: 'chipboard', area: 12.37, sheet: { a: 2800, b: 2070 }, sheets: 3 },
      { mat: 'hardboard', area: 5.11, sheet: { a: 2800, b: 2070 }, sheets: 1 },
    ]);
  });

  it('площа рівно на лист — один лист, без зайвого', () => {
    expect(sheetTotals([{ key: 'part.side', mat: 'chipboard', a: 2800, b: 2070, q: 1 }])[0].sheets).toBe(1);
    expect(
      sheetTotals([
        { key: 'part.side', mat: 'chipboard', a: 2800, b: 2070, q: 1 },
        { key: 'part.shelf', mat: 'chipboard', a: 1, b: 1, q: 1 },
      ])[0].sheets,
    ).toBe(2);
  });

  it('матеріали без деталей не потрапляють у підсумок', () => {
    expect(sheetTotals([{ key: 'part.shelf', mat: 'chipboard', a: 1000, b: 500, q: 2 }])).toEqual([
      { mat: 'chipboard', area: 1, sheet: { a: 2800, b: 2070 }, sheets: 1 }, // 1000*500*2 = 1 м²
    ]);
    expect(sheetTotals([])).toEqual([]);
  });
});

describe('describe', () => {
  it('описує секції та зони ключами', () => {
    const s = preset('wardrobe', PLINTH);
    const L = computeLayout(s);
    expect(describeSections(s, L)[1]).toEqual({
      key: 'describe.section',
      params: { n: 2, w: 600 },
      children: [
        { key: 'describe.empty', params: { h: 400 } },
        { key: 'describe.shelves', params: { cnt: 3, h: 1248 } },
        { key: 'describe.drawers', params: { cnt: 3, front: 196, h: 600 } },
      ],
    });
  });
});

// Пресет «Шафа 3 секції» на регульованих опорах 80 мм: плити ті самі, що на цоколі.
// Ряди ніжок: впритул до боковин x = 18 і 1800 - 18 - 40 = 1742; по осях перегородок 582 + 9 - 20 = 571, 1200 + 9 - 20 = 1189.
// Кроки 553, 618, 553 ≤ 700 — проміжних немає: 4 ряди × 2 = 8 ніжок.
describe('partsList — пресет «Шафа 3 секції» на опорах', () => {
  const s = preset('wardrobe');
  const L = computeLayout(s);
  const P = partsList(s, L);

  it('боковини до підлоги, цоколь між ними', () => {
    expect(s.base).toBe('legs');
    expect(panel(P, 'part.side', 2392, 600).q).toBe(2); // 2400 - 8: ніжки в торці є й на опорах
    expect(panel(P, 'part.top', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.bottom', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.plinth', 1764, 71).q).toBe(1); // 1800 - 2*18; 80 - 8 - 1
    expect(panel(P, 'part.divider', 2284, 600).q).toBe(2); // 2382 - 98
    expect(panel(P, 'part.back', 2318, 1796).q).toBe(1); // 2400 - 2 - 80
  });

  it('ніжки — останні у фурнітурі перед шурупами задньої стінки', () => {
    expect(L.legs).toEqual([18, 571, 1189, 1742]);
    expect(P.items.slice(-5, -1)).toEqual([
      { key: 'part.leg', size: { key: 'itemSize.leg', params: { h: 80 } }, q: 8 },
      { key: 'part.legScrew', size: { key: 'itemSize.legScrew' }, q: 32 }, // 4 на ніжку × 8
      { key: 'part.plinthClip', size: { key: 'itemSize.plinthClip' }, q: 4 }, // по одній на передню ніжку
      { key: 'part.clipScrew', size: { key: 'itemSize.clipScrew' }, q: 8 }, // 2 на кліпсу
    ]);
  });

  it('у шапці — цоколь на опорах', () => {
    expect(summary(s, L)[1]).toEqual({
      label: { key: 'export.plinth' },
      value: { key: 'export.plinthOnLegs', params: { h: 80 } },
    });
  });

  it('кришка над боковинами: боковини 2400 - 18 - 8', () => {
    expect(panel(specOf({ ...s, top: { mount: 'over' } }), 'part.side', 2374, 600).q).toBe(2);
  });
});

describe('partsList — ніжки за шириною', () => {
  it('одна секція 2000: від 18 до 1942 — 1924 > 2*700 → 3 проміжки, 4 ряди', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], { W: 2000, base: 'legs' });
    const L = computeLayout(s);
    L.legs.forEach((x, k) => expect(x).toBeCloseTo([18, 659.33, 1300.67, 1942][k], 2)); // 18 + k * 1924 / 3
    expect(partsList(s, L).items).toEqual([
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 6 }, // W 2000 → по 3 на боковину
      { key: 'part.leg', size: { key: 'itemSize.leg', params: { h: 80 } }, q: 8 },
      { key: 'part.legScrew', size: { key: 'itemSize.legScrew' }, q: 32 }, // 4 на ніжку × 8
      { key: 'part.plinthClip', size: { key: 'itemSize.plinthClip' }, q: 4 }, // по одній на передню ніжку
      { key: 'part.clipScrew', size: { key: 'itemSize.clipScrew' }, q: 8 }, // 2 на кліпсу
      { key: 'part.backScrew', size: { key: 'itemSize.backScrew' }, q: 62 }, // 2 × (2000 + 2000) / 130 = 61,5 → 62
    ]);
  });

  it('висота 0 — ні ніжок під дном, ні цоколя; ніжки в торці боковин лишаються', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], { plinth: 0, base: 'legs' });
    const P = specOf(s);
    expect(P.items).toEqual([
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 4 },
      { key: 'part.backScrew', size: { key: 'itemSize.backScrew' }, q: 47 }, // 2 × (1000 + 2000) / 130 = 46,2 → 47
    ]);
    expect(P.panels.some(p => p.key === 'part.plinth')).toBe(false);
    expect(panel(P, 'part.side', 1992, 600).q).toBe(2); // 2000 - 8
  });

  it('на цоколі ніжок немає', () => {
    expect(specOf(preset('wardrobe', PLINTH)).items.some(i => i.key === 'part.leg')).toBe(false);
  });
});

describe('partsList — розсувні двері', () => {
  // Пресет «Шафа 3 секції» на цоколі, D 600: наповнення глибиною 600 - 100 = 500
  const P = specOf({ ...preset('wardrobe', PLINTH), doors: 'sliding' });

  it('корпус на всю глибину', () => {
    expect(panel(P, 'part.side', 2392, 600).q).toBe(2);
    expect(panel(P, 'part.top', 1764, 600).q).toBe(1);
    expect(panel(P, 'part.bottom', 1764, 600).q).toBe(1);
  });

  it('перегородки й полиці коротші на 100 мм', () => {
    expect(panel(P, 'part.divider', 2284, 500).q).toBe(2);
    expect(panel(P, 'part.zoneShelf', 564, 496).q).toBe(3); // 500 - 4
    expect(panel(P, 'part.zoneShelf', 600, 496).q).toBe(2);
    expect(panel(P, 'part.shelf', 600, 496).q).toBe(1);
    expect(panel(P, 'part.removableShelf', 598, 496).q).toBe(2);
  });

  it('шухляди під втоплену глибину: напрямна (500 - 50) / 50 → 450', () => {
    expect(panel(P, 'part.drawerSide', 450, 156).q).toBe(6); // фасад 196 - 40
    expect(P.items).toContainEqual({ key: 'part.runner', size: { key: 'itemSize.runner', params: { l: 450 } }, q: 3 });
  });

  it('розпашні двері поки нічого не змінюють', () => {
    expect(specOf({ ...preset('wardrobe', PLINTH), doors: 'hinged' })).toEqual(specOf(preset('wardrobe', PLINTH)));
  });
});

describe('partsList — кромка боковин і кришки', () => {
  const edges = (top, key) =>
    specOf({ ...preset('wardrobe', PLINTH), ...(top && { top }) }).panels.find(p => p.key === key).edges;
  const NO = { a1: null, a2: null, b1: null, b2: null };

  it('кришка між боковинами: кришка — лише спереду, боковини — спереду й зверху', () => {
    expect(edges(null, 'part.top')).toEqual({ ...NO, a1: 'pvc1' });
    expect(edges(null, 'part.side')).toEqual({ ...NO, a1: 'pvc1', b1: 'pvc1' });
  });

  it('кришка над боковинами: кришка — усе, крім заду, боковини — лише спереду', () => {
    const top = { mount: 'over' };
    expect(edges(top, 'part.top')).toEqual({ a1: 'pvc1', a2: null, b1: 'pvc1', b2: 'pvc1' });
    expect(edges(top, 'part.side')).toEqual({ ...NO, a1: 'pvc1' });
  });
});

describe('partsList — сусідні зони шухляд', () => {
  // project(): W 1000 → секція 1000 - 2*18 = 964, фасад 964 - 2*3 = 958
  const s = project([
    {
      width: 'auto',
      zones: [
        { type: 'drawers', count: 1, height: 300 },
        { type: 'drawers', count: 2, height: 400 },
        { type: 'shelves', count: 2, height: 'auto' },
      ],
    },
  ]);
  const P = specOf(s);

  it('полиця між зонами — лише одна, між шухлядами й полицями', () => {
    expect(noEdges(P.panels.filter(p => p.key === 'part.zoneShelf'))).toEqual([
      { key: 'part.zoneShelf', mat: 'chipboard', a: 964, b: 596, q: 1 }, // 600 - 4
    ]);
  });

  it('фасади з половиною зазору на стику зон (специфікація округлює до мм)', () => {
    expect(panel(P, 'part.drawerFront', 958, 296).q).toBe(1); // 300 - 3 - 1.5 = 295.5
    expect(panel(P, 'part.drawerFront', 958, 196).q).toBe(2); // (400 - 1.5 - 3 - 3) / 2 = 196.25
  });
});

describe('partsList — шурупи задньої стінки', () => {
  const screws = dims =>
    specOf(project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], dims)).items.find(
      i => i.key === 'part.backScrew',
    );

  it('периметр кратний кроку — без округлення', () => {
    expect(screws({ W: 1000, H: 950 }).q).toBe(30); // 2 × (1000 + 950) / 130 = 30
  });

  it('залишок — вгору до цілого', () => {
    expect(screws({ W: 1001, H: 950 }).q).toBe(31); // 2 × (1001 + 950) / 130 = 30,02 → 31
  });

  it('рахуються від габаритів W і H незалежно від основи й кришки', () => {
    const dims = { W: 1000, H: 950, plinth: 100, base: 'legs', top: { mount: 'over', double: true } };
    expect(screws(dims).q).toBe(30); // 2 × (1000 + 950) / 130 = 30
  });
});
