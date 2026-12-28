import { describe, it, expect } from 'vitest';
import { T } from '../../../config/constants.js';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { sideRunner, preset, PLINTH, project, expectGeometryMatchesParts } from '../../test-fixtures.js';

const geomOf = s => modelGeometry(sideRunner(s), computeLayout(sideRunner(s)));
const byKey = (G, key) => G.boxes.filter(b => b.key === key);
const at = ({ x, y, z, w, h, d }) => ({ x, y, z, w, h, d });

// Пресет «Шафа 3 секції» (основа — цоколь): W 1800, H 2400, D 600, цоколь 80, T 18.
// Внутрішня висота: y0 = 80 + 18 = 98, верх 2400 - 18 = 2382, Hin = 2284.
// Ширини: (1800 - 2*18 - 2*18 - 600) / 2 = 564 → секції x = 18, 600, 1218.
describe('modelGeometry — пресет «Шафа 3 секції» на цоколі', () => {
  const G = geomOf(preset('wardrobe', PLINTH));

  it('корпус', () => {
    expect(byKey(G, 'part.side').map(at)).toEqual([
      // на ніжках у торці: від 8 мм, 2400 - 8 = 2392
      { x: 0, y: 8, z: 0, w: 18, h: 2392, d: 600 },
      { x: 1782, y: 8, z: 0, w: 18, h: 2392, d: 600 }, // 1800 - 18
    ]);
    expect(byKey(G, 'part.top').map(at)).toEqual([{ x: 18, y: 2382, z: 0, w: 1764, h: 18, d: 600 }]);
    expect(byKey(G, 'part.bottom').map(at)).toEqual([{ x: 18, y: 80, z: 0, w: 1764, h: 18, d: 600 }]);
    // цоколь на 30 мм глибше від фасаду: 600 - 18 - 30
    expect(byKey(G, 'part.plinth').map(at)).toEqual([{ x: 18, y: 9, z: 552, w: 1764, h: 71, d: 18 }]); // 80 - 8 - 1, зазор знизу
    // задня стінка за корпусом: знизу врівень із дном (y = 80), зверху й з боків відступ 2 мм:
    // 1800 - 4 = 1796, висота 2400 - 2 - 80 = 2318, товщина ДВП 3
    expect(byKey(G, 'part.back').map(at)).toEqual([{ x: 2, y: 80, z: -3, w: 1796, h: 2318, d: 3 }]);
    expect(byKey(G, 'part.back')[0]).toMatchObject({ kind: 'panel', mat: 'hardboard' });
  });

  it('перегородки між секціями', () => {
    expect(byKey(G, 'part.divider').map(at)).toEqual([
      { x: 582, y: 98, z: 0, w: 18, h: 2284, d: 600 }, // 18 + 564
      { x: 1200, y: 98, z: 0, w: 18, h: 2284, d: 600 }, // 600 + 600
    ]);
  });

  it('полиця між зонами — під нижнім краєм зони', () => {
    // секція 1: зона «порожньо» 400 від верху 2382 → низ 1982, полиця 1982 - 18
    expect(byKey(G, 'part.zoneShelf')[0]).toEqual({
      key: 'part.zoneShelf',
      kind: 'panel',
      mat: 'chipboard',
      look: 'shelf',
      ...{ x: 18, y: 1964, z: 0, w: 564, h: 18, d: 596 }, // 600 - 4: втоплена від переднього краю
    });
    expect(byKey(G, 'part.zoneShelf')).toHaveLength(5); // 2 + 2 + 1
  });

  it('полиці рівномірно в зоні', () => {
    // секція 2, зона полиць: 2284 - 2*18 - 400 - 600 = 1248, верх 2382 - 400 - 18 = 1964, низ 1964 - 1248 = 716
    // проміжок (1248 - 3*18) / 4 = 298.5 → y = 716 + 298.5, + 298.5 + 18, + 2*(298.5 + 18)
    // середня — на мініфіксах, нижня й верхня — знімні, із зазором 1 мм від стінок
    expect(byKey(G, 'part.shelf').map(b => b.y)).toEqual([1331]);
    expect(byKey(G, 'part.removableShelf').map(b => b.y)).toEqual([1014.5, 1647.5]);
    expect(at(byKey(G, 'part.shelf')[0])).toEqual({ x: 600, y: 1331, z: 0, w: 600, h: 18, d: 596 }); // 600 - 4
    expect(at(byKey(G, 'part.removableShelf')[0])).toEqual({ x: 601, y: 1014.5, z: 0, w: 598, h: 18, d: 596 });
  });

  it('фасади шухляд і ручки', () => {
    // зона шухляд 600 від низу 98; фасад (600 - 4*3) / 3 = 196, крок 196 + 3; товщина — ДСП 18
    expect(byKey(G, 'part.drawerFront').map(at)).toEqual(
      [101, 300, 499].map(y => ({ x: 603, y, z: 582, w: 594, h: 196, d: 18 })), // z = 600 - 18
    );
    const handles = byKey(G, 'part.handle');
    expect(handles).toHaveLength(3);
    expect(handles[0].kind).toBe('hardware');
    // довжина скоби 160 (міжцентрова 128), по центру секції: 600 + 300 - 80
    expect(handles[0]).toMatchObject({ x: 820, z: 600, w: 160, h: 12, d: 18 });
    expect(handles[0].y).toBeCloseTo(222.52); // 101 + 196*0.62
  });

  it('на кожну шухляду: корпус із 5 плит і пара напрямних за фасадом', () => {
    expect(byKey(G, 'part.drawerSide')).toHaveLength(6); // 2 × 3 шухляди
    expect(byKey(G, 'part.drawerWallFront')).toHaveLength(3);
    expect(byKey(G, 'part.drawerWall')).toHaveLength(3);
    expect(byKey(G, 'part.drawerBottom')).toHaveLength(3);
    const runners = byKey(G, 'part.runner');
    expect(runners).toHaveLength(18); // 3 частини × 2 боки × 3 шухляди
    expect(runners.every(r => r.kind === 'hardware')).toBe(true);
    // проріз секції 600..1200, зазор 13; z = 582 - 550; дно на 10 вище за низ фасаду: 101 + 10
    expect(at(byKey(G, 'part.drawerBottom')[0])).toEqual({ x: 613, y: 111, z: 32, w: 574, h: 3, d: 550 });
    // широкі частини нерухомо на боковинах прорізу: 600 і 1200 - 5
    expect(
      runners
        .filter(r => r.move === undefined)
        .slice(0, 2)
        .map(r => r.x),
    ).toEqual([600, 1195]);
  });

  it('штанги на 62 мм нижче верху зони, на 8 мм коротші за секцію', () => {
    // секція 1: (2284 - 2*18 - 400) / 2 = 924; верх зон 2382 - 400 - 18 = 1964 і 1964 - 924 - 18 = 1022
    // секція 3: одна штанга, верх зони теж 1964; довжина 564 - 8 = 556, по 4 мм від стінок: x + 4; овал 15 × 30
    const rod = { key: 'part.rod', look: 'rodChrome', z: 300, len: 556, r: 7.5, ry: 15 };
    expect(G.rods.filter(r => r.key === 'part.rod')).toEqual([
      { ...rod, x: 22, y: 1902 },
      { ...rod, x: 22, y: 960 },
      { ...rod, x: 1222, y: 1902 },
    ]);
  });
});

