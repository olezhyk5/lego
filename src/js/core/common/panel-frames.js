import { MATERIALS } from '../../config/materials.js';

// Плита специфікації ↔ бокс геометрії: де в моделі лежать осі a, b і товщина плити.
// Спільне для підсвітки кромки (edge-marks.js) і отворів (hole-marks.js). Чиста функція без Three.js.
//
// Плита специфікації a × b відповідає боксу геометрії з тим самим key, mat, розмірами й товщиною
// (як перевіряє core/registry.test.js). Найменший розмір боксу — товщина, a — розмір, що збігається з a
// (у квадратної плити — за домовленістю нижче). Торці (core/common/edges.js): a1 і a2 — довжиною a, лежать на
// кінцях осі b: a1 — на більшому (спереду / зверху), a2 — на меншому; b1 і b2 так само на кінцях осі a.
// turn — поворот стіни кухні (core/types/kitchen/walls.js): осі рахуються в координатах стіни.

export const AXES = /** @type {const} */ (['x', 'y', 'z']);
export const SIZES = /** @type {const} */ (['w', 'h', 'd']);

/**
 * Напрямок у координатах стіни → координати моделі: поворот на turn × 90° (як placeDir у kitchen/walls.js)
 * @param {number} turn
 * @param {number[]} v
 */
export function turnDir(turn, v) {
  for (let i = 0; i < turn % 4; i++) v = [-v[2], v[1], v[0]];
  return v;
}

const pieceId = (key, mat, a, b, t) => {
  const [x, y] = [Math.round(a), Math.round(b)].sort((m, n) => n - m);
  return `${key}|${mat}|${x}×${y}|${t}`;
};

/**
 * Плита в моделі: бокс, рядок специфікації й осі (індекси 0–2 у координатах стіни) a, b і товщини.
 * @typedef {{ box: import('../types.js').GeometryBox, p: import('../types.js').Panel, turn: number,
 *   local: number[], aAxis: number, bAxis: number, tAxis: number }} PanelFrame
 */

/**
 * Пари «бокс плити — рядок специфікації»; однакові бокси розбирають штуки рядків по черзі.
 * @param {import('../types.js').Geometry} G
 * @param {import('../types.js').Panel[]} panels
 * @returns {PanelFrame[]}
 */
export function panelFrames(G, panels) {
  const pool = panels.map(p => ({ p, id: pieceId(p.key, p.mat, p.a, p.b, p.t ?? MATERIALS[p.mat].t), left: p.q }));
  /** @type {PanelFrame[]} */
  const out = [];
  G.boxes.forEach(box => {
    if (box.kind !== 'panel' || !box.mat) return;
    const turn = box.turn ?? 0;
    // розміри в координатах стіни: непарний поворот міняє w і d місцями
    const local = turn % 2 ? [box.d, box.h, box.w] : [box.w, box.h, box.d];
    const tAxis = local.indexOf(Math.min(...local));
    const [i, j] = [0, 1, 2].filter(k => k !== tAxis);
    const t = local[tAxis] / (box.stack ?? 1);
    const id = pieceId(box.key, box.mat, local[i], local[j], t);
    const src = pool.find(e => e.id === id && e.left > 0);
    if (!src) return;
    src.left -= box.stack ?? 1;
    const { a } = src.p;
    // вісь a: розмір, що збігається з a; квадратна плита — горизонтальна (товщина по y) і стінка (по z) — a по x,
    // вертикальна вздовж глибини (по x) — a по y
    const square = Math.round(local[i]) === Math.round(local[j]);
    const aAxis = square ? (tAxis === 0 ? 1 : 0) : Math.round(local[i]) === Math.round(a) ? i : j;
    const bAxis = aAxis === i ? j : i;
    out.push({ box, p: src.p, turn, local, aAxis, bAxis, tAxis });
  });
  return out;
}

/**
 * Вісь стіни axis → вісь моделі: індекс k (0–2) і знак напрямку
 * @param {number} turn
 * @param {number} axis
 */
export function worldAxis(turn, axis) {
  const dir = [0, 0, 0];
  dir[axis] = 1;
  const wd = turnDir(turn, dir);
  const k = wd.findIndex(v => v !== 0);
  return { k, sign: wd[k] };
}

/**
 * Координата моделі точки бокса: u — відстань від меншого кінця осі стіни axis
 * @param {PanelFrame} f
 * @param {number} axis
 * @param {number} u
 */
export function worldCoord({ box, turn, local }, axis, u) {
  const { k, sign } = worldAxis(turn, axis);
  const start = box[AXES[k]];
  return sign > 0 ? start + u : start + local[axis] - u;
}
