import { describe, it, expect } from 'vitest';
import { getType } from './registry.js';
import { expectGeometryMatchesParts } from './test-fixtures.js';
import { MATERIALS } from '../config/materials.js';
import { createProject } from './project-format.js';
import { projectReport, projectGeometry, projectHoleMarks } from './export.js';
import { seamCount, isSplit } from './common/split.js';
import { projectAssembly } from './assembly/index.js';

const section = (zones = [{ type: 'shelves', count: 2, height: 'auto' }]) => ({ width: 'auto', zones });
const wide = (over = {}, n = 4, type = 'wardrobe') =>
  createProject(type, { W: 3000, H: 2400, D: 600, plinth: 100, sections: Array.from({ length: n }, section), ...over });

const rows = (R, key) => R.P.panels.filter(p => p.key === key);
const count = list => list.reduce((n, p) => n + p.q, 0);
const item = (R, key) => R.P.items.filter(i => i.key === key).reduce((n, i) => n + i.q, 0);
const keys = list => list.map(m => m.key);

describe('поділ на два корпуси', () => {
  it('лише ширше за 2700 мм і щонайменше з двома секціями', () => {
    expect(isSplit({ W: 2700, sections: [1, 2] })).toBe(false);
    expect(isSplit({ W: 2701, sections: [1, 2] })).toBe(true);
    expect(isSplit({ W: 3000, sections: [1] })).toBe(false);
    const R = projectReport(wide({}, 1));
    expect(keys(R.warns)).toContain('check.splitNoSection');
    expect(rows(R, 'part.joinSide')).toEqual([]);
  });

  it('парна кількість секцій — навпіл, непарна — межа, найближча до середини', () => {
    expect(seamCount(3000, [700, 700, 700, 700])).toBe(2);
    expect(seamCount(3000, [300, 300, 300, 2000])).toBe(2);
    // площини стику: після 1-ї секції 18 + 1400 + 18 = 1436, після 2-ї — 1854; середина 1500
    expect(seamCount(3000, [1400, 400, 1000])).toBe(1);
    expect(seamCount(3000, [500, 900, 1400])).toBe(2);
  });

  it('дві стикові боковини замість перегородки; кришка, дно, цоколь і задня стінка — по частині на корпус', () => {
    const R = projectReport(wide());
    // авто: (3000 - 36 - 3 × 18 - 18) / 4 = 723
    expect(R.L.secs.map(c => c.w)).toEqual([723, 723, 723, 723]);
    // 18 + 2 × 723 + 2 × 18 = 1500
    expect(R.L.seam).toEqual({ k: 2, x: 1500 });
    expect(count(rows(R, 'part.divider'))).toBe(2);
    // від дна (100 + 18) до кришки (2400 - 18), глибина — як у перегородок
    const walls = rows(R, 'part.joinSide');
    expect(count(walls)).toBe(2);
    walls.forEach(p => expect([p.a, p.b]).toEqual([2264, 600]));
    // 1500 - 18
    for (const key of ['part.top', 'part.bottom', 'part.plinth']) {
      expect(count(rows(R, key))).toBe(2);
      rows(R, key).forEach(p => expect(p.a).toBe(1482));
    }
    // 1500 - 4
    expect(count(rows(R, 'part.back'))).toBe(2);
    rows(R, 'part.back').forEach(p => expect(p.b).toBe(1496));
    // ceil(2 × (1500 + 2400) / 130) = 60 на корпус
    expect(item(R, 'part.backScrew')).toBe(120);
    expect(item(R, 'part.connector')).toBe(8);
  });

  it('боковини стоять на дні, кришка лежить на них при кришці між боковинами й над ними', () => {
    for (const top of [undefined, { mount: 'over', double: false }, { mount: 'between', double: true }]) {
      const s = wide(top ? { top } : {});
      const R = projectReport(s);
      const G = projectGeometry(s, R.L);
      const walls = G.boxes.filter(b => b.key === 'part.joinSide');
      const tops = G.boxes.filter(b => b.key === 'part.top');
      const bottom = G.boxes.find(b => b.key === 'part.bottom');
      expect(walls.map(b => [b.x, b.w])).toEqual([
        [1482, 18],
        [1500, 18],
      ]);
      walls.forEach((w, i) => {
        expect(w.y).toBe(bottom.y + bottom.h);
        expect(w.y + w.h).toBe(tops[i].y);
        expect(tops[i].x).toBeLessThanOrEqual(w.x);
        expect(tops[i].x + tops[i].w).toBeGreaterThanOrEqual(w.x + w.w);
      });
    }
  });

  it('стоїть на регульованих ніжках біля стику; цоколь поза межами опор замінюється з попередженням', () => {
    const s = wide({ plinth: 60 });
    const R = projectReport(s);
    expect(keys(R.warns)).toContain('check.splitPlinth');
    expect(s.plinth).toBe(60);
    expect(R.L.carcass.base).toBe('legs');
    expect(R.L.shell.plinth).toBe(90);
    expect(R.L.legs).toContain(1460);
    expect(R.L.legs).toContain(1500);
    expect(item(R, 'part.leg')).toBe(2 * R.L.legs.length);
    expect(item(R, 'part.plinthClip')).toBe(R.L.legs.length);
  });

  it('стяжки: по 8 отворів Ø 5 у кожній боковині, стяжки обходять полиці', () => {
    const s = wide();
    const R = projectReport(s);
    const holes = rows(R, 'part.joinSide').flatMap(p =>
      Array.from({ length: p.q }, () => (p.holes ?? []).filter(h => h.use === 'connector')),
    );
    expect(holes.map(h => h.length)).toEqual([8, 8]);
    holes.flat().forEach(h => expect([h.d, h.depth]).toEqual([5, 18]));
    const G = projectGeometry(s, R.L);
    const shelves = G.boxes.filter(b => b.key === 'part.shelf' || b.key === 'part.removableShelf');
    G.bores
      .filter(h => h.use === 'connector')
      .forEach(h => shelves.forEach(b => expect(h.y + 5 <= b.y || h.y - 5 >= b.y + b.h).toBe(true)));
    expect(projectHoleMarks(s, R.L, G).length).toBeGreaterThan(0);
  });

  it('стики до стикових боковин — завжди на конфірматах, до видимих зовнішніх — на мініфіксах', () => {
    const R = projectReport(wide());
    const used = key => rows(R, key).flatMap(p => (p.holes ?? []).map(h => h.use));
    expect(used('part.joinSide')).toContain('confirmat');
    expect(used('part.joinSide')).not.toContain('boltScrew');
    expect(used('part.side')).toContain('boltScrew');
    expect(used('part.side')).not.toContain('confirmat');
  });

  it('двері на стику перекривають кожні свою боковину', () => {
    const R = projectReport(wide({ doors: 'hinged' }));
    const left = R.L.doors.filter(d => d.sec === 1);
    const right = R.L.doors.filter(d => d.sec === 2);
    // край — площина стику мінус / плюс 2 мм, петлі накладні
    expect(Math.max(...left.map(d => d.x + d.w))).toBe(1498);
    expect(Math.min(...right.map(d => d.x))).toBe(1502);
    [left.at(-1), right[0]].forEach(d => expect(d.mount).toBe('overlay'));
  });

  it('спільна верхня зона — полиця й двері на кожен корпус', () => {
    const R = projectReport(wide({ doors: 'hinged', topZone: { height: 400 } }));
    expect(count(rows(R, 'part.topZoneShelf'))).toBe(2);
    // 1500 - 2 × 18
    rows(R, 'part.topZoneShelf').forEach(p => expect(p.a).toBe(1464));
  });

  it('стелаж ділиться так само', () => {
    const R = projectReport(wide({}, 4, 'shelving'));
    expect(count(rows(R, 'part.joinSide'))).toBe(2);
    expect(item(R, 'part.connector')).toBe(8);
  });

  it('інструкція: два корпуси й крок зі стяжками', () => {
    const A = projectAssembly(wide());
    const connect = A.steps.find(step => step.id === 'connect');
    expect(connect.title.key).toBe('assembly.connect.titleSplit');
    expect(connect.items.map(r => r.q)).toEqual([8]);
    // по 60 шурупів задньої стінки на корпус
    const backs = A.steps.filter(step => step.id === 'back');
    expect(backs.map(step => step.items.map(r => r.q))).toEqual([[60], [60]]);
    expect(A.steps.some(step => step.id === 'other')).toBe(false);
  });
});

