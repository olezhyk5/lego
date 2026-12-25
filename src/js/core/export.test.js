import { describe, it, expect } from 'vitest';
import {
  fileBase,
  panelSize,
  projectReport,
  projectGeometry,
  projectEdgeMarks,
  projectHoleMarks,
  holeCount,
} from './export.js';
import { presetIds, presetProject as presetOf } from './presets.js';
import { getType } from './registry.js';
import { applyBackParts } from './common/back.js';
import { edgeKinds } from './common/edge-marks.js';
import { settingsOf } from './settings.js';
import { presetProject, PLINTH } from './test-fixtures.js';

describe('імена та розміри', () => {
  it('fileBase', () => expect(fileBase(presetProject('wardrobe', PLINTH))).toBe('shafa-1800x2400x600'));
  it('panelSize', () => expect(panelSize({ a: 2400, b: 600 })).toBe('2400 × 600'));
});

describe('projectReport — виробничі попередження', () => {
  it('задня стінка ширша за лист ДВП: W 2500, H 2400', () => {
    // задня стінка (2400 - 2 - 80) × (2500 - 4) = 2318 × 2496; лист 2800 × 2070: 2496 > 2070 і 2318 > 2070
    const R = projectReport({ ...presetProject('wardrobe', PLINTH), W: 2500 });
    expect(R.warns).toContainEqual(
      expect.objectContaining({ key: 'check.panelTooBig', params: expect.objectContaining({ a: 2318, b: 2496 }) }),
    );
  });

  it('боковина вища за робочу площу ДСП: H 2800 > 2780', () => {
    const R = projectReport({ ...presetProject('penal', PLINTH), H: 2800 });
    expect(R.warns).toContainEqual(
      expect.objectContaining({
        key: 'check.panelTooBig',
        params: expect.objectContaining({ part: { key: 'part.side' } }),
      }),
    );
  });

  it('errs і warns типу теж у звіті', () => {
    const R = projectReport({ ...presetProject('wardrobe', PLINTH), W: 200 });
    expect(R.errs.map(e => e.key)).toContain('check.tooSmall');
  });
});

describe('projectReport — елементи', () => {
  it('шурупи задньої стінки й тримачів штанги, конфірмати й шурупи шухляд — поряд у кінці елементів', () => {
    const keys = projectReport(presetProject('wardrobe', PLINTH)).P.items.map(i => i.key);
    expect(keys.slice(-6)).toEqual([
      'part.backScrew',
      'part.rodScrew',
      'part.runnerScrew',
      'part.drawerConfirmat',
      'part.drawerBottomScrew',
      'part.drawerFrontScrew',
    ]);
  });
});

describe('projectHoleMarks — невидимі боковини', () => {
  it('тумба без лівої боковини: у 3D ті самі отвори, що в специфікації (без ексцентриків ліворуч)', () => {
    const s = { ...presetOf('wardrobe.tumba'), settings: { sides: { left: false, right: true } } };
    const L = getType(s.type).layout(s);
    const marks = projectHoleMarks(s, L, projectGeometry(s, L));
    const all = projectReport(s).P.panels.flatMap(p =>
      Array(p.q)
        .fill(p.holes ?? [])
        .flat(),
    );
    expect(marks).toHaveLength(all.length);
    expect(marks.filter(m => m.r === 7.5)).toHaveLength(6); // ексцентрики Ø 15 лише праворуч: кришка, дно, 1 полиця (друга знімна) × 2
    expect(marks.filter(m => m.r === 3.5)).toHaveLength(6); // конфірмати Ø 7 ліворуч
  });
});

const BOTH = { visible: 1, hidden: 0.4 };

// Кожен кромкований торець специфікації має рівно одну смужку в 3D
describe.each(presetIds())('пресет %s', id => {
  it('смужок стільки, скільки кромкованих торців (видимих і невидимих)', () => {
    const s = { ...presetOf(id), settings: { edges: BOTH } };
    const L = getType(s.type).layout(s);
    const G = projectGeometry(s, L);
    const marks = projectEdgeMarks(s, L, G);
    const { panels } = applyBackParts(getType(s.type).parts(s, L), settingsOf(s).back);
    const count = kind =>
      panels.reduce((n, p) => n + p.q * Object.values(edgeKinds(p, BOTH)).filter(k => k === kind).length, 0);
    expect(marks.filter(m => m.kind === 'visible').length).toBe(count('visible'));
    expect(marks.filter(m => m.kind === 'hidden').length).toBe(count('hidden'));
  });

  it('отвори: у 3D по циліндру на кожен отвір кожної штуки (разом зі стиками на мініфіксах); у межах плити', () => {
    const s = presetOf(id);
    const { L, P } = projectReport(s);
    const G = projectGeometry(s, L);
    const { panels } = P;
    expect(projectHoleMarks(s, L, G)).toHaveLength(panels.reduce((n, p) => n + p.q * holeCount(p), 0));
    panels.forEach(p =>
      (p.holes ?? []).forEach(h => {
        expect(h.x).toBeGreaterThanOrEqual(0);
        expect(h.x).toBeLessThanOrEqual(p.a);
        expect(h.y).toBeGreaterThanOrEqual(0);
        expect(h.y).toBeLessThanOrEqual(p.b);
        if (h.z !== undefined) expect(h.z).toBeLessThan(p.t ?? 18);
      }),
    );
  });
});
