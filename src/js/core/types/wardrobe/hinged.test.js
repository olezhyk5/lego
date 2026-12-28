import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { projectReport } from '../../export.js';
import { createProject } from '../../project-format.js';
import { preset, PLINTH, expectGeometryMatchesParts } from '../../test-fixtures.js';

// Пресет «Шафа 3 секції» на цоколі: W 1800, D 600. Видимі боковини й кришка: фасад 18 + зазор 3 = 21,
// тож наповнення й дно мають глибину 600 - 21 = 579.
const framed = (over = {}) => preset('wardrobe', { ...PLINTH, doors: 'hinged', hingedStyle: 'visible', ...over });
const build = s => {
  const L = computeLayout(s);
  return { L, P: partsList(s, L), G: modelGeometry(s, L) };
};
const panel = (P, key) => P.panels.find(p => p.key === key);
const boxes = (G, key) => G.boxes.filter(b => b.key === key);

describe('розпашні двері з видимими боковинами і кришкою', () => {
  const { L, P, G } = build(framed());

  it('дно, перегородки й полиці втоплені на 21 мм', () => {
    expect(L.inD).toBe(579);
    expect(panel(P, 'part.bottom').b).toBe(579);
    expect(panel(P, 'part.divider').b).toBe(579);
    expect(panel(P, 'part.zoneShelf').b).toBe(575); // 579 - 4
    expect(boxes(G, 'part.bottom')[0].d).toBe(579);
    expect(boxes(G, 'part.divider')[0].d).toBe(579);
  });

  it('боковини й кришка — на всю глибину', () => {
    expect(panel(P, 'part.side').b).toBe(600);
    expect(panel(P, 'part.top').b).toBe(600);
    expect(boxes(G, 'part.side')[0].d).toBe(600);
    expect(boxes(G, 'part.top')[0].d).toBe(600);
  });

  it('фасади шухляд — врівень із передом боковин, корпус шухляди як без дверей', () => {
    const open = build(preset('wardrobe', PLINTH));
    for (const front of boxes(G, 'part.drawerFront')) expect(front.z).toBe(582); // 600 - 18
    expect(panel(P, 'part.drawerSide')).toEqual(panel(open.P, 'part.drawerSide'));
  });

  it('модель збігається зі специфікацією', () => expectGeometryMatchesParts(G, P));

  it.each([
    ['купе', framed({ doors: 'sliding' })],
    ['без дверей', framed({ doors: 'none' })],
  ])('%s — розпашних дверей у специфікації немає', (_, s) => {
    const r = build(s);
    expect(panel(r.P, 'part.door')).toBeUndefined();
    expect(r.P.items.some(i => i.key === 'part.hinge')).toBe(false);
  });
});

// Секції: 564 | 600 | 564; осі перегородок x = 591 і 1209. Дно на 80, фасади — від 82.
const hidden = (over = {}) => preset('wardrobe', { ...PLINTH, doors: 'hinged', ...over });
const sizes = list => list.map(p => `${p.a}×${p.b}×${p.q}`);
const hinges = P => Object.fromEntries(P.items.filter(i => i.key === 'part.hinge').map(i => [i.size.key, i.q]));