describe('modelGeometry — відповідність специфікації', () => {
  // пресети перевіряє core/registry.test.js; тут — крайові випадки
  const OVERHANG = { back: 10, front: 20, left: 30, right: 40 };
  it.each([
    [
      'кришка над боковинами з виступами',
      { ...preset('wardrobe', PLINTH), top: { mount: 'over', overhang: OVERHANG } },
    ],
    ['потовщена кришка між боковинами', { ...preset('wardrobe', PLINTH), top: { mount: 'between', double: true } }],
    ['потовщена кришка над боковинами', { ...preset('komod'), top: { mount: 'over', double: true } }],
    ['без цоколя', { ...preset('penal', PLINTH), plinth: 0 }],
    ['опори, кришка над боковинами з виступами', { ...preset('wardrobe'), top: { mount: 'over', overhang: OVERHANG } }],
    ['опори висотою 0', { ...preset('penal'), plinth: 0 }],
    [
      'одна секція, зони без «авто»',
      project([{ width: 'auto', zones: [{ type: 'drawers', count: 4, height: 1904 }] }]),
    ],
    [
      'дробові ширини',
      project([{ width: 'auto', zones: [{ type: 'shelves', count: 3, height: 'auto' }] }], { W: 1001 }),
    ],
  ])('%s', (_, s) => {
    const L = computeLayout(s);
    expectGeometryMatchesParts(modelGeometry(s, L), partsList(s, L));
  });

  it('без цоколя дно врівень із низом боковин (на ніжках у торці), а не на підлозі', () => {
    const G = geomOf({ ...preset('wardrobe', PLINTH), plinth: 0 });
    // боковини від 8 мм (опора ніжки), дно й задня стінка — теж від 8
    expect(byKey(G, 'part.side')[0]).toMatchObject({ y: 8 });
    expect(byKey(G, 'part.bottom').map(at)).toEqual([{ x: 18, y: 8, z: 0, w: 1764, h: 18, d: 600 }]);
    // задня стінка: 2400 - 2 - 8 = 2390
    expect(byKey(G, 'part.back')[0]).toMatchObject({ y: 8, h: 2390 });
    expect(byKey(G, 'part.plinth')).toEqual([]);
    // наповнення над дном: 8 + 18 = 26, Hin = 2382 - 26 = 2356
    expect(byKey(G, 'part.divider')[0]).toMatchObject({ y: 26, h: 2356 });
  });

  it('штанги — по одній на зону зі штангою', () => {
    const s = preset('wardrobe', PLINTH);
    const L = computeLayout(s);
    const rods = partsList(s, L)
      .items.filter(p => p.key === 'part.rod')
      .reduce((sum, p) => sum + p.q, 0);
    expect(modelGeometry(s, L).rods.filter(r => r.key === 'part.rod').length).toBe(rods);
  });

  it('потовщена кришка — у 3D одна плита 2 × 18 мм, склеєна з двох', () => {
    const G = geomOf({ ...preset('wardrobe', PLINTH), top: { mount: 'between', double: true } });
    const tops = byKey(G, 'part.top');
    // низ 2400 - 2*18 = 2364, товщина 2*18 = 36
    expect(tops.map(at)).toEqual([{ x: 18, y: 2364, z: 0, w: 1764, h: 36, d: 600 }]);
    expect(tops[0].stack).toBe(2);
  });

  it('одинарна кришка — без stack', () => {
    const G = geomOf(preset('wardrobe', PLINTH));
    expect(byKey(G, 'part.top')[0].stack).toBeUndefined();
  });
});

