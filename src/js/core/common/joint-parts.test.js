import { describe, it, expect } from 'vitest';
import { applyJointParts, MINIFIX, DOWEL } from './joint-parts.js';
import { edgesOn } from './edges.js';
import { projectReport } from '../export.js';
import { presetProject } from '../presets.js';

const panel = (key, a, b, q = 1) => ({ key, mat: 'chipboard', a, b, q, edges: edgesOn([]) });
const box = (key, x, y, z, w, h, d) => ({ key, kind: 'panel', mat: 'chipboard', look: 'wood', x, y, z, w, h, d });

// Корпус 600 × 700 × 400: дві боковини й полиця між ними
const G = {
  boxes: [
    box('part.side', 0, 0, 0, 18, 700, 400),
    box('part.side', 582, 0, 0, 18, 700, 400),
    box('part.shelf', 18, 300, 0, 564, 18, 400),
  ],
  rods: [],
  moves: [],
};

describe('applyJointParts', () => {
  const R = applyJointParts(
    {
      panels: [panel('part.side', 700, 400, 2), panel('part.shelf', 564, 400), panel('part.back', 696, 596)],
      items: [],
    },
    G,
  );

  it('ліва й права боковини — окремі рядки (отвори на різних пластях), разом ті самі 2 штуки', () => {
    const sides = R.panels.filter(p => p.key === 'part.side');
    expect(sides.map(p => [p.q, p.holes.length, p.holes[0].side])).toEqual([
      [1, 5, 'f1'],
      [1, 5, 'f2'],
    ]);
  });

  it('полиця — 10 отворів у торцях і 4 ексцентрики; плита без стиків — без змін', () => {
    expect(R.panels.find(p => p.key === 'part.shelf').holes).toHaveLength(14); // 2 × (5 + 2)
    expect(R.panels.at(-1)).toEqual(panel('part.back', 696, 596));
  });

  it('фурнітура: 2 стики × 2 мініфікси і × 3 шканти', () => {
    expect(R.items).toEqual([
      { key: MINIFIX, size: { key: 'itemSize.minifix' }, q: 4 },
      { key: DOWEL, size: { key: 'itemSize.dowel' }, q: 6 },
    ]);
  });
});

describe('мініфікси в пресетах', () => {
  it('тумба 600 × 700 × 400 з 2 полицями: кришка, дно й полиці — 4 стики з кожного боку', () => {
    const { P } = projectReport(presetProject('wardrobe.tumba'));
    const q = key => P.items.find(i => i.key === key)?.q;
    expect([q(MINIFIX), q(DOWEL)]).toEqual([16, 24]); // 8 стиків × 2; × 3
  });
});