describe('приховані боковини (типовий стиль)', () => {
  const { L, P, G } = build(hidden());

  it('корпус на 21 мм мілкіший: разом із дверима — глибина D', () => {
    expect(L.inD).toBe(579);
    for (const key of ['part.side', 'part.top', 'part.bottom', 'part.divider']) expect(panel(P, key).b).toBe(579);
    for (const door of boxes(G, 'part.door')) expect(door.z + door.d).toBe(600);
    expect(L.bounds.D).toBe(600);
  });

  it('двері поверх боковин і дна, над шухлядами, ширша за 600 секція — дві', () => {
    // від боковини 2 мм: 589,5 - 2 = 587,5; (615 - 3) / 2 = 306; над шухлядами: 2398 - (707 + 1,5) = 1689,5
    const doors = boxes(G, 'part.door').map(b => [b.w, b.h]);
    expect(doors).toEqual([
      [587.5, 2316],
      [306, 1689.5],
      [306, 1689.5],
      [587.5, 2316],
    ]);
    expect(boxes(G, 'part.door')[0]).toMatchObject({ x: 2, y: 82, w: 587.5, h: 2316 });
  });

  it('фасади шухляд накладні: 615 мм, (705,5 - 82 - 6) / 3 = 205,8', () => {
    const fronts = P.panels.filter(p => p.key === 'part.drawerFront');
    expect(fronts.map(p => [p.a, p.b, p.q])).toEqual([
      [615, 206, 1],
      [615, 206, 1],
      [615, 206, 1],
    ]);
    expect(boxes(G, 'part.drawerFront').map(b => b.y)).toEqual(
      [82, 82 + 617.5 / 3 + 3, 82 + (617.5 / 3 + 3) * 2].map(y => expect.closeTo(y)),
    );
  });

  it('шурупи накладних фасадів лишаються навпроти отворів передньої стінки корпусу', () => {
    // у координатах виробу: лівий нижній кут фасаду + отвір
    const screws = r => {
      const fronts = r.L.secs[1].zones[2].fronts;
      const rows = r.P.panels.filter(p => p.key === 'part.drawerFront');
      const mm = v => Math.round(v * 10) / 10;
      return fronts.map((f, k) => (rows[k] ?? rows[0]).holes.map(h => [mm(f.x + h.x), mm(f.y + h.y)]));
    };
    expect(screws({ L, P })).toEqual(screws(build(preset('wardrobe', PLINTH))));
  });

  it('петлі за способом встановлення й ручка на кожні двері', () => {
    // крайні двері 2316 — накладні (по 5 петель), дві середні 1689,5 — напівнакладні на перегородках (по 4)
    expect(hinges(P)).toEqual({ 'itemSize.hingeOverlay': 10, 'itemSize.hingeHalf': 8 });
    const q = key => P.items.find(i => i.key === key).q;
    expect(q('part.hingePlate')).toBe(18);
    expect(q('part.hingeScrew')).toBe(72); // по 2 в чашку й у планку
    expect(P.items.find(i => i.key === 'part.handle').q).toBe(7); // 4 двері + 3 шухляди
  });

  it('модель збігається зі специфікацією', () => expectGeometryMatchesParts(G, P));

  it('кожні двері повертаються на 100° навколо переднього краю з боку петель, разом із ручкою', () => {
    const doors = boxes(G, 'part.door');
    const swings = doors.map(d => G.moves[d.move].swing);
    // ліві петлі — вісь по лівому краю й поворот від’ємний, праві — по правому
    expect(swings).toEqual([
      { x: 2, z: 600, angle: -100 },
      { x: 592.5, z: 600, angle: -100 },
      { x: 1207.5, z: 600, angle: 100 },
      { x: 1798, z: 600, angle: 100 },
    ]);
    const handles = boxes(G, 'part.handle').map(h => h.move);
    for (const d of doors) expect(handles).toContain(d.move);
  });

  it('спільна верхня зона — свої двері на боковинах', () => {
    const r = build(hidden({ topZone: { height: 400 } }));
    // полиця 1964…1982: двері від 1974,5 до 2398; (1796 - 3) / 2 = 896,5
    expect(sizes(r.P.panels.filter(p => p.key === 'part.door'))).toContain('897×424×2');
    expect(r.L.warns.map(w => w.key)).toContain('check.topDoorWide');
    expectGeometryMatchesParts(r.G, r.P);
  });

  it('видимі боковини — двері вкладні між боковинами, під кришкою', () => {
    const r = build(framed());
    // 589,5 - 21 = 568,5; 2400 - 18 - 3 - 82 = 2297
    expect(boxes(r.G, 'part.door')[0]).toMatchObject({ x: 21, y: 82, w: 568.5, h: 2297 });
    expect(hinges(r.P)).toEqual({ 'itemSize.hingeInset': 10, 'itemSize.hingeHalf': 8 });
    expectGeometryMatchesParts(r.G, r.P);
  });
});