describe('modelGeometry — кришка над боковинами з виступами', () => {
  it('кришка зсунута на виступи зліва й ззаду, боковини під нею', () => {
    const G = geomOf({
      ...preset('wardrobe', PLINTH),
      top: { mount: 'over', overhang: { back: 10, front: 20, left: 30, right: 40 } },
    });
    // 1800 + 30 + 40 = 1870; 600 + 10 + 20 = 630; y = 2400 - 18
    expect(byKey(G, 'part.top').map(at)).toEqual([{ x: -30, y: 2382, z: -10, w: 1870, h: 18, d: 630 }]);
    expect(byKey(G, 'part.side')[0].h).toBe(2374); // 2400 - 18 - 8
    // виступ ззаду → задня стінка до верху боковин: 2382 - 2 - 80
    expect(byKey(G, 'part.back')[0].h).toBe(2300);
  });
});

describe('modelGeometry — умовні деталі', () => {
  it('без цоколя немає боксу цоколя', () => {
    expect(byKey(geomOf(preset('tumba')), 'part.plinth')).toEqual([]);
  });
});

// Пресет «Шафа 3 секції» на опорах 80: ряди ніжок 18, 571, 1189, 1742 (див. parts.test.js)
describe('modelGeometry — опори', () => {
  const G = geomOf(preset('wardrobe'));

  it('боковини від підлоги, цоколь між ними, задня стінка від низу дна', () => {
    expect(byKey(G, 'part.side').map(at)).toEqual([
      { x: 0, y: 8, z: 0, w: 18, h: 2392, d: 600 },
      { x: 1782, y: 8, z: 0, w: 18, h: 2392, d: 600 },
    ]);
    expect(byKey(G, 'part.bottom').map(at)).toEqual([{ x: 18, y: 80, z: 0, w: 1764, h: 18, d: 600 }]);
    expect(byKey(G, 'part.plinth').map(at)).toEqual([{ x: 18, y: 9, z: 552, w: 1764, h: 71, d: 18 }]);
    expect(byKey(G, 'part.back').map(at)).toEqual([{ x: 2, y: 80, z: -3, w: 1796, h: 2318, d: 3 }]);
  });

  it('крайні ніжки не заходять у боковини: 18 і 1742 + 40 = 1782', () => {
    const legs = byKey(G, 'part.leg');
    expect(Math.min(...legs.map(b => b.x))).toBe(18);
    expect(Math.max(...legs.map(b => b.x + b.w))).toBe(1782);
  });

  it('ніжки: у кожному ряду задня (z 32: 40 - 8, щоб шурупи оминули кріплення дна) і передня (552 - 40 - 10 = 502)', () => {
    const legs = byKey(G, 'part.leg');
    // бокс ніжки — пластина під дном: 80 - 4
    expect(legs.every(b => b.kind === 'hardware' && b.y === 76 && b.h === 4)).toBe(true);
    expect(legs.map(b => [b.x, b.z])).toEqual(
      [18, 571, 1189, 1742].flatMap(x => [
        [x, 32],
        [x, 502],
      ]),
    );
  });
});

