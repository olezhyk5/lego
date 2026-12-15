import { describe, it, expect } from 'vitest';
import { partsBuilder } from './parts-builder.js';

describe('partsBuilder — отвори присадки', () => {
  const hole = x => ({ side: 'f1', x, y: 30, d: 5, depth: 12 });

  it('однакові отвори — один рядок, інші — окремий', () => {
    const P = partsBuilder();
    P.drilledPanel('part.shelf', 600, 400, 1, [hole(50)]);
    P.drilledPanel('part.shelf', 600, 400, 2, [hole(50)]);
    P.drilledPanel('part.shelf', 600, 400, 1, [hole(60)]);
    P.panel('part.shelf', 600, 400, 1);
    const rows = P.result().panels.map(p => ({ q: p.q, holes: p.holes }));
    expect(rows).toEqual([
      { q: 3, holes: [hole(50)] },
      { q: 1, holes: [hole(60)] },
      { q: 1, holes: undefined }, // без отворів поля немає
    ]);
  });

  it('рядок зберігає копію отворів', () => {
    const P = partsBuilder();
    const holes = [hole(50)];
    P.drilledPanel('part.shelf', 600, 400, 1, holes);
    holes[0].x = 999;
    expect(P.result().panels[0].holes).toEqual([hole(50)]);
  });
});
