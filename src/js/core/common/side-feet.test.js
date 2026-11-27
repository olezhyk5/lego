import { describe, it, expect } from 'vitest';
import {
  sideFeetPerSide,
  sideFeetZ,
  addSideFeetParts,
  addSideFeetGeometry,
  SLEEVE_H,
  SIDE_FOOT_OUT,
} from './side-feet.js';
import { partsBuilder } from './parts-builder.js';
import { geometryBuilder } from './geometry-builder.js';

describe('ніжки в торці боковин', () => {
  it('муфта 18 мм у торці, опора 8 мм під ним (з запасом: у виробників 7 або 8)', () => {
    expect(SLEEVE_H).toBe(18);
    expect(SIDE_FOOT_OUT).toBe(8);
  });

  it.each([
    [600, 2],
    [1399, 2],
    [1400, 3], // від 1400 мм — три
    [2400, 3],
  ])('ширина %i → %i на боковину', (W, n) => expect(sideFeetPerSide(W)).toBe(n));

  it('осі вздовж глибини: 50 від заднього й переднього краю, у широкого — ще посередині', () => {
    expect(sideFeetZ(600, 400)).toEqual([50, 350]); // 400 - 50
    expect(sideFeetZ(1800, 600)).toEqual([50, 300, 550]); // 600 / 2, 600 - 50
  });

  it('специфікація: на дві боковини', () => {
    const P = partsBuilder();
    addSideFeetParts(P, 1800);
    expect(P.result().items).toEqual([
      { key: 'part.sideFoot', size: { key: 'itemSize.sideFoot', params: { h: 25 } }, q: 6 }, // 2 × 3
    ]);
  });

  it('модель: опора 8 мм під кожною боковиною, по осі торця', () => {
    const G = geometryBuilder();
    addSideFeetGeometry(G, 600, 400);
    // T = 18: осі боковин x = 9 і 600 - 9
    expect(G.result().rods).toEqual(
      [
        [9, 50],
        [9, 350],
        [591, 50],
        [591, 350],
      ].map(([x, z]) => ({ key: 'part.sideFoot', look: 'handle', x, y: 0, z, len: 8, r: 10, axis: 'y' })),
    );
  });
});
