import { describe, it, expect } from 'vitest';
import { createProject } from './project-format.js';
import { presetProject } from './presets.js';
import { projectReport, projectGeometry } from './export.js';
import { getType } from './registry.js';

const NO_BACK = { back: { enabled: false, color: 'white' } };
const make = (type, extra = {}) =>
  createProject(type, {
    W: 1000,
    H: 2000,
    D: 600,
    plinth: 100,
    sections: [{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }],
    settings: NO_BACK,
    ...extra,
  });
const build = s => {
  const L = getType(s.type).layout(s);
  return { L, G: projectGeometry(s, L), R: projectReport(s) };
};
const plinths = G => G.boxes.filter(b => b.key === 'part.plinth');
const count = (R, key) => R.P.items.filter(i => i.key === key).reduce((n, i) => n + i.q, 0);
const panelCount = (R, key) => R.P.panels.filter(p => p.key === key).reduce((n, p) => n + p.q, 0);

describe.each(['wardrobe', 'shelving'])('задня цокольна планка: %s', type => {
  it('без задньої стінки — друга планка, втоплена від заднього краю, як передня від переднього', () => {
    const { G, R } = build(make(type));
    // передня: 600 - 18 - 30 = 552; задня: 30
    expect(plinths(G).map(b => b.z)).toEqual([552, 30]);
    expect(plinths(G).map(b => [b.w, b.h, b.d])).toEqual([
      [964, 91, 18], // 1000 - 2 × 18; 100 - 8 (ніжки в торці боковин) - 1
      [964, 91, 18],
    ]);
    expect(panelCount(R, 'part.plinth')).toBe(2);
  });

  it('із задньою стінкою — лише передня', () => {
    const { G, R } = build(make(type, { settings: undefined }));
    expect(plinths(G).map(b => b.z)).toEqual([552]);
    expect(panelCount(R, 'part.plinth')).toBe(1);
  });

  it('без основи планок немає', () => {
    expect(plinths(build(make(type, { plinth: 0 })).G)).toEqual([]);
  });

  it('без ніжок — по 2 шканти з кожного боку кожної планки', () => {
    const front = build(make(type, { settings: undefined })).R;
    const both = build(make(type)).R;
    expect(count(both, 'part.dowel') - count(front, 'part.dowel')).toBe(4);
    both.P.panels.filter(p => p.key === 'part.plinth').forEach(p => expect(p.holes).toHaveLength(4));
  });

  it('на ніжках — задні ніжки перед задньою планкою, кліпси на обох планках', () => {
    const s = make(type, { base: 'legs' });
    const { L, G, R } = build(s);
    const legs = count(R, 'part.leg');
    expect(count(R, 'part.plinthClip')).toBe(legs); // кожна ніжка тримає свою планку
    expect(count(R, 'part.clipScrew')).toBe(2 * legs);
    // задня планка 30…48, задня ніжка — через 10 мм: від 58
    const plates = G.boxes.filter(b => b.key === 'part.leg' && b.w === 40 && b.d === 40);
    expect(Math.min(...plates.map(b => b.z))).toBe(58);
    const rearHoles = G.bores.filter(b => b.use === 'plinthClip' && b.z === 48);
    expect(rearHoles).toHaveLength(legs); // по 2 на кліпсу, кліпс — половина ніжок
    expect(rearHoles.every(b => b.dir === -1)).toBe(true);
    expect(L.errs).toEqual([]);
  });
});

it('пресети без задньої стінки — без помилок', () => {
  for (const id of ['wardrobe.wardrobe', 'wardrobe.wardrobe2', 'wardrobe.komod', 'wardrobe.penal']) {
    const s = { ...presetProject(id), settings: NO_BACK };
    expect(build(s).R.errs).toEqual([]);
  }
});