describe('шухляди — рухомі групи', () => {
  // Пресет «Комод»: 4 шухляди, D 450 → хід (450 - 50) / 50 = 8 → 400 мм
  const G = geomOf(preset('komod'));
  const DRAWER_KEYS = [
    'part.drawerFront',
    'part.handle',
    'part.drawerBottom',
    'part.drawerSide',
    'part.drawerWall',
    'part.drawerWallFront',
    'part.runner',
  ];

  it('по дві групи на шухляду: шухляда на довжину напрямної, середня частина напрямної — на половину з нею', () => {
    expect(G.moves).toEqual(
      [0, 2, 4, 6].flatMap(i => [
        { dir: [0, 0, 1], travel: 400 },
        { dir: [0, 0, 1], travel: 200, follow: i }, // 400 / 2
      ]),
    );
  });

  it('у групі шухляди — фасад, ручка, дно, 2 боковини, 2 стінки, 2 вузькі частини напрямних; корпус меблів нерухомий', () => {
    [0, 2, 4, 6].forEach(i => {
      const keysIn = G.boxes.filter(b => b.move === i).map(b => b.key);
      expect(keysIn.length).toBe(9); // 1 + 1 + 1 + 2 + 2 + 2
      expect(new Set(keysIn)).toEqual(new Set(DRAWER_KEYS));
      expect(G.boxes.filter(b => b.move === i + 1).map(b => b.key)).toEqual(['part.runner', 'part.runner']);
    });
    G.boxes.filter(b => !DRAWER_KEYS.includes(b.key)).forEach(b => expect(b.move).toBeUndefined());
    expect(G.boxes.filter(b => b.key === 'part.runner' && b.move === undefined)).toHaveLength(8); // широкі: 2 × 4
  });
});