describe('присадка під петлі (Blum CLIP top)', () => {
  const { G } = build(hidden());
  const bores = (g, use) => g.bores.filter(b => b.use === use);

  it('чашка Ø 35 × 13 і два шурупи: TB 5 від краю, крок 45, на 9,5 глибше', () => {
    // крайні двері від x = 2: центр чашки 2 + 5 + 17,5; перша петля — 100 мм від низу дверей 82
    expect(bores(G, 'hingeCup')[0]).toMatchObject({ x: 24.5, y: 182, z: 582, axis: 'z', d: 35, depth: 13 });
    expect(bores(G, 'hingeScrew').slice(0, 2)).toMatchObject([
      { x: 34, y: 159.5, d: 2.5 },
      { x: 34, y: 204.5, d: 2.5 },
    ]);
  });

  it('планка на боковині: 37 мм від її переднього краю, шурупи через 32', () => {
    // корпус 579: 579 - 37 = 542
    expect(bores(G, 'hingePlate').slice(0, 2)).toMatchObject([
      { x: 18, y: 166, z: 542, axis: 'x', dir: -1 },
      { x: 18, y: 198, z: 542, axis: 'x', dir: -1 },
    ]);
  });

  it('вкладні двері: чашка TB 4, планка глибше на товщину дверей і 1,5 мм', () => {
    const r = build(framed());
    expect(bores(r.G, 'hingeCup')[0].x).toBe(42.5); // 21 + 4 + 17,5
    expect(bores(r.G, 'hingePlate')[0].z).toBe(543.5); // 600 - 37 - 18 - 1,5
  });

  it('отвори потрапляють у плити дверей і боковин', () => {
    // отвори в плити кладе projectReport поверх специфікації типу
    const { panels } = projectReport(createProject('wardrobe', hidden())).P;
    const count = (key, use) =>
      panels
        .filter(p => p.key === key)
        .reduce((n, p) => n + p.q * (p.holes ?? []).filter(h => h.use === use).length, 0);
    expect(count('part.door', 'hingeCup')).toBe(18);
    expect(count('part.door', 'hingeScrew')).toBe(36);
    expect(count('part.side', 'hingePlate')).toBe(20); // двоє крайніх дверей по 5 петель
    expect(count('part.divider', 'hingePlate')).toBe(16);
  });

  it('петля обходить полицю: не ближче 40 мм до неї', () => {
    // середні двері: рівномірно було б 1305, а там полиця → 1289
    const ys = bores(G, 'hingeCup').map(b => Math.round(b.y * 100) / 100);
    expect(ys).toContain(1289);
    expect(ys).not.toContain(1305);
  });

  it('двоє дверей на одній перегородці: отвори планок з двох боків не сходяться', () => {
    const zones = [{ type: 'rod', height: 'auto' }];
    const r = build(hidden({ sections: [1, 2].map(() => ({ width: 'auto', zones })) }));
    const plate = bores(r.G, 'hingePlate').filter(b => b.x > 18 && b.x < 1782);
    const left = plate.filter(b => b.dir > 0);
    const right = plate.filter(b => b.dir < 0);
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBe(left.length);
    for (const a of left) for (const b of right) expect(Math.abs(a.y - b.y)).toBeGreaterThan(4.5); // Ø 2,5 + 2
  });
});

// Одна секція W 600: порожня 400, полиці (авто), порожня 600. Дно на 80, під кришкою 2382, простір 98…2382;
// дві полиці між зонами: авто = 2284 - 36 - 400 - 600 = 1248. Зони: 1982…2382, 716…1964, 98…698.
const zoned = (doors = [], over = {}) =>
  preset('wardrobe', {
    ...PLINTH,
    W: 600,
    sections: [
      {
        width: 'auto',
        zones: [
          { type: 'empty', height: 400 },
          { type: 'shelves', count: 2, height: 'auto' },
          { type: 'empty', height: 600 },
        ].map((z, j) => (doors[j] ? { ...z, door: doors[j] } : z)),
      },
    ],
    ...over,
  });
