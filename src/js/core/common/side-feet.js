import { T } from '../../config/constants.js';
import { msg } from './msg.js';
import { DOWEL_D, jointPoints } from './joints.js';
import { HOLE_CLEAR, holesClash, slideClear } from './hole-fit.js';

// Регульовані ніжки М6 у нижньому торці боковин (Linken System, H = 25 мм, з муфтою), мм.
// Муфта — в отворі торця, опора (SIDE_FOOT_OUT) виступає під боковиною: на неї корпус піднятий
// над підлогою, габарит H — з ніжками.
// Опора в різних виробників 7 або 8 мм — беремо більшу.
export const SIDE_FOOT_H = 25;
export const SIDE_FOOT_OUT = 8;
// Отвір під муфту в торці, по осі товщини: тіло муфти Ø 7, витки врізаються в ДСП; глибина — різьба ніжки 21 мм
// (вона проходить крізь муфту) і 1 мм запасу, щоб ніжку можна було закрутити повністю
export const FOOT_HOLE_D = 8;
export const FOOT_HOLE_DEPTH = 22;
export const SIDE_FEET_WIDE_W = 1400; // від цієї ширини корпусу — три ніжки на боковину, інакше дві
const FOOT_INSET = 50; // вісь крайньої ніжки від переднього й заднього краю боковини
const FOOT_R = 10; // радіус опори (лише для моделі)

/** Кількість ніжок на одну боковину */
export const sideFeetPerSide = W => (W >= SIDE_FEET_WIDE_W ? 3 : 2);

/**
 * Осі ніжок уздовж глибини боковини (z від задньої площини): ззаду, спереду, а в широкого корпусу — ще й посередині.
 * Якщо дно стоїть низько (без цоколя), отвори його кріплень у пласті боковини лежать на висоті отвору під муфту:
 * тоді ніжки зсуваються вздовж торця між ними (core/common/hole-fit.js).
 * @param {number} W
 * @param {number} D
 * @param {number} bottomUp низ дна над нижнім торцем боковини, мм
 * @returns {number[]}
 */
export function sideFeetZ(W, D, bottomUp) {
  const ends = [FOOT_INSET, D - FOOT_INSET];
  const feet = sideFeetPerSide(W) === 3 ? [ends[0], D / 2, ends[1]] : ends;
  if (bottomUp + T / 2 - DOWEL_D / 2 - HOLE_CLEAR >= FOOT_HOLE_DEPTH) return feet;
  // мініфікси (Ø 5) рахуємо як шканти — з запасом
  const joints = jointPoints(D, false).map(j => j.u);
  const free = q => !joints.some(u => holesClash(Math.abs(u - q), FOOT_HOLE_D, DOWEL_D));
  return feet.map(z => slideClear(z, { lo: 0, hi: D, gap: 0, placed: [], free }));
}

/**
 * Ніжки боковин у специфікацію: по sideFeetPerSide(W) на кожну з двох боковин
 * @param {import('./parts-builder.js').PartsBuilder} P
 */
export function addSideFeetParts(P, W) {
  P.item('part.sideFoot', msg('itemSize.sideFoot', { h: SIDE_FOOT_H }), 2 * sideFeetPerSide(W));
}

/**
 * Ніжки в модель: опора — циліндр під торцем кожної боковини, над нею отвір під муфту (сама муфта не видна)
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {{ W: number, D: number }} s
 * @param {import('./carcass.js').Carcass} C
 */
export function addSideFeetGeometry(G, { W, D }, { floorY, bottomY }) {
  [T / 2, W - T / 2].forEach(x =>
    sideFeetZ(W, D, bottomY - floorY).forEach(z => {
      G.rod('part.sideFoot', 'handle', x, 0, z, SIDE_FOOT_OUT, FOOT_R, 'y');
      G.bore({ x, y: floorY, z, axis: 'y', dir: 1, d: FOOT_HOLE_D, depth: FOOT_HOLE_DEPTH, use: 'sideFoot' });
    }),
  );
}