const drawers = { type: 'drawers', count: 3, height: 600 };
const rod = { type: 'rod', height: 'auto' };
const full = over => ({
  ...wide(over),
  sections: [
    section([{ type: 'shelves', count: 4, height: 'auto' }, drawers]),
    section([rod, drawers]),
    section([{ type: 'pulloutRod', height: 'auto' }, drawers]),
    section([{ type: 'shelves', count: 6, height: 'auto' }]),
    section([rod]),
  ],
  W: 3600,
});

describe.each([
  ['без дверей', {}],
  ['розпашні', { doors: 'hinged' }],
  ['видимі боковини', { doors: 'hinged', hingedStyle: 'visible' }],
  ['розсувні', { doors: 'sliding' }],
  ['без задньої стінки', { settings: { back: { enabled: false, color: 'white' } } }],
  ['кришка над боковинами, верхня зона', { top: { mount: 'over', double: true }, topZone: { height: 400 } }],
  ['невидимі боковини', { settings: { sides: { left: false, right: false } } }],
  ['мілка', { D: 300 }],
])('поділений виріб: %s', (_, over) => {
  const s = full(over);
  const R = projectReport(s);

  it('геометрія = специфікація поштучно', () => {
    const type = getType(s.type);
    expectGeometryMatchesParts(type.geometry(s, R.L), type.parts(s, R.L));
  });

  it('отвори в пластях не перетинаються', () => {
    R.P.panels.forEach(p => {
      const t = p.t ?? MATERIALS[p.mat].t;
      const face = (p.holes ?? []).filter(h => h.side === 'f1' || h.side === 'f2');
      face.forEach((a, i) =>
        face.slice(i + 1).forEach(b => {
          if (a.side !== b.side && a.depth + b.depth < t) return;
          const gap = Math.hypot(a.x - b.x, a.y - b.y) - (a.d + b.d) / 2;
          expect(gap, `${p.key} ${JSON.stringify([a, b])}`).toBeGreaterThan(0);
        }),
      );
    });
  });

  it('8 стяжок, їхні головки не впираються в деталі на боковинах', () => {
    const G = projectGeometry(s, R.L);
    const holes = G.bores.filter(h => h.use === 'connector');
    expect(holes).toHaveLength(16);
    holes.forEach(h => {
      const on = G.boxes.filter(
        b => b.move === undefined && b.key !== 'part.joinSide' && Math.abs((h.dir > 0 ? b.x + b.w : b.x) - h.x) < 1.5,
      );
      on.forEach(b => {
        const hit = h.y + 5 > b.y && h.y - 5 < b.y + b.h && h.z + 5 > b.z && h.z - 5 < b.z + b.d;
        expect(hit, `${b.key} ${h.y} ${h.z}`).toBe(false);
      });
    });
  });
});