const doorBoxes = s => boxes(build(s).G, 'part.door').map(b => [b.x, b.y, b.w, b.h]);

describe('двері на окремі зони', () => {
  it('одні двері на дві зони поспіль; наповнення й боковини відступають на 21 мм', () => {
    const s = zoned([undefined, 'own', 'up']);
    // над дверима нічого накладного: полиця 1964…1982 перекрита до 1982 - 2 = 1980; низ 82; 600 - 2 × 2 = 596
    expect(doorBoxes(s)).toEqual([[2, 82, 596, 1898]]);
    const { L, P } = build(s);
    expect(L.inD).toBe(579);
    expect(panel(P, 'part.side').b).toBe(579);
    expect(hinges(P)).toEqual({ 'itemSize.hingeOverlay': 4 });
  });

  it('двері лише верхньої зони: перекривають полицю під собою, крім 2 мм', () => {
    // 1964…1982: від 1964 + 2 = 1966 до 2398
    expect(doorBoxes(zoned(['own']))).toEqual([[2, 1966, 596, 432]]);
  });

  it('«разом із зоною вище» без дверей вище — власні двері', () => {
    expect(doorBoxes(zoned([undefined, 'up']))).toEqual(doorBoxes(zoned([undefined, 'own'])));
  });

  it('двоє дверей одна над одною', () => {
    // нижні 82…705,5 (середина полиці 707), середні 708,5…1980
    expect(doorBoxes(zoned([undefined, 'own', 'own']))).toEqual([
      [2, 708.5, 596, 1271.5],
      [2, 82, 596, 623.5],
    ]);
  });

  it('видимі боковини: вкладні двері', () => {
    const { P } = build(zoned(['own'], { hingedStyle: 'visible' }));
    expect(hinges(P)).toEqual({ 'itemSize.hingeInset': 2 });
  });

  it('doors: hinged — двері на всю секцію, поле зони не враховується; купе — без дверей', () => {
    expect(doorBoxes(zoned(['own'], { doors: 'hinged' }))).toEqual([[2, 82, 596, 2316]]);
    expect(doorBoxes(zoned(['own'], { doors: 'sliding' }))).toEqual([]);
  });

  const withDrawers = (door, drawers, extra) => {
    const zones = [
      { type: 'empty', height: 'auto', ...door },
      { type: 'drawers', count: 2, height: 400, ...drawers },
    ];
    return build(preset('wardrobe', { ...PLINTH, W: 600, sections: [{ width: 'auto', zones }], ...extra }));
  };
  const front = r => boxes(r.G, 'part.drawerFront')[0];

  it('двері поруч не роблять фасади шухляд накладними: вони вкладні, біля краю боковин', () => {
    const r = withDrawers({ door: 'own' }, {});
    expect(boxes(r.G, 'part.door')).toHaveLength(1);
    // між боковинами: 18 + 3, ширина 600 - 2 * 18 - 2 * 3; за прихованими боковинами корпус 600 - 21
    expect(front(r)).toMatchObject({ x: 21, w: 558 });
    expect(front(r).z + front(r).d).toBe(579);
    // за видимими боковинами край боковин — 600
    const framed = front(withDrawers({ door: 'own' }, {}, { hingedStyle: 'visible' }));
    expect(framed.z + framed.d).toBe(600);
  });

  it('overlay: фасади шухляд накладні й без дверей', () => {
    const r = withDrawers({}, { overlay: true });
    expect(boxes(r.G, 'part.door')).toEqual([]);
    // боковини перекриті на 18 - 2: ширина 600 - 2 * 2
    expect(front(r)).toMatchObject({ x: 2, w: 596 });
    expect(front(r).z + front(r).d).toBe(600);
    expect(r.L.inD).toBe(579);
  });

  // низ і верх фасадів (дві шухляди), мм
  const span = fronts => [Math.min(...fronts.map(f => f.y)), Math.max(...fronts.map(f => f.y + f.h))];
  const frontsOf = r => boxes(r.G, 'part.drawerFront');

  it('overlay: полицю й дно перекриває повністю, крім 2 мм; під дверима полицю ділить навпіл', () => {
    // цоколь 80: дно 80…98, низ фасаду 82; шухляди 98…498, полиця 498…516
    expect(span(frontsOf(withDrawers({}, { overlay: true })))).toEqual([82, 514]);
    // двері зверху: середина полиці 507 - 1,5
    expect(span(frontsOf(withDrawers({ door: 'own' }, { overlay: true })))).toEqual([82, 505.5]);
  });

  it('overlay: перегородку перекриває повністю, якщо збоку на цій висоті немає дверей', () => {
    const beside = zone => {
      const drawers = { type: 'drawers', count: 2, height: 400, overlay: true };
      const sections = [
        { width: 'auto', zones: [{ type: 'empty', height: 'auto' }, drawers] },
        { width: 'auto', zones: [{ type: 'empty', height: 'auto', ...zone }] },
      ];
      return frontsOf(build(preset('wardrobe', { ...PLINTH, W: 618, sections })))[0];
    };
    // секція (618 - 3 * 18) / 2 = 282, перегородка 300…318: фасад 2…316
    expect(beside({})).toMatchObject({ x: 2, w: 314 });
    // двері збоку: середина перегородки 309 - 1,5
    expect(beside({ door: 'own' })).toMatchObject({ x: 2, w: 305.5 });
  });

  it('без overlay і дверей наповнення на всю глибину', () => {
    const r = withDrawers({}, {});
    expect(r.L.inD).toBe(600);
    expect(front(r)).toMatchObject({ x: 21, w: 558 });
  });

  it('спільна верхня зона зі своїми дверима', () => {
    // 2382 - 400 = 1982, під дверима нічого накладного: 1966…2398; 1800 - 4 = 1796, двоє по (1796 - 3) / 2
    const s = preset('wardrobe', { ...PLINTH, topZone: { height: 400, door: true } });
    expect(doorBoxes(s)).toEqual([
      [2, 1966, 896.5, 432],
      [901.5, 1966, 896.5, 432],
    ]);
  });

  it('перегородку двері перекривають повністю, крім 2 мм, якщо збоку немає дверей; петля накладна', () => {
    const beside = zone => {
      const sections = [
        { width: 'auto', zones: [{ type: 'empty', height: 'auto', door: 'own' }] },
        { width: 'auto', zones: [{ type: 'empty', height: 'auto', ...zone }] },
      ];
      return build(preset('wardrobe', { ...PLINTH, W: 618, sections }));
    };
    // секція 282, перегородка 300…318: двері 2…316
    const alone = beside({});
    expect(boxes(alone.G, 'part.door')[0]).toMatchObject({ x: 2, w: 314 });
    expect(hinges(alone.P)).toEqual({ 'itemSize.hingeOverlay': 5 });
    // двері збоку: середина перегородки 309 - 1,5; праві петлі першої секції на боковині зліва
    const both = beside({ door: 'own' });
    expect(boxes(both.G, 'part.door').map(b => [b.x, b.w])).toEqual([
      [2, 305.5],
      [310.5, 305.5],
    ]);
  });

  it('дуже низькі двері — попередження', () => {
    const sections = [
      {
        width: 'auto',
        zones: [
          { type: 'empty', height: 150, door: 'own' },
          { type: 'empty', height: 'auto' },
        ],
      },
    ];
    const { L } = build(preset('wardrobe', { ...PLINTH, W: 600, sections }));
    // під дверима нічого накладного: полиця 2214…2232, двері від 2216 до 2398 = 182
    expect(L.warns).toContainEqual({ key: 'check.doorLow', params: { name: expect.anything(), h: 182 } });
  });
});

