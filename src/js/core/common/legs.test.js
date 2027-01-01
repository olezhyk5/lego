import { describe, it, expect } from 'vitest';
import {
  legRows,
  legCount,
  legsLowWarning,
  legDepths,
  addLeg,
  addLegGeometry,
  LEG_HOLE_D,
  LEG_END_INSET,
} from './legs.js';
import { geometryBuilder } from './geometry-builder.js';
import { projectReport, projectGeometry } from '../export.js';
import { presetIds, presetProject } from '../presets.js';
import { createProject } from '../project-format.js';

describe('legRows', () => {
  it('обов’язкові ряди з кроком до 700 — без проміжних', () => {
    expect(legRows([0, 700])).toEqual([0, 700]);
    expect(legRows([0, 572, 1188, 1760])).toEqual([0, 572, 1188, 1760]);
  });

  it('проміжні ряди — рівномірно в кожному проміжку окремо', () => {
    expect(legRows([0, 701])).toEqual([0, 350.5, 701]); // 701 > 700 → 2 проміжки
    expect(legRows([0, 1500, 1800])).toEqual([0, 500, 1000, 1500, 1800]); // 1500 / 3 = 500; 300 — без змін
  });

  it('свій крок', () => expect(legRows([0, 900], 300)).toEqual([0, 300, 600, 900]));
  it('один ряд — як є', () => expect(legRows([10])).toEqual([10]));
});

describe('legCount і legsLowWarning', () => {
  it('по дві ніжки в ряду', () => expect(legCount([0, 500, 1000])).toBe(6));

  it.each([
    [60, { key: 'check.legsLow', params: { h: 60, min: 90 } }],
    [89.6, { key: 'check.legsLow', params: { h: 90, min: 90 } }], // показуємо округлене
    [90, null],
    [0, null], // без ніжок
  ])('висота %d → %j', (h, warn) => expect(legsLowWarning(h)).toEqual(warn));
});

describe('addLeg', () => {
  // h 100: пластина 4, п'ята 12, між ними 84 → корпус 84 * 0.6 = 50.4 (верх 50.4 * 0.3 = 15.12), гвинт 33.6
  const G = geometryBuilder();
  addLeg(G, 0, 40, 100);
  const { boxes, rods } = G.result();

  it('пластина під дном — бокс 40 × 40 угорі ніжки', () => {
    expect(boxes.map(({ kind, key, x, y, z, w, h, d }) => [kind, key, x, y, z, w, h, d])).toEqual([
      ['hardware', 'part.leg', 0, 96, 40, 40, 4, 40], // 100 - 4
    ]);
  });

  it('корпус, гвинт і п’ята — вертикальні циліндри по осі ніжки (20, 60), без щілин від підлоги до пластини', () => {
    const at = ({ key, look, x, y, z, len, r, axis }) => ({ key, look, x, y, z, len: +len.toFixed(2), r, axis });
    expect(rods.map(at)).toEqual([
      { key: 'part.leg', look: 'handle', x: 20, y: 80.88, z: 60, len: 15.12, r: 16, axis: 'y' }, // 96 - 15.12
      { key: 'part.leg', look: 'handle', x: 20, y: 45.6, z: 60, len: 35.28, r: 12, axis: 'y' }, // 12 + 33.6; 50.4 - 15.12
      { key: 'part.leg', look: 'rod', x: 20, y: 12, z: 60, len: 33.6, r: 5, axis: 'y' },
      { key: 'part.leg', look: 'handle', x: 20, y: 0, z: 60, len: 12, r: 17, axis: 'y' },
    ]);
  });

  it('низька ніжка стискається пропорційно: 20 → пластина 2, п’ята 3', () => {
    const L = geometryBuilder();
    addLeg(L, 0, 0, 20);
    const r = L.result();
    expect(r.boxes[0]).toMatchObject({ y: 18, h: 2 });
    expect(r.rods.at(-1)).toMatchObject({ y: 0, len: 3 });
    expect(r.rods.reduce((s, x) => s + x.len, 0) + 2).toBeCloseTo(20, 6);
  });
});

describe('addLegGeometry', () => {
  it('у ряду задня (40 від стінки: торці дна далеко, зсувати не треба) і передня (за цоколем: 554 - 40 - 10); по пластині й 4 циліндри на ніжку', () => {
    const G = geometryBuilder();
    addLegGeometry(G, [0, 760], 100, 554, { x0: -60, x1: 860, depth: 602 });
    const { boxes, rods } = G.result();
    expect(boxes.map(({ x, z }) => [x, z])).toEqual([
      [0, 40],
      [0, 504],
      [760, 40],
      [760, 504],
    ]);
    expect(rods).toHaveLength(16);
  });
});

