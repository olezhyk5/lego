import { describe, it, expect } from 'vitest';
import { applyJointParts, MINIFIX, DOWEL, CONFIRMAT } from './joint-parts.js';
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
      [1, 4, 'f1'],
      [1, 4, 'f2'],
    ]);
  });

  it('полиця — 8 отворів у торцях і 4 ексцентрики; плита без стиків — без змін', () => {
    expect(R.panels.find(p => p.key === 'part.shelf').holes).toHaveLength(12); // 2 × (4 + 2)
    expect(R.panels.at(-1)).toEqual(panel('part.back', 696, 596));
  });

  it('фурнітура: 2 стики × 2 мініфікси і × 2 шканти', () => {
    expect(R.items).toEqual([
      { key: MINIFIX, size: { key: 'itemSize.minifix' }, q: 4 },
      { key: DOWEL, size: { key: 'itemSize.dowel' }, q: 4 },
    ]);
  });
});

describe('мініфікси в пресетах', () => {
  it('тумба 600 × 700 × 400 з 2 полицями: кришка, дно й верхня полиця (нижня знімна) — 3 стики з кожного боку', () => {
    const { P } = projectReport(presetProject('wardrobe.tumba'));
    const q = key => P.items.find(i => i.key === key)?.q;
    expect([q(MINIFIX), q(DOWEL)]).toEqual([12, 12]); // 6 стиків × 2; × 2
    expect(q(CONFIRMAT)).toBeUndefined();
  });

  it('тумба з невидимою лівою боковиною: 3 стики ліворуч на конфірматах, шканти ті самі', () => {
    const s = { ...presetProject('wardrobe.tumba'), settings: { sides: { left: false, right: true } } };
    const { P } = projectReport(s);
    const q = key => P.items.find(i => i.key === key)?.q;
    expect([q(MINIFIX), q(CONFIRMAT), q(DOWEL)]).toEqual([6, 6, 12]); // 3 стики × 2 з кожного боку; 6 × 2
    // ліва боковина — наскрізні Ø 7 на всю товщину 18
    const holes = P.panels.filter(p => p.key === 'part.side').flatMap(p => p.holes ?? []);
    expect(holes.filter(h => h.d === 7).map(h => h.depth)).toEqual(Array(6).fill(18));
  });

  it('обидві боковини невидимі — мініфіксів немає', () => {
    const s = { ...presetProject('wardrobe.tumba'), settings: { sides: { left: false, right: false } } };
    const q = key => projectReport(s).P.items.find(i => i.key === key)?.q;
    expect([q(MINIFIX), q(CONFIRMAT), q(DOWEL)]).toEqual([undefined, 12, 12]);
  });
});