describe('сторона петель одинарних дверей', () => {
  // секції 564 | 600 | 564: у крайніх двері 577,5 (одні), у середній 600 + 18 - 3 = 615 > 600 — двоє
  const sides = s => computeLayout(s).doors.map(d => d.side);
  const withHinge = (...list) => {
    const s = hidden();
    s.sections.forEach((c, i) => list[i] && (c.hinge = list[i]));
    return s;
  };

  it('без поля — зліва, у крайній правій секції справа', () => {
    expect([...new Set(sides(hidden()))]).toEqual(['left', 'right']);
    expect(computeLayout(hidden()).secs.map(c => c.hingeSide)).toEqual(['left', undefined, 'right']);
  });

  it('поле секції задає сторону всіх її одинарних дверей', () => {
    const L = computeLayout(withHinge('right', undefined, 'left'));
    expect(L.secs.map(c => c.hingeSide)).toEqual(['right', undefined, 'left']);
    const { G, P } = build(withHinge('right', undefined, 'left'));
    expectGeometryMatchesParts(G, P);
  });

  it('у подвійних дверей сторони не змінюються, вибору немає', () => {
    const s = hidden({
      W: 700,
      sections: [{ width: 'auto', hinge: 'right', zones: [{ type: 'empty', height: 'auto' }] }],
    });
    expect(sides(s)).toEqual(['left', 'right']);
    expect(computeLayout(s).secs[0].hingeSide).toBeUndefined();
  });

  it('одинарні двері верхньої зони', () => {
    const s = hidden({
      W: 500,
      topZone: { height: 300, door: true, hinge: 'right' },
      sections: [{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }],
    });
    const L = computeLayout(s);
    expect(L.topZone.hingeSide).toBe('right');
    expect(L.doors.at(-1).side).toBe('right');
  });
});

