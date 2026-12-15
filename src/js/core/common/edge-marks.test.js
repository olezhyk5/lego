import { describe, it, expect } from 'vitest';
import { edgeMarks, edgeKinds, EDGE_MARK_T } from './edge-marks.js';
import { edgesOn } from './edges.js';

const panel = (key, a, b, sides, mat = 'chipboard', q = 1) => ({ key, mat, a, b, q, edges: edgesOn(sides, mat) });
const box = (key, x, y, z, w, h, d, extra = {}) => ({
  key,
  kind: 'panel',
  mat: 'chipboard',
  look: 'wood',
  x,
  y,
  z,
  w,
  h,
  d,
  ...extra,
});
const geo = boxes => ({ boxes, rods: [] });
const ONLY_VISIBLE = { visible: 1, hidden: 0 };
const BOTH = { visible: 1, hidden: 0.4 };
const strip = (m, kind) => ({ ...m, kind });
const T = EDGE_MARK_T; // 1,5

describe('edgeKinds', () => {
  it('кромковані торці — видимі, решта — невидимі; 0 мм — без підсвітки', () => {
    const p = panel('part.shelf', 564, 540, ['a1']);
    expect(edgeKinds(p, BOTH)).toEqual({ a1: 'visible', a2: 'hidden', b1: 'hidden', b2: 'hidden' });
    expect(edgeKinds(p, ONLY_VISIBLE)).toEqual({ a1: 'visible', a2: null, b1: null, b2: null });
    expect(edgeKinds(p, { visible: 0, hidden: 0.4 })).toEqual({ a1: null, a2: 'hidden', b1: 'hidden', b2: 'hidden' });
  });
  it('матеріал без кромки (ДВП) — нічого', () => {
    expect(edgeKinds(panel('part.back', 716, 596, [], 'hardboard'), BOTH)).toEqual({
      a1: null,
      a2: null,
      b1: null,
      b2: null,
    });
  });
});

describe('edgeMarks', () => {
  // полиця 564 × 540, товщина по y; a — по x, b — по z
  const shelf = box('part.shelf', 18, 500, 20, 564, 18, 540);

  it('полиця: a1 — спереду (більший z), a2 — ззаду, b1 / b2 — праворуч / ліворуч', () => {
    const marks = edgeMarks(geo([shelf]), [panel('part.shelf', 564, 540, ['a1'])], BOTH);
    expect(marks).toEqual([
      strip({ x: 18, y: 500, z: 560, w: 564, h: 18, d: T }, 'visible'), // 20 + 540
      strip({ x: 18, y: 500, z: 18.5, w: 564, h: 18, d: T }, 'hidden'), // 20 - 1,5
      strip({ x: 582, y: 500, z: 20, w: T, h: 18, d: 540 }, 'hidden'), // 18 + 564
      strip({ x: 16.5, y: 500, z: 20, w: T, h: 18, d: 540 }, 'hidden'), // 18 - 1,5
    ]);
  });

  it('боковина шухляди (товщина по x, a — глибина по z): верхній a1 і задній b2', () => {
    const side = box('part.drawerSide', 0, 0, 0, 18, 156, 550, { move: 2 });
    const marks = edgeMarks(geo([side]), [panel('part.drawerSide', 550, 156, ['a1', 'b2'])], ONLY_VISIBLE);
    expect(marks).toEqual([
      { x: 0, y: 156, z: 0, w: 18, h: T, d: 550, kind: 'visible', move: 2 },
      { x: 0, y: 0, z: -1.5, w: 18, h: 156, d: T, kind: 'visible', move: 2 },
    ]);
  });

  it('стіна кухні, повернута на 90°: перед стіни (+z) — у бік меншого x моделі', () => {
    // та сама полиця в координатах стіни 564 (x) × 540 (z) → у моделі w 540, d 564
    const turned = box('part.shelf', 100, 500, 0, 540, 18, 564, { turn: 1 });
    const marks = edgeMarks(geo([turned]), [panel('part.shelf', 564, 540, ['a1'])], ONLY_VISIBLE);
    expect(marks).toEqual([strip({ x: 98.5, y: 500, z: 0, w: T, h: 18, d: 564 }, 'visible')]); // 100 - 1,5
  });

  it('однакових боксів більше, ніж штук у рядку — наступні йдуть з наступного рядка', () => {
    const marks = edgeMarks(
      geo([shelf, shelf]),
      [panel('part.shelf', 564, 540, ['a1']), panel('part.shelf', 564, 540, ['a1', 'a2'])],
      ONLY_VISIBLE,
    );
    expect(marks.map(m => m.z)).toEqual([560, 560, 18.5]); // 1-й бокс: a1; 2-й: a1 і a2
  });

  it('фурнітура й плити без рядка специфікації — без смужок', () => {
    const handle = { ...box('part.handle', 0, 0, 0, 10, 10, 10), kind: 'hardware' };
    expect(edgeMarks(geo([handle, shelf]), [], BOTH)).toEqual([]);
  });
});