describe('legDepths — шурупи оминають кріплення дна', () => {
  it('дно 600, ніжка впритул до торця: задня 40 → 32, передня за цоколем без змін', () => {
    // шурупи задньої на z 46 і 74: 46 — у гнізді ексцентрика на 50. Зсув +8: 54 — теж; -8: 38 і 66 — вільно
    // передня: 552 - 10 - 40 = 502, шурупи 508 і 536 між шкантом 518 і мініфіксом 550
    expect(legDepths(600, 552, 0)).toEqual({ rear: 32, front: 502 });
  });

  it('ніжка далеко від торця дна — без зсуву', () => {
    expect(legDepths(600, 552, 60)).toEqual({ rear: 40, front: 502 });
  });
});

describe('крайні ряди ніжок — відступ від боковин', () => {
  // найдальше кріплення торця дна — гніздо мініфікса: 34 + 7,5 = 41,5; + перемичка 2 + 1,25 - 6 = 38,75 → 40
  it('LEG_END_INSET = 40', () => expect(LEG_END_INSET).toBe(40));

  it('шафа 1200: крайні ніжки на 40 від боковин, задня не зсувається', () => {
    const zones = [{ type: 'empty', height: 'auto' }];
    const sections = [{ width: 'auto', zones }];
    for (const sides of [undefined, { left: false, right: false }]) {
      const s = createProject('wardrobe', { W: 1200, H: 2000, D: 600, plinth: 80, base: 'legs', sections });
      if (sides) s.settings = { sides };
      const legs = projectGeometry(s, projectReport(s).L).boxes.filter(b => b.key === 'part.leg');
      expect([...new Set(legs.map(b => b.x))].sort((a, b) => a - b)).toContain(58); // 18 + 40
      expect(Math.max(...legs.map(b => b.x))).toBe(1102); // 1200 - 18 - 40 - 40
      expect(Math.min(...legs.map(b => b.z))).toBe(40);
    }
  });
});

describe('отвори під шурупи ніжок', () => {
  it('addLeg: 4 отвори 2,5 × 12 знизу в дно, 6 мм від країв пластини 40 × 40', () => {
    const G = geometryBuilder();
    addLeg(G, 0, 40, 100);
    expect(G.result().bores).toEqual(
      [
        [6, 46],
        [6, 74], // 40 + 34
        [34, 46],
        [34, 74],
      ].map(([x, z]) => ({ x, y: 100, z, axis: 'y', dir: 1, d: 2.5, depth: 12, use: 'leg' })),
    );
  });

  // Габарит отвору в плиті a × b × t: [x0, x1, y0, y1, z0, z1]
  const extent = (h, p, t) => {
    const r = h.d / 2;
    const span = {
      f1: [h.x - r, h.x + r, h.y - r, h.y + r, t - h.depth, t],
      f2: [h.x - r, h.x + r, h.y - r, h.y + r, 0, h.depth],
      b2: [0, h.depth, h.y - r, h.y + r, h.z - r, h.z + r],
      b1: [p.a - h.depth, p.a, h.y - r, h.y + r, h.z - r, h.z + r],
      a2: [h.x - r, h.x + r, 0, h.depth, h.z - r, h.z + r],
      a1: [h.x - r, h.x + r, p.b - h.depth, p.b, h.z - r, h.z + r],
    };
    return span[h.side];
  };
  const overlap = (m, n) => [0, 2, 4].every(i => m[i] < n[i + 1] && n[i] < m[i + 1]);

  const checkBottoms = s => {
    const { P } = projectReport(s);
    const bottoms = P.panels.filter(p => p.key === 'part.bottom');
    const isLeg = h => h.side === 'f2' && h.d === 2.5;
    const screws = P.items.find(i => i.key === 'part.legScrew')?.q ?? 0;
    // кожному шурупу — отвір у дні
    expect(bottoms.reduce((n, p) => n + p.q * (p.holes ?? []).filter(isLeg).length, 0)).toBe(screws);
    bottoms.forEach(p =>
      (p.holes ?? [])
        .filter(isLeg)
        .forEach(a =>
          p.holes
            .filter(b => b !== a)
            .forEach(b =>
              expect(overlap(extent(a, p, 18), extent(b, p, 18)), JSON.stringify([p.a, p.b, a, b])).toBe(false),
            ),
        ),
    );
    return screws;
  };

  it.each(presetIds())('пресет %s: отвір на кожен шуруп, без перетину з кріпленнями дна', id => {
    checkBottoms(presetProject(id));
  });

  it('шафа на опорах різної глибини', () => {
    for (let D = 300; D <= 700; D += 25) {
      const zones = [{ type: 'empty', height: 'auto' }];
      const sections = [
        { width: 'auto', zones },
        { width: 'auto', zones },
      ];
      const s = createProject('wardrobe', { W: 1200, H: 2000, D, plinth: 80, base: 'legs', sections });
      expect(checkBottoms(s)).toBe(24); // 3 ряди × 2 ніжки × 4
    }
  });

  it('модулі кухні різної ширини', () => {
    for (let width = 150; width <= 1200; width += 25) {
      const modules = [{ width, type: 'doors', count: 1 }];
      checkBottoms(createProject('kitchen', { H: 720, D: 560, legs: 100, modules }));
    }
  });
});