describe('вибір кількості дверей', () => {
  // W 1000, одна секція, видимі боковини: двері на 1000 - 2 * (18 + 3) = 958 мм, за «Авто» двоє по (958 - 3) / 2
  const one = (W, over = {}) =>
    framed({ W, sections: [{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], ...over });
  const withCount = (W, doorCount) => {
    const s = one(W);
    s.sections[0].doorCount = doorCount;
    return build(s);
  };
  const widths = r => r.L.doors.map(d => d.w);
  const keys = r => r.L.warns.map(w => w.key);

  it('одні двері ширші за 600 мм — на вибір, з попередженням', () => {
    const r = withCount(900, 1); // 900 - 42
    expect(widths(r)).toEqual([858]);
    expect(keys(r)).toContain('check.singleDoorWide');
    expect(keys(r)).not.toContain('check.sectionDoorWide');
  });

  it('понад 900 мм одні двері не ставимо', () => {
    const r = withCount(1000, 1);
    expect(widths(r)).toEqual([477.5, 477.5]);
    expect(keys(r)).toContain('check.singleDoorRefused');
  });

  it('двоє дверей на вузькій секції', () => {
    expect(widths(withCount(600, 2))).toEqual([277.5, 277.5]); // (600 - 42 - 3) / 2
  });

  it('пару вужчу за 250 мм не ставимо', () => {
    const r = withCount(500, 2); // (500 - 42 - 3) / 2 = 227,5
    expect(widths(r)).toEqual([458]);
    expect(keys(r)).toContain('check.doubleDoorRefused');
  });

  it('верхня зона: одні двері замість двох', () => {
    const r = build(one(900, { topZone: { height: 300, doorCount: 1 } }));
    const top = r.L.doors.filter(d => d.sec === undefined);
    expect(top.map(d => d.w)).toEqual([858]);
    expect(r.L.topZone.hingeSide).toBe('left');
  });
});
