import { describe, it, expect } from 'vitest';
import { jointPoints, dowelPoints, findJoints, jointHoles, holesByPlate } from './joints.js';
import { panelFrames } from './panel-frames.js';
import { edgesOn } from './edges.js';

const panel = (key, a, b, q = 1) => ({ key, mat: 'chipboard', a, b, q, edges: edgesOn([]) });
const box = (key, x, y, z, w, h, d, extra = {}) => ({
  key,
  kind: 'panel',
  mat: 'chipboard',
  look: 'wood',
  x,
  y,
  z,
  w,
  h,
  d,
  ...extra,
});
const frames = (boxes, panels) => panelFrames({ boxes, rods: [], moves: [] }, panels);
const pts = list => list.map(p => `${p.kind[0]}${p.u}`);

// Корпус 600 × 700 × 400: боковини 18 мм, полиця між ними на висоті 300
const LEFT = box('part.side', 0, 0, 0, 18, 700, 400);
const RIGHT = box('part.side', 582, 0, 0, 18, 700, 400);
const SHELF = box('part.shelf', 18, 300, 0, 564, 18, 400);
const SIDES = panel('part.side', 700, 400, 2);
const SHELVES = panel('part.shelf', 564, 400);

describe('jointPoints', () => {
  it('довгий стик: 2 мініфікси по 50 мм від країв, 2 шканти — 32 мм углиб', () => {
    expect(pts(jointPoints(400, false))).toEqual(['m50', 'd82', 'd318', 'm350']); // 400 - 50 - 32; 400 - 50
  });

  it('зсунутий: усі точки на 16 мм далі від країв, жодна не збігається з незсунутими', () => {
    expect(pts(jointPoints(400, true))).toEqual(['m66', 'd98', 'd302', 'm334']); // 50 + 16; 400 - 50 - 32 - 16
  });

  it('коротший за 260 мм — менший відступ від країв: (220 - 160) / 2 = 30', () => {
    expect(pts(jointPoints(220, false))).toEqual(['m30', 'd62', 'd158', 'm190']);
  });

  it('коротший за 200 мм — один мініфікс посередині і два шканти; коротший за 120 — без кріплення', () => {
    expect(pts(jointPoints(180, false))).toEqual(['d58', 'm90', 'd122']); // 180 / 2 ∓ 32
    expect(jointPoints(100, false)).toEqual([]);
  });
});

describe('dowelPoints', () => {
  it('два шканти на чверті довжини, не далі 50 мм від країв; коротше за 40 — без кріплення', () => {
    expect(pts(dowelPoints(92))).toEqual(['d23', 'd69']); // 92 / 4; 92 - 23
    expect(pts(dowelPoints(300))).toEqual(['d50', 'd250']);
    expect(dowelPoints(30)).toEqual([]);
  });
});

describe('цокольна планка на шкантах', () => {
  // цоколь 564 × 92 на 8 мм над підлогою (ніжки в торцях боковин)
  const plinth = z => box('part.plinth', 18, 8, z, 564, 92, 18, { doweled: true });
  const P = [SIDES, panel('part.plinth', 564, 92)];

  it('по два шканти з кожного боку: у торцях планки й у внутрішніх пластях боковин', () => {
    const F = frames([LEFT, RIGHT, plinth(352)], P);
    const { holes, minifix, dowels } = jointHoles(F);
    expect([minifix, dowels]).toEqual([0, 4]);
    expect(holes.get(F[0])).toEqual([
      { side: 'f1', x: 31, y: 361, d: 8, depth: 12, use: 'dowel' }, // 8 + 23; 352 + 18 / 2
      { side: 'f1', x: 77, y: 361, d: 8, depth: 12, use: 'dowel' }, // 8 + 69
    ]);
    expect(holes.get(F[1]).map(h => h.side)).toEqual(['f2', 'f2']);
    expect(holes.get(F[2]).map(h => [h.side, h.d, h.depth])).toEqual([
      ['b2', 8, 21],
      ['b2', 8, 21],
      ['b1', 8, 21],
      ['b1', 8, 21],
    ]);
  });

  it('у невидиму боковину — конфірмати замість шкантів', () => {
    const F = frames([{ ...LEFT, outer: 'left' }, { ...RIGHT, outer: 'right' }, plinth(352)], P);
    const { holes, dowels, confirmats, minifix } = jointHoles(F, new Map(), ['left']);
    expect([minifix, confirmats, dowels]).toEqual([0, 2, 2]); // ліворуч 2 конфірмати, праворуч 2 шканти
    // наскрізний Ø 7 з зовнішньої пласті (f2) на всю товщину боковини
    expect(holes.get(F[0])).toEqual([
      { side: 'f2', x: 31, y: 361, d: 7, depth: 18, use: 'confirmat' },
      { side: 'f2', x: 77, y: 361, d: 7, depth: 18, use: 'confirmat' },
    ]);
    // у торці планки — Ø 4,5 на 50 - 18 + 3 = 35; права сторона без змін
    expect(holes.get(F[2]).map(h => [h.side, h.d, h.depth])).toEqual([
      ['b2', 4.5, 35],
      ['b2', 4.5, 35],
      ['b1', 8, 21],
      ['b1', 8, 21],
    ]);
  });

  it('у дно над планкою шканти не ставляться', () => {
    const bottom = box('part.bottom', 18, 100, 0, 564, 18, 400);
    const F = frames([LEFT, RIGHT, bottom, plinth(352)], [SIDES, panel('part.bottom', 564, 400), P[1]]);
    expect(
      findJoints(F)
        .filter(j => j.J.box.doweled)
        .map(j => j.B.box.key),
    ).toEqual(['part.side', 'part.side']);
  });

  it('нижній шкант оминає отвір під муфту ніжки в торці боковини', () => {
    const F = frames([LEFT, RIGHT, plinth(341)], P);
    // ніжка під лівою боковиною: вісь y, z = 350 — там само, де шканти (341 + 9)
    const ends = new Map([[F[0], [{ p: [9, 8, 350], d: 8, depth: 22, axis: 1, dir: 1 }]]]);
    const { holes, dowels } = jointHoles(F, new Map(), [], ends);
    expect(dowels).toBe(4);
    // 8 + 23 = 31 — лише 1 мм над отвором (8 + 22), зсув на 8 мм угору
    expect(holes.get(F[0]).map(h => h.x)).toEqual([39, 77]);
  });
});

