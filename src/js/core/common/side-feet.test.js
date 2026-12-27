import { describe, it, expect } from 'vitest';
import {
  sideFeetPerSide,
  sideFeetZ,
  addSideFeetParts,
  addSideFeetGeometry,
  FOOT_HOLE_D,
  FOOT_HOLE_DEPTH,
  SIDE_FOOT_OUT,
} from './side-feet.js';
import { partsBuilder } from './parts-builder.js';
import { geometryBuilder } from './geometry-builder.js';
import { projectReport } from '../export.js';
import { presetProject } from '../presets.js';

describe('ніжки в торці боковин', () => {
  it('отвір під муфту Ø 8 × 22 (різьба ніжки 21 + 1), опора 8 мм під торцем (з запасом: у виробників 7 або 8)', () => {
    expect([FOOT_HOLE_D, FOOT_HOLE_DEPTH]).toEqual([8, 22]);
    expect(SIDE_FOOT_OUT).toBe(8);
  });

  it.each([
    [600, 2],
    [1399, 2],
    [1400, 3], // від 1400 мм — три
    [2400, 3],
  ])('ширина %i → %i на боковину', (W, n) => expect(sideFeetPerSide(W)).toBe(n));

  it('осі вздовж глибини: 50 від заднього й переднього краю, у широкого — ще посередині', () => {
    expect(sideFeetZ(600, 400, 72)).toEqual([50, 350]); // 400 - 50
    expect(sideFeetZ(1800, 600, 72)).toEqual([50, 300, 550]); // 600 / 2, 600 - 50
  });

  it('дно врівень із торцем: крайні ніжки зсунуті на 16 мм між кріплення дна', () => {
    // кріплення дна: 50, 82, 318, 350 → 50 + 16, 350 - 16
    expect(sideFeetZ(600, 400, 0)).toEqual([66, 334]);
    // кріплення дна: 50, 82, 518, 550 → 550 - 16; середній (600 / 2) нічого не заважає
    expect(sideFeetZ(1800, 600, 0)).toEqual([66, 300, 534]);
  });

  it('зсув — лише доки кріплення дна нижче за дно отвору: низ дна + 9 - 4 - 2 < 22', () => {
    expect(sideFeetZ(600, 400, 18)).toEqual([66, 334]);
    expect(sideFeetZ(600, 400, 19)).toEqual([50, 350]);
  });

  it('специфікація: на дві боковини', () => {
    const P = partsBuilder();
    addSideFeetParts(P, 1800);
    expect(P.result().items).toEqual([
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 6 }, // 2 × 3
    ]);
  });

  it('модель: опора 8 мм під кожною боковиною, по осі торця, над нею отвір', () => {
    const G = geometryBuilder();
    addSideFeetGeometry(G, { W: 600, D: 400 }, { floorY: 8, bottomY: 80 });
    // T = 18: осі боковин x = 9 і 600 - 9
    expect(G.result().rods).toEqual(
      [
        [9, 50],
        [9, 350],
        [591, 50],
        [591, 350],
      ].map(([x, z]) => ({ key: 'part.sideFoot', look: 'handle', x, y: 0, z, len: 8, r: 10, axis: 'y' })),
    );
    expect(G.result().bores).toHaveLength(4);
    expect(G.result().bores[0]).toEqual({ x: 9, y: 8, z: 50, axis: 'y', dir: 1, d: 8, depth: 22, use: 'sideFoot' });
  });

  const sidesOf = preset => projectReport(presetProject(preset)).P.panels.filter(p => p.key === 'part.side');
  const footHoles = p => p.holes.filter(h => h.side === 'b2');

  it('специфікація: отвори в нижньому торці кожної боковини', () => {
    // шафа 1800 × 600: x = 0 (торець b2), y — 50, 600 / 2, 600 - 50, z = 18 / 2
    const sides = sidesOf('wardrobe.wardrobe');
    expect(sides.map(p => p.q)).toEqual([1, 1]);
    sides.forEach(p =>
      expect(footHoles(p)).toEqual(
        [50, 300, 550].map(y => ({ side: 'b2', x: 0, y, z: 9, d: 8, depth: 22, use: 'sideFoot' })),
      ),
    );
  });

  it('тумба без цоколя: отвори ніжок не перетинаються з кріпленнями дна в пласті', () => {
    sidesOf('wardrobe.tumba').forEach(p => {
      expect(footHoles(p).map(h => h.y)).toEqual([66, 334]);
      const low = p.holes.filter(h => h.side !== 'b2' && h.x - h.d / 2 < 22);
      expect(low).toHaveLength(4); // 2 мініфікси + 2 шканти дна
      footHoles(p).forEach(a =>
        low.forEach(b => expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual((a.d + b.d) / 2 + 2)),
      );
    });
  });
});