// Пресет «Шафа 3 секції» на цоколі з розсувними дверима: наповнення від задньої площини (z = 0)
// до 600 - 100 = 500, корпус — на всю глибину 600
describe('modelGeometry — розсувні двері', () => {
  const s = { ...preset('wardrobe', PLINTH), doors: 'sliding' };
  const G = geomOf(s);

  it('корпус не змінюється', () => {
    const base = geomOf(preset('wardrobe', PLINTH));
    ['part.side', 'part.top', 'part.bottom', 'part.plinth', 'part.back'].forEach(k =>
      expect(byKey(G, k)).toEqual(byKey(base, k)),
    );
  });

  it('перегородки — глибиною 500 від задньої площини, полиці — 500 - 4', () => {
    expect(byKey(G, 'part.divider').map(b => [b.z, b.d])).toEqual([
      [0, 500],
      [0, 500],
    ]);
    expect(byKey(G, 'part.zoneShelf').every(b => b.z === 0 && b.d === 496)).toBe(true);
    expect(byKey(G, 'part.shelf').every(b => b.z === 0 && b.d === 496)).toBe(true);
  });

  it('штанги посередині втопленої глибини: 500 / 2', () => {
    expect(G.rods.filter(r => r.key === 'part.rod').map(r => r.z)).toEqual([250, 250, 250]);
  });

  it('шухляди: фасад на 100 мм глибше, ручка на ньому, корпус 450 за фасадом', () => {
    expect(byKey(G, 'part.drawerFront').every(b => b.z === 482)).toBe(true); // 500 - 18
    expect(byKey(G, 'part.handle').every(b => b.z === 500)).toBe(true);
    expect(byKey(G, 'part.drawerBottom').map(b => [b.z, b.d])[0]).toEqual([32, 450]); // 482 - 450
    // шухляда — на всю напрямну 450, середня частина напрямної — на половину
    expect(G.moves.every(m => m.travel === (m.follow === undefined ? 450 : 225))).toBe(true);
  });

  it('відповідає специфікації', () => {
    const L = computeLayout(s);
    expectGeometryMatchesParts(modelGeometry(s, L), partsList(s, L));
  });
});

describe('modelGeometry — сусідні зони шухляд', () => {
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
  const G = geomOf(s);

  it('плита між зонами — лише над полицями', () => {
    expect(byKey(G, 'part.zoneShelf').map(b => b.y)).toEqual([1282 - T]); // низ 2-ї зони шухляд мінус T
  });

  it('фасади йдуть суцільним рядом із зазором GAP', () => {
    const fronts = byKey(G, 'part.drawerFront').sort((a, b) => a.y - b.y);
    const gaps = fronts.slice(1).map((f, k) => f.y - (fronts[k].y + fronts[k].h));
    gaps.forEach(g => expect(g).toBeCloseTo(3, 9));
    expect(fronts[0].y).toBe(1285); // низ зони 1282 + GAP
    expect(fronts.at(-1).y + fronts.at(-1).h).toBe(1979); // верх 1982 - GAP
  });

  it('відповідає специфікації', () => {
    expectGeometryMatchesParts(G, partsList(sideRunner(s), computeLayout(sideRunner(s))));
  });
});

describe('modelGeometry — ніжки в торці боковин', () => {
  it('пресет «Шафа 3 секції» (W 1800 ≥ 1400): по 3 опори під кожною боковиною, по одній на ніжку специфікації', () => {
    const s = preset('wardrobe', PLINTH);
    const L = computeLayout(s);
    const feet = modelGeometry(s, L).rods.filter(r => r.key === 'part.sideFoot');
    // осі: x = 18 / 2 = 9 і 1800 - 9; z = 50, 600 / 2, 600 - 50
    expect(feet.map(r => [r.x, r.z])).toEqual([
      [9, 50],
      [9, 300],
      [9, 550],
      [1791, 50],
      [1791, 300],
      [1791, 550],
    ]);
    expect(partsList(s, L).items.find(i => i.key === 'part.sideFoot').q).toBe(feet.length);
  });
});