describe('findJoints', () => {
  it('торці полиці на пластях боковин: два стики уздовж глибини', () => {
    const J = findJoints(frames([LEFT, RIGHT, SHELF], [SIDES, SHELVES]));
    expect(J.map(j => [j.J.box, j.B.box, j.u0, j.len, j.endMax])).toEqual([
      [SHELF, LEFT, 0, 400, false],
      [SHELF, RIGHT, 0, 400, true],
    ]);
  });

  it('без стиків: рухомі плити, інші деталі й плити, що лише торкаються пластями', () => {
    const moving = box('part.shelf', 18, 300, 0, 564, 18, 400, { move: 0 });
    const plinth = box('part.plinth', 18, 0, 352, 564, 80, 18);
    const neighbour = box('part.side', 600, 0, 0, 18, 700, 400);
    const P = [panel('part.side', 700, 400, 3), SHELVES, panel('part.plinth', 564, 80)];
    expect(findJoints(frames([LEFT, RIGHT, neighbour, moving, plinth], P))).toEqual([]);
  });
});

describe('jointHoles', () => {
  it('полиця нижче середини боковини: ексцентрик зверху (f1), отвори в торцях і в пласті боковин', () => {
    const F = frames([LEFT, RIGHT, SHELF], [SIDES, SHELVES]);
    const { holes, minifix, dowels } = jointHoles(F);
    expect([minifix, dowels]).toEqual([4, 4]); // 2 стики × 2 і × 2
    // ліва боковина: a — по y (700), b — по z; внутрішня пласть — на більшому x (f1); вісь — 300 + 18 / 2
    expect(holes.get(F[0])).toEqual([
      { side: 'f1', x: 309, y: 50, d: 5, depth: 12, use: 'boltScrew' },
      { side: 'f1', x: 309, y: 82, d: 8, depth: 12, use: 'dowel' },
      { side: 'f1', x: 309, y: 318, d: 8, depth: 12, use: 'dowel' },
      { side: 'f1', x: 309, y: 350, d: 5, depth: 12, use: 'boltScrew' },
    ]);
    // права — пласть f2 (менший x)
    expect(holes.get(F[1]).map(h => h.side)).toEqual(['f2', 'f2', 'f2', 'f2']);
    // полиця: a — по x (564); лівий торець b2 (x = 0), правий b1 (x = 564); ексцентрик — 34 мм від торця
    const shelf = holes.get(F[2]);
    expect(shelf.slice(0, 3)).toEqual([
      { side: 'b2', x: 0, y: 50, z: 9, d: 8, depth: 34, use: 'bolt' },
      { side: 'f1', x: 34, y: 50, d: 15, depth: 14, use: 'cam' },
      { side: 'b2', x: 0, y: 82, z: 9, d: 8, depth: 21, use: 'dowel' },
    ]);
    expect(shelf.filter(h => h.d === 15).map(h => h.x)).toEqual([34, 34, 530, 530]); // 564 - 34
  });

  it('невидима ліва боковина (outer): до неї конфірмати замість мініфіксів, шканти ті самі', () => {
    const left = { ...LEFT, outer: 'left' };
    const right = { ...RIGHT, outer: 'right' };
    const F = frames([left, right, SHELF], [SIDES, SHELVES]);
    const { holes, minifix, dowels, confirmats } = jointHoles(F, new Map(), ['left']);
    expect([minifix, confirmats, dowels]).toEqual([2, 2, 4]); // праворуч 2 мініфікси, ліворуч 2 конфірмати; 2 × 2 шканти
    // ліва боковина: конфірмат — наскрізний Ø 7 з зовнішньої пласті (f2, менший x) на всю товщину 18
    expect(holes.get(F[0])).toEqual([
      { side: 'f2', x: 309, y: 50, d: 7, depth: 18, use: 'confirmat' },
      { side: 'f1', x: 309, y: 82, d: 8, depth: 12, use: 'dowel' },
      { side: 'f1', x: 309, y: 318, d: 8, depth: 12, use: 'dowel' },
      { side: 'f2', x: 309, y: 350, d: 7, depth: 18, use: 'confirmat' },
    ]);
    // права боковина без змін
    expect(holes.get(F[1]).map(h => h.d)).toEqual([5, 8, 8, 5]);
    const shelf = holes.get(F[2]);
    // лівий торець полиці: Ø 4,5 під різьбу на 50 - 18 + 3 = 35, без ексцентрика
    expect(shelf.filter(h => h.side === 'b2')).toEqual([
      { side: 'b2', x: 0, y: 50, z: 9, d: 4.5, depth: 35, use: 'confirmatThread' },
      { side: 'b2', x: 0, y: 82, z: 9, d: 8, depth: 21, use: 'dowel' },
      { side: 'b2', x: 0, y: 318, z: 9, d: 8, depth: 21, use: 'dowel' },
      { side: 'b2', x: 0, y: 350, z: 9, d: 4.5, depth: 35, use: 'confirmatThread' },
    ]);
    expect(shelf.filter(h => h.d === 15).map(h => h.x)).toEqual([530, 530]); // ексцентрики лише праворуч: 564 - 34
  });

  it('боковини видимі або без outer — лише мініфікси', () => {
    const F = frames([{ ...LEFT, outer: 'left' }, RIGHT, SHELF], [SIDES, SHELVES]);
    expect(jointHoles(F).confirmats).toBe(0);
    expect(jointHoles(frames([LEFT, RIGHT, SHELF], [SIDES, SHELVES]), new Map(), ['left', 'right']).confirmats).toBe(0);
  });

  it('полиця вище середини боковини — ексцентрик знизу (f2)', () => {
    const high = box('part.shelf', 18, 500, 0, 564, 18, 400);
    const F = frames([LEFT, RIGHT, high], [SIDES, SHELVES]);
    const cams = jointHoles(F)
      .holes.get(F[2])
      .filter(h => h.d === 15);
    expect(cams.map(h => h.side)).toEqual(['f2', 'f2', 'f2', 'f2']);
  });

  it('перегородка з полицями з двох боків: стики праворуч зсунуті, отвори не навпроти', () => {
    const divider = box('part.divider', 291, 0, 0, 18, 700, 400);
    const shelfL = box('part.shelf', 18, 300, 0, 273, 18, 400);
    const shelfR = box('part.shelf', 309, 300, 0, 273, 18, 400);
    const P = [SIDES, panel('part.divider', 700, 400), panel('part.shelf', 273, 400, 2)];
    const F = frames([LEFT, RIGHT, divider, shelfL, shelfR], P);
    const h = jointHoles(F).holes.get(F[2]);
    // f2 — ліва пласть (полиця ліворуч), f1 — права (зсув на 16 мм)
    expect(h.filter(e => e.side === 'f2').map(e => e.y)).toEqual([50, 82, 318, 350]);
    expect(h.filter(e => e.side === 'f1').map(e => e.y)).toEqual([66, 98, 302, 334]);
    // у боковин стики лише з одного боку — без зсуву
    expect(
      jointHoles(F)
        .holes.get(F[0])
        .map(e => e.y),
    ).toEqual([50, 82, 318, 350]);
  });

  it('перегородка: полиці з двох боків різної глибини — отвори з різних пластей не перетинаються', () => {
    const divider = box('part.divider', 291, 0, 0, 18, 700, 400);
    const shelfL = box('part.shelf', 18, 300, 0, 273, 18, 400);
    // праворуч полиця на 16 мм коротша спереду: стик від z = 16 довжиною 384
    const shelfR = box('part.shelf', 309, 300, 16, 273, 18, 384);
    const P = [SIDES, panel('part.divider', 700, 400), panel('part.shelf', 273, 400), panel('part.shelf', 273, 384)];
    const F = frames([LEFT, RIGHT, divider, shelfL, shelfR], P);
    const h = jointHoles(F).holes.get(F[2]);
    expect(h.filter(e => e.side === 'f2').map(e => e.y)).toEqual([50, 82, 318, 350]);
    // зі зсувом 16: 16 + [66, 98, 286, 318] = 82, 114, 302, 334; мініфікс 82 навпроти шканта 82
    // зсувається ще на 16 углиб (± 8 — ближче за 8 / 2 + 5 / 2 + 2 мм перемички)
    expect(h.filter(e => e.side === 'f1').map(e => e.y)).toEqual([98, 114, 302, 334]);
  });

  it('полиця біля кришки з боку, протилежного ексцентрику перегородки: шток оминає гніздо Ø 15', () => {
    const side = x => box('part.side', x, 0, 0, 18, 700, 400);
    const top = box('part.top', 18, 682, 0, 564, 18, 400);
    const divider = box('part.divider', 291, 0, 0, 18, 682, 400);
    // ексцентрики перегородки — на лівій пласті (x = 291), 682 - 34 = 648; вісь полиці праворуч — 639 + 18 / 2 = 648
    const shelf = box('part.shelf', 309, 639, 0, 273, 18, 400);
    const P = [SIDES, panel('part.top', 564, 400), panel('part.divider', 682, 400), panel('part.shelf', 273, 400)];
    const F = frames([side(0), side(582), top, divider, shelf], P);
    const h = jointHoles(F).holes.get(F[3]);
    const cams = h.filter(e => e.d === 15);
    expect(cams.map(e => [e.x, e.y])).toEqual([
      [648, 50],
      [648, 350],
    ]);
    // без гнізд було б 50, 82, 318, 350; крайні мініфікси Ø 5 зсуваються углиб на 16
    // (8 — ближче за 15 / 2 + 5 / 2 + 2 мм перемички)
    const other = h.filter(e => e.side !== cams[0].side && e.x === 648);
    expect(other.map(e => e.y)).toEqual([66, 82, 318, 334]);
  });

  it('кришка над боковинами: торець боковини — у пласті кришки, ексцентрик — у боковині з внутрішнього боку', () => {
    const top = box('part.top', 0, 682, 0, 600, 18, 400);
    const side = box('part.side', 0, 0, 0, 18, 682, 400);
    const F = frames([side, top], [panel('part.side', 682, 400), panel('part.top', 600, 400)]);
    const { holes } = jointHoles(F);
    // боковина: верхній торець — b1 (a = 682 по y); ексцентрик у пласті f1 (до середини кришки), 682 - 34
    expect(holes.get(F[0]).slice(0, 2)).toEqual([
      { side: 'b1', x: 682, y: 50, z: 9, d: 8, depth: 34, use: 'bolt' },
      { side: 'f1', x: 648, y: 50, d: 15, depth: 14, use: 'cam' },
    ]);
    // кришка: нижня пласть, вісь — посередині боковини (x = 9)
    expect(holes.get(F[1])[0]).toEqual({ side: 'f2', x: 9, y: 50, d: 5, depth: 12, use: 'boltScrew' });
  });
});

