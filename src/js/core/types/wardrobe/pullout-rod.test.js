import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList, describe as describeSections } from './parts.js';
import { annotations } from './annotations.js';
import { pulloutRodLength } from './pullout-rod.js';
import { project, keys, expectGeometryMatchesParts } from '../../test-fixtures.js';

// Одна секція: W 600 → ширина 564 (600 - 2*18); H 2000, цоколь 80 → верх зони 1982, висота 1884 (1982 - 98)
const withRod = (dims = {}) =>
  project([{ width: 'auto', zones: [{ type: 'pulloutRod', height: 'auto' }] }], { W: 600, D: 400, ...dims });
const rodItem = s => partsList(s, computeLayout(s)).items.find(p => p.key === 'part.pulloutRod');
const warnKeys = s => keys(computeLayout(s).warns);

describe('pulloutRodLength', () => {
  it('найближча менша довжина з кроком 50 мм, не довша за 500', () => {
    expect(pulloutRodLength(400)).toBe(350); // 400 - 20 = 380 → 350
    expect(pulloutRodLength(370)).toBe(350); // 370 - 20 = 350 — рівно
    expect(pulloutRodLength(369)).toBe(300); // 349 → 300
    expect(pulloutRodLength(800)).toBe(500);
    expect(pulloutRodLength(10)).toBe(0);
  });
});

describe('зона pulloutRod — специфікація й підписи', () => {
  it('одна штанга на зону, без плит', () => {
    const s = withRod();
    expect(rodItem(s)).toEqual({
      key: 'part.pulloutRod',
      size: { key: 'itemSize.pulloutRod', params: { l: 350 } },
      q: 1,
      color: 'chrome',
    });
    const empty = project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], { W: 600, D: 400 });
    expect(partsList(s, computeLayout(s)).panels).toEqual(partsList(empty, computeLayout(empty)).panels);
  });

  it('під купе довжина рахується від втопленої глибини', () => {
    expect(rodItem({ ...withRod({ D: 500 }), doors: 'sliding' }).size.params.l).toBe(350); // 500 - 100 - 20 = 380 → 350
  });

  it('опис і підпис у 3D', () => {
    const s = withRod();
    const L = computeLayout(s);
    expect(describeSections(s, L)[0].children).toEqual([{ key: 'describe.pulloutRod', params: { h: 1884 } }]);
    expect(annotations(s, L, { sel: 0 }).labels[0].lines).toEqual([
      expect.objectContaining({ key: 'viewer.label.pulloutRod' }),
      '1884',
    ]);
  });
});

describe('зона pulloutRod — геометрія', () => {
  it('з широкої рейки під плитою висувається вузька зі штангою', () => {
    const s = withRod();
    const L = computeLayout(s);
    const G = modelGeometry(s, L);
    // вісь секції 18 + 564/2 = 300; z = (400 - 350) / 2 = 25
    expect(G.boxes.filter(b => b.key === 'part.pulloutRod')).toEqual([
      { key: 'part.pulloutRod', kind: 'hardware', look: 'rodChrome', x: 285, y: 1967, z: 25, w: 30, h: 15, d: 350 },
      // вузька всередині широкої: 300 - 16/2, низ 1982 - 12, спереду виступає на 2
      { key: 'part.pulloutRod', kind: 'hardware', look: 'steel', x: 292, y: 1970, z: 25, w: 16, h: 9, d: 352, move: 0 },
    ]);
    const rods = G.rods.filter(r => r.key === 'part.pulloutRod');
    expect(rods[0]).toMatchObject({ x: 300, y: 1922, z: 25, len: 350, r: 12, axis: 'z', move: 0 }); // 1982 - 60
    // стійки від штанги до низу вузької рейки: 1922 + 48 = 1970
    expect(rods.slice(1)).toEqual([
      expect.objectContaining({ x: 300, y: 1922, z: 37, len: 48, axis: 'y', move: 0 }),
      expect.objectContaining({ x: 300, y: 1922, z: 363, len: 48, axis: 'y', move: 0 }),
    ]);
    expect(G.moves).toEqual([{ dir: [0, 0, 1], travel: 350 }]);
    expectGeometryMatchesParts(G, partsList(s, L));
  });
});

describe('зона pulloutRod — перевірки', () => {
  it('без попереджень у неглибокій шафі нормальної ширини', () => {
    expect(warnKeys(withRod())).toEqual([]);
  });

  it('вузька секція: від 500 мм', () => {
    expect(warnKeys(withRod({ W: 536 }))).not.toContain('check.pulloutRodNarrow'); // 536 - 36 = 500
    expect(warnKeys(withRod({ W: 535 }))).toContain('check.pulloutRodNarrow');
  });

  it('замала глибина: від 270 мм (250 + 20)', () => {
    expect(warnKeys(withRod({ D: 270 }))).not.toContain('check.pulloutRodShallow');
    expect(warnKeys(withRod({ D: 269 }))).toContain('check.pulloutRodShallow');
  });

  it('низька зона — те саме попередження, що й для звичайної штанги', () => {
    const s = withRod();
    s.sections[0].zones = [
      { type: 'pulloutRod', height: 700 },
      { type: 'empty', height: 'auto' },
    ];
    expect(warnKeys(s)).toContain('check.rodLow');
  });
});

describe('колір торцевої штанги (rodColor)', () => {
  const colored = rodColor => {
    const s = withRod();
    s.sections[0].zones[0].rodColor = rodColor;
    return s;
  };

  it('колір у специфікації; у моделі — рейка, штанга й стійки, вузька рейка лишається сталевою', () => {
    const s = colored('black');
    expect(rodItem(s).color).toBe('black');
    const G = modelGeometry(s, computeLayout(s));
    expect(G.boxes.filter(b => b.key === 'part.pulloutRod').map(b => b.look)).toEqual(['rodBlack', 'steel']);
    expect(G.rods.filter(r => r.key === 'part.pulloutRod').map(r => r.look)).toEqual(Array(3).fill('rodBlack'));
  });
});
