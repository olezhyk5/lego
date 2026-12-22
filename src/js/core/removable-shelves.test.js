import { describe, it, expect } from 'vitest';
import { createProject } from './project-format.js';
import { projectReport, projectGeometry } from './export.js';
import { getType } from './registry.js';
import { clone } from '../utils/helpers.js';
import { isRemovable, removableCount } from './common/removable-shelves.js';

// Стелаж 800 × 1000 × 350 на цоколі 60, дві секції по 373 мм: (800 - 3 × 18) / 2
const shelving = (...counts) =>
  createProject('shelving', {
    W: 800,
    H: 1000,
    D: 350,
    plinth: 60,
    sections: counts.map(count => ({ width: 'auto', zones: [{ type: 'shelves', count, height: 'auto' }] })),
  });
const geometryOf = s => projectGeometry(s, getType(s.type).layout(s));
const holesOf = (s, key) =>
  projectReport(s)
    .P.panels.filter(p => p.key === key)
    .flatMap(p => Array(p.q).fill((p.holes ?? []).filter(h => h.d === 5 && h.depth === 8)));

describe('які полиці зони знімні', () => {
  it('через одну, рахуючи знизу', () => {
    expect([0, 1, 2, 3].map(isRemovable)).toEqual([true, false, true, false]);
    expect([1, 2, 3, 4, 5].map(removableCount)).toEqual([1, 1, 2, 2, 3]);
  });

  it('з двох полиць знімна нижня', () => {
    const { boxes } = geometryOf(shelving(2));
    const y = key => boxes.find(b => b.key === key).y;
    expect(y('part.removableShelf')).toBeLessThan(y('part.shelf'));
  });
});

describe('кріплення, задане для кожної полиці', () => {
  const withMounts = mounts => {
    const s = shelving(3);
    s.sections[0].zones[0].mounts = mounts;
    return s;
  };
  const count = (s, key) =>
    projectReport(s)
      .P.panels.filter(p => p.key === key)
      .reduce((sum, p) => sum + p.q, 0);
  const supports = s => projectReport(s).P.items.find(h => h.key === 'part.shelfSupport')?.q ?? 0;

  it('усі на мініфіксах: тримачів немає', () => {
    const s = withMounts(['minifix', 'minifix', 'minifix']);
    expect(count(s, 'part.shelf')).toBe(3);
    expect(count(s, 'part.removableShelf')).toBe(0);
    expect(supports(s)).toBe(0);
  });

  it('усі на тримачах: по 4 на полицю', () => {
    const s = withMounts(['support', 'support', 'support']);
    expect(count(s, 'part.shelf')).toBe(0);
    expect(count(s, 'part.removableShelf')).toBe(3);
    expect(supports(s)).toBe(12); // 3 × 4
  });

  it('список — знизу вгору; коротший доповнюється значеннями за замовчуванням', () => {
    // знизу: мініфікси, далі за замовчуванням мініфікси (2-га) й тримачі (3-тя)
    const s = withMounts(['minifix']);
    const { boxes } = geometryOf(s);
    const y = key => boxes.filter(b => b.key === key).map(b => b.y);
    expect(y('part.removableShelf')).toHaveLength(1);
    expect(y('part.removableShelf')[0]).toBeGreaterThan(Math.max(...y('part.shelf')));
  });

  it('пенал кухні', () => {
    const s = createProject('kitchen', {
      H: 720,
      D: 560,
      legs: 100,
      modules: [
        {
          width: 600,
          type: 'tall',
          zones: [{ type: 'shelves', count: 2, height: 'auto', mounts: ['minifix', 'minifix'] }],
        },
      ],
    });
    expect(count(s, 'part.removableShelf')).toBe(0);
    expect(supports(s)).toBe(0);
  });
});

describe('знімні полиці в специфікації', () => {
  const s = shelving(3, 1);
  const { P } = projectReport(s);
  const rows = key => P.panels.filter(p => p.key === key);

  it('вужчі за проріз на 1 мм з кожного боку, без отворів', () => {
    // секції (800 - 3 × 18) / 2 = 373; знімних 2 + 1
    expect(rows('part.removableShelf')).toMatchObject([{ a: 371, b: 346, q: 3 }]);
    expect(rows('part.removableShelf')[0].holes).toBeUndefined();
    expect(rows('part.shelf').reduce((n, p) => n + p.q, 0)).toBe(1);
  });

  it('4 полицетримачі на знімну полицю', () => {
    expect(P.items.find(i => i.key === 'part.shelfSupport').q).toBe(12);
  });
});

describe('отвори під полицетримачі', () => {
  it('Ø 5 × 8 у стінках секції: по два на кожну знімну полицю, 50 мм від країв полиці', () => {
    const s = shelving(1, 1);
    // боковини по одній полиці, перегородка — з двох боків
    expect(holesOf(s, 'part.side').map(h => h.length)).toEqual([2, 2]);
    expect(holesOf(s, 'part.divider').map(h => h.length)).toEqual([4]);
    const [left] = holesOf(s, 'part.side');
    // боковина: y — від заднього торця: 50 і 346 (глибина полиці) - 50 = 296
    expect(left.map(h => h.y).sort((a, b) => a - b)).toEqual([50, 296]);
  });

  it('вісь отвору на 3,4 мм нижче полиці (радіус силіконового ковпачка)', () => {
    const G = geometryOf(shelving(1));
    const shelf = G.boxes.find(b => b.key === 'part.removableShelf');
    const bores = G.bores.filter(b => b.d === 5);
    expect(bores).toHaveLength(4);
    bores.forEach(b => expect(b.y).toBeCloseTo(shelf.y - 3.4));
    expect([...new Set(bores.map(b => b.z))]).toEqual([50, 296]); // 346 - 50
  });
});

describe('пенал кухні', () => {
  const s = createProject('kitchen', {
    H: 720,
    D: 560,
    legs: 100,
    modules: clone([{ width: 600, type: 'tall', zones: [{ type: 'shelves', count: 3, height: 'auto' }] }]),
  });

  it('дві з трьох полиць знімні, на 8 тримачах', () => {
    const { P } = projectReport(s);
    // 600 - 2 × 18 = 564; знімна на 2 мм вужча; 560 - 4
    expect(P.panels.filter(p => p.key === 'part.removableShelf')).toMatchObject([{ a: 562, b: 556, q: 2 }]);
    expect(P.items.find(i => i.key === 'part.shelfSupport').q).toBe(8);
  });
});
