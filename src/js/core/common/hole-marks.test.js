import { describe, it, expect } from 'vitest';
import { holeMarks } from './hole-marks.js';
import { edgesOn } from './edges.js';

const panel = (a, b, holes, q = 1) => ({ key: 'part.shelf', mat: 'chipboard', a, b, q, edges: edgesOn([]), holes });
const box = (x, y, z, w, h, d, extra = {}) => ({
  key: 'part.shelf',
  kind: 'panel',
  mat: 'chipboard',
  look: 'shelf',
  x,
  y,
  z,
  w,
  h,
  d,
  ...extra,
});
const geo = boxes => ({ boxes, rods: [] });

// Полиця 600 × 400 × 18 лежить: a — по x, b — по z, товщина — по y; мінімальний кут (100, 200, 0)
const shelf = box(100, 200, 0, 600, 18, 400);

describe('holeMarks', () => {
  it('пласть f1 — зверху (більший y), f2 — знизу; центр — x, y плити', () => {
    const P = panel(600, 400, [
      { side: 'f1', x: 50, y: 30, d: 5, depth: 12 },
      { side: 'f2', x: 50, y: 30, d: 5, depth: 12 },
    ]);
    expect(holeMarks(geo([shelf]), [P])).toEqual([
      { x: 150, y: 206, z: 30, len: 12, r: 2.5, axis: 'y' }, // 100 + 50; 200 + 18 - 12; 0 + 30
      { x: 150, y: 200, z: 30, len: 12, r: 2.5, axis: 'y' },
    ]);
  });

  it('торці: b1 — на більшому кінці осі a, a2 — на меншому кінці осі b; z — від пласті f2', () => {
    const P = panel(600, 400, [
      { side: 'b1', x: 600, y: 30, z: 9, d: 5, depth: 35 },
      { side: 'a2', x: 50, y: 0, z: 9, d: 5, depth: 35 },
    ]);
    expect(holeMarks(geo([shelf]), [P])).toEqual([
      { x: 665, y: 209, z: 30, len: 35, r: 2.5, axis: 'x' }, // 100 + 600 - 35; 200 + 9
      { x: 150, y: 209, z: 0, len: 35, r: 2.5, axis: 'z' },
    ]);
  });

  it('стіна кухні, повернута на 90°: вісь x стіни → z моделі, z стіни → −x моделі', () => {
    // у координатах стіни та сама полиця 600 × 18 × 400; у моделі — w 400, d 600
    const turned = box(1000, 0, 0, 400, 18, 600, { turn: 1 });
    const P = panel(600, 400, [{ side: 'f1', x: 50, y: 30, d: 5, depth: 12 }]);
    expect(holeMarks(geo([turned]), [P])).toEqual([
      { x: 1370, y: 6, z: 50, len: 12, r: 2.5, axis: 'y' }, // 1000 + 400 - 30; 18 - 12; 0 + 50
    ]);
  });

  it('кожен бокс рядка — свої отвори; рухома група переходить у отвір', () => {
    const P = panel(600, 400, [{ side: 'f1', x: 50, y: 30, d: 5, depth: 12 }], 2);
    const marks = holeMarks(geo([shelf, box(100, 500, 0, 600, 18, 400, { move: 0 })]), [P]);
    expect(marks.map(m => [m.y, m.move])).toEqual([
      [206, undefined],
      [506, 0], // 500 + 6
    ]);
  });

  it('плита без отворів — порожньо', () => {
    expect(holeMarks(geo([shelf]), [panel(600, 400, undefined)])).toEqual([]);
  });
});