describe('holesByPlate', () => {
  it('потовщена кришка між боковинами: кріпиться нижня плита, верхня — без отворів', () => {
    const top = box('part.top', 18, 664, 0, 564, 36, 400, { stack: 2 });
    const F = frames([LEFT, RIGHT, top], [SIDES, panel('part.top', 564, 400, 2)]);
    const own = jointHoles(F).holes.get(F[2]);
    // вісь кріплення — посередині нижньої плити: z = 9; ексцентрик — у нижній пласті
    expect(own.filter(h => h.z !== undefined).every(h => h.z === 9)).toBe(true);
    const [lower, upper] = holesByPlate(F[2], own);
    expect(lower).toEqual(own);
    expect(upper).toEqual([]);
  });

  it('отвір у торці верхньої плити — їй, z від її нижньої пласті; пласть f1 — верхній', () => {
    const top = box('part.top', 18, 664, 0, 564, 36, 400, { stack: 2 });
    const [f] = frames([top], [panel('part.top', 564, 400, 2)]);
    const end = { side: 'b1', x: 564, y: 50, z: 27, d: 8, depth: 34 };
    const face = { side: 'f1', x: 34, y: 50, d: 15, depth: 14 };
    expect(holesByPlate(f, [end, face])).toEqual([[], [{ ...end, z: 9 }, face]]); // 27 - 18
  });
});
