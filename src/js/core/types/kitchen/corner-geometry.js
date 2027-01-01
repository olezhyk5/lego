import { T, GAP, SHELF_SETBACK } from '../../../config/constants.js';
import { thickness } from '../../common/geometry-builder.js';
import { LEG, LEG_END_INSET, legDepths, addLeg } from '../../common/legs.js';
import { RAIL_W, PLINTH_SETBACK } from './constants.js';
import { isPush, HANDLE_LEN, HANDLE_SPACING, HANDLE_HOLE_D } from '../../common/opening.js';

const BACK_INSET = 2;
const HANDLE = { h: 12, d: 18, fromTop: 60 };

export const L_SHAPE_LEGS = 6;

// Ніжки Г-подібного модуля: на кінцях обох плечей і у внутрішньому куті
const lShapeLegs = (s, c) => {
  const { rear, front } = legDepths(s.D, s.D - PLINTH_SETBACK - T, LEG_END_INSET);
  const side = T + LEG_END_INSET; // від кінця плеча: боковина й відступ від неї
  return [
    [c.x + side, rear],
    [c.x + side, front],
    [c.end - rear - LEG, rear],
    [c.end - front - LEG, front],
    [c.end - rear - LEG, c.b - side - LEG],
    [c.end - front - LEG, c.b - side - LEG],
  ];
};

/**
 * Г-подібний модуль у координатах стіни, на якій він стоїть: другий бік іде в +z.
 * Дно й полиці — заготовки a × b з вирізом (notch) у внутрішньому куті.
 * @param {any} G збирач у координатах стіни (placedBuilder)
 * @param {any} s проєкт
 * @param {any} c розрахунок модуля (layoutCorner)
 */
export function addLShapeGeometry(G, s, c) {
  const { x, end, a, b, y0 } = c;
  const yTop = y0 + s.H;
  const left = x + T;
  const blankA = a - T;
  const blankB = b - T;
  const backT = thickness('hardboard');
  G.panel('part.side', 'wood', x, y0, 0, T, s.H, s.D);
  G.panel('part.side', 'wood', end - s.D, y0, b - T, s.D, s.H, T);
  const notch = setback => ({
    x: left,
    z: s.D - setback,
    w: blankA - s.D + setback,
    d: blankB - s.D + setback,
  });
  G.panel('part.bottom', 'wood', left, y0, 0, blankA, T, blankB, undefined, [], notch(0));
  c.shelves.forEach(y =>
    G.panel('part.shelf', 'shelf', left, y, 0, blankA, T, blankB, undefined, [], notch(SHELF_SETBACK)),
  );
  const railY = yTop - T;
  G.panel('part.rail', 'wood', left, railY, 0, a - T, T, RAIL_W);
  G.panel('part.rail', 'wood', end - RAIL_W, railY, RAIL_W, RAIL_W, T, b - T - RAIL_W);
  G.panel('part.rail', 'wood', left, railY, s.D - RAIL_W, a - T - s.D, T, RAIL_W);
  G.panel('part.rail', 'wood', end - s.D, railY, s.D - RAIL_W, RAIL_W, T, b - T - s.D + RAIL_W);
  G.panel('part.back', 'back', x + BACK_INSET, y0 + BACK_INSET, -backT, a - 4, s.H - 4, backT, 'hardboard');
  G.panel('part.back', 'back', end, y0 + BACK_INSET, BACK_INSET, backT, s.H - 4, b - 4, 'hardboard');
  c.doors.forEach(d => G.panel('part.door', 'front', d.x, y0 + GAP, d.z, d.w, c.doorH, d.d));
  if (!isPush(s)) addCornerHandle(G, c);
  if (s.legs > 0) lShapeLegs(s, c).forEach(([lx, lz]) => addLeg(G, lx, lz, s.legs));
}

// Одна ручка на двері-книжку — на другій дверці, біля вільного краю; гвинти — вздовж x
function addCornerHandle(G, c) {
  const door = c.doors[1];
  const len = Math.min(HANDLE_LEN, door.d * 0.6);
  const y = c.y0 + GAP + c.doorH - HANDLE.fromTop;
  const z = door.z + door.d - len - 20;
  G.hardware('part.handle', 'handle', door.x - HANDLE.d, y, z, HANDLE.d, HANDLE.h, len);
  [-HANDLE_SPACING / 2, HANDLE_SPACING / 2].forEach(k => {
    const at = { x: door.x + T, y: y + HANDLE.h / 2, z: z + len / 2 + k };
    G.bore({ ...at, axis: 'x', dir: -1, d: HANDLE_HOLE_D, depth: T, use: 'handle' });
  });
}