describe('кліпси цоколя', () => {
  const clips = id => projectReport(presetProject(id)).P.items.find(i => i.key === 'part.plinthClip')?.q ?? 0;

  it('на цоколі без ніжок кліпс немає', () => {
    expect(clips('wardrobe.komod')).toBe(0);
  });

  // отвори під шурупи кліпс у плитах цоколя, з урахуванням кількості плит
  const plinths = s => projectReport(s).P.panels.filter(p => p.key === 'part.plinth');

  it.each(presetIds())('пресет %s: на кожен шуруп — отвір у цоколі', id => {
    const s = presetProject(id);
    const screws = projectReport(s).P.items.find(i => i.key === 'part.clipScrew')?.q ?? 0;
    expect(screws).toBe(2 * clips(id));
    expect(plinths(s).reduce((n, p) => n + p.q * (p.holes?.filter(h => h.d === LEG_HOLE_D).length ?? 0), 0)).toBe(
      screws,
    );
  });

  it.each(presetIds())('пресет %s: у 3D кожна кліпса — кільце на осі ніжки й планка впритул до цоколя', id => {
    const s = presetProject(id);
    const G = projectGeometry(s, projectReport(s).L);
    const of = (list, key) => list.filter(b => b.key === key);
    const rings = of(G.rods, 'part.plinthClip');
    expect(rings).toHaveLength(clips(id));
    const legs = of(G.rods, 'part.leg');
    rings.forEach(r => expect(legs.some(l => Math.abs(l.x - r.x) < 0.01 && Math.abs(l.z - r.z) < 0.01)).toBe(true));
    // планка, 2 бортики й перемичка; три з них торкаються цоколя
    const boxes = of(G.boxes, 'part.plinthClip');
    expect(boxes).toHaveLength(4 * rings.length);
    const touch = (a, b) =>
      ['x', 'y', 'z'].every((k, i) => {
        const size = ['w', 'h', 'd'][i];
        return a[k] <= b[k] + b[size] + 0.01 && b[k] <= a[k] + a[size] + 0.01;
      });
    const planks = of(G.boxes, 'part.plinth');
    expect(boxes.filter(b => planks.some(p => touch(b, p)))).toHaveLength(3 * rings.length);
  });

  it('шафа 1800: пари отворів ззаду планки навпроти осей передніх ніжок', () => {
    // осі ніжок 78, 591, 1209, 1722 від лівого краю корпусу, планка — з 18: 60, 573, 1191, 1704; ± 22,75 / 2 = 11,375
    // висота планки 100 - 8 - 1 = 91, отвори посередині
    const [p] = plinths(presetProject('wardrobe.wardrobe'));
    expect(p.b).toBe(91);
    expect(p.holes.map(h => h.x)).toEqual([48.6, 71.4, 561.6, 584.4, 1179.6, 1202.4, 1692.6, 1715.4]);
    p.holes.forEach(h => expect(h).toMatchObject({ side: 'f2', y: 45.5, d: 2.5, depth: 12 }));
  });

  it('кутові кухні: по одній на передню ніжку, крім тих, перед якими немає планки', () => {
    // Г-подібна: 4 модулі × 2 ряди + 2 на плечах кутового (ніжка у внутрішньому куті — без кліпси)
    expect(clips('kitchen.cornerL')).toBe(10);
    // П-подібна: 5 модулів × 2 + 2 у Г-подібному куті + 2 у глухому (третій ряд — за сусідньою стіною)
    expect(clips('kitchen.cornerU')).toBe(14);
  });
});

describe('втоплення цоколя', () => {
  const report = plinthSetback => {
    const s = { ...presetProject('wardrobe.wardrobe2'), ...(plinthSetback !== undefined && { plinthSetback }) };
    const r = projectReport(s);
    const G = projectGeometry(s, r.L);
    return { s, r, G };
  };
  const plankZ = ({ G }) => G.boxes.find(b => b.key === 'part.plinth').z;
  const frontLegZ = ({ G }) => Math.max(...G.rods.filter(b => b.key === 'part.leg').map(b => b.z));
  const bottomHoles = ({ r }) => r.P.panels.filter(p => p.key === 'part.bottom').map(p => p.holes);

  it('немає поля — 30 мм від переднього краю', () => {
    const d = report();
    expect(plankZ(d)).toBe(d.s.D - 30 - 18); // задня площина планки: відступ і товщина плити
  });

  it('планка, передні опори й отвори в дні зсуваються разом', () => {
    const [a, b] = [report(), report(80)];
    expect(plankZ(a) - plankZ(b)).toBe(50); // 80 - 30
    expect(frontLegZ(a) - frontLegZ(b)).toBeCloseTo(50);
    expect(bottomHoles(b)).not.toEqual(bottomHoles(a));
  });

  it('надто глибоке втоплення — попередження', () => {
    const { s } = report();
    // передня опора заходить на задню, коли D - 18 - відступ < 40 + 2 × 40 + 10 = 130
    const warns = plinthSetback => report(plinthSetback).r.L.warns.map(w => w.key);
    expect(warns(s.D - 148)).not.toContain('check.plinthDeep');
    expect(warns(s.D - 147)).toContain('check.plinthDeep');
  });
});
