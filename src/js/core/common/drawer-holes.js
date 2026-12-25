import { T } from '../../config/constants.js';
import { BOTTOM_RECESS } from './runners.js';
import { mergeClose } from './hole-fit.js';

// Присадка корпусу шухляди й фасаду (core/common/drawers.js). Система координат отворів — Hole у core/types.js.
// Усі розміри — стартові, погодити з технологом (TODO.md, «Отвори під кріплення (присадка)»).

// Конфірмат 6,3 × 50 мм ступінчастим свердлом: у пласті боковини — наскрізний під тіло й головку,
// у торці стінки — під різьбу на довжину конфірмата за боковиною і з запасом
export const CONFIRMAT_L = 50;
export const CONFIRMAT_BODY_D = 7;
export const CONFIRMAT_THREAD_D = 4.5;
export const CONFIRMAT_DEPTH_RESERVE = 3;
// Відступ крайніх конфірматів від верху й низу стінки; третій (стінки вищі за DRAWER_TALL_H) — посередині
export const CONFIRMAT_FROM_EDGE = 32;
// Шуруп фасаду 3,5 × 30 мм зсередини: у передній стінці — наскрізний, у фасаді — глухий з внутрішнього боку
export const FRONT_SCREW_WALL_D = 3;
export const FRONT_SCREW_FRONT_D = 2.5;
export const FRONT_SCREW_FRONT_DEPTH = 10;
// Відступ шурупів від країв передньої стінки (по кутах)
export const FRONT_SCREW_FROM_EDGE = 40;
// Паз під дно ДВП (прихований монтаж) у боковинах і передній стінці: низ паза — на BOTTOM_RECESS над низом
export const GROOVE_W = 3.5;
export const GROOVE_DEPTH = 8;
// Отвір під задній гачок направляючої прихованого монтажу в задній стінці: від внутрішньої площини боковини
// та над низом дна, мм
export const HOOK_D = 6;
export const HOOK_DEPTH = 10;
export const HOOK_X = 7;
export const HOOK_Y = 11;
// Найнижча вісь конфірмата: над пазом (боковини й передня стінка) і над отвором під гачок (задня стінка)
const OVER_GROOVE = BOTTOM_RECESS + GROOVE_W + CONFIRMAT_BODY_D / 2 + 1;
const OVER_HOOK = 16;

/** @typedef {import('../types.js').Hole} Hole */

// Координати отворів — з точністю 0,1 мм
const r1 = v => Math.round(v * 10) / 10;

/**
 * Висоти конфірматів у стінці висотою h: 2 або 3 (з них рахує drawerConfirmatCount у drawers.js).
 * Низька стінка — відступ не більше чверті висоти; якщо отвори Ø 7 однаково перетинаються — один посередині
 * (загальне правило core/common/hole-fit.js).
 * @param {number} h
 * @param {number} tallH поріг третього конфірмата
 * @param {number} [lo] найнижча дозволена вісь
 */
export function confirmatLevels(h, tallH, lo = 0) {
  const e = Math.min(CONFIRMAT_FROM_EDGE, h / 4);
  const levels = h > tallH ? [e, h / 2, h - e] : [e, h - e];
  return mergeClose(
    levels.map(y => Math.max(y, lo)),
    CONFIRMAT_BODY_D,
  );
}

/**
 * Висота задньої стінки: під прихований монтаж вона стоїть на дні, а не проходить повз нього
 * @param {{ h: number, under: boolean }} box
 * @param {number} bottomT
 */
export const backWallH = ({ h, under }, bottomT) => (under ? Math.max(h - BOTTOM_RECESS - bottomT, 0) : h);

/**
 * Осі конфірматів передньої й задньої стінок, кожна — від низу своєї стінки
 * @param {{ h: number, under: boolean }} box
 * @param {number} tallH
 * @param {number} bottomT
 */
export const wallLevels = (box, tallH, bottomT) => ({
  front: confirmatLevels(box.h, tallH, box.under ? OVER_GROOVE : 0),
  back: confirmatLevels(backWallH(box, bottomT), tallH, box.under ? OVER_HOOK : 0),
});

/** Паз під дно на пласті side */
export const bottomGroove = side => ({ side, y: BOTTOM_RECESS, w: GROOVE_W, depth: GROOVE_DEPTH });

/**
 * Боковина шухляди a = depth (уздовж глибини, x = 0 — задній торець) × b = h: наскрізні отвори під конфірмати
 * по осях задньої й передньої стінок (T / 2 від торців).
 * @param {{ h: number, depth: number, under: boolean }} box
 * @param {number} tallH
 * @param {number} bottomT
 * @returns {Hole[]}
 */
export function drawerSideHoles(box, tallH, bottomT) {
  const { front, back } = wallLevels(box, tallH, bottomT);
  const lift = box.h - backWallH(box, bottomT); // низ задньої стінки над низом боковини
  return [
    { x: T / 2, levels: back.map(y => y + lift) },
    { x: box.depth - T / 2, levels: front },
  ].flatMap(({ x, levels }) => levels.map(y => ({ side: 'f1', x: r1(x), y: r1(y), d: CONFIRMAT_BODY_D, depth: T })));
}

/**
 * Стінка шухляди a = w − 2T: отвори під різьбу конфірматів у торцях b1 і b2 (по осі товщини); передня (front) — ще
 * й наскрізні отвори під шурупи фасаду по кутах; задня під прихований монтаж — глухі під гачки направляючих.
 * @param {{ w: number, h: number, under: boolean }} box
 * @param {number} tallH
 * @param {number} bottomT
 * @param {boolean} front
 * @returns {Hole[]}
 */
export function drawerWallHoles(box, tallH, bottomT, front) {
  const a = box.w - 2 * T;
  const depth = CONFIRMAT_L - T + CONFIRMAT_DEPTH_RESERVE;
  const levels = wallLevels(box, tallH, bottomT)[front ? 'front' : 'back'];
  /** @type {Hole[]} */
  const ends = [/** @type {const} */ (['b2', 0]), /** @type {const} */ (['b1', a])].flatMap(([side, x]) =>
    levels.map(y => ({ side, x: r1(x), y: r1(y), z: T / 2, d: CONFIRMAT_THREAD_D, depth })),
  );
  if (front)
    return [
      ...ends,
      ...frontScrewPoints(a, box.h).map(([x, y]) => ({
        side: /** @type {const} */ ('f1'),
        x,
        y,
        d: FRONT_SCREW_WALL_D,
        depth: T,
      })),
    ];
  if (!box.under) return ends;
  return [
    ...ends,
    ...[HOOK_X, a - HOOK_X].map(x => ({
      side: /** @type {const} */ ('f2'),
      x: r1(x),
      y: HOOK_Y - bottomT,
      d: HOOK_D,
      depth: HOOK_DEPTH,
    })),
  ];
}

/**
 * Точки шурупів фасаду в системі передньої стінки a × h: по кутах, FRONT_SCREW_FROM_EDGE від країв
 * (у малої стінки — не більше третини розміру; ряди, отвори яких перетинаються, зливаються в один —
 * загальне правило core/common/hole-fit.js)
 * @param {number} a
 * @param {number} h
 * @returns {[number, number][]}
 */
export function frontScrewPoints(a, h) {
  const line = len => {
    const e = Math.min(FRONT_SCREW_FROM_EDGE, len / 3);
    return mergeClose([e, len - e], FRONT_SCREW_WALL_D);
  };
  return line(h).flatMap(y => line(a).map(x => /** @type {[number, number]} */ ([r1(x), r1(y)])));
}

/**
 * Фасад шухляди a = frontW × b = frontH: глухі отвори під шурупи з внутрішнього боку (f2) навпроти отворів
 * передньої стінки. Корпус шухляди — посередині фасаду по ширині, низ стінок — на wallY над низом фасаду.
 * @param {number} frontW
 * @param {{ w: number, h: number }} box
 * @param {number} wallY
 * @returns {Hole[]}
 */
export function drawerFrontHoles(frontW, { w, h }, wallY) {
  const a = w - 2 * T;
  const left = (frontW - a) / 2;
  return frontScrewPoints(a, h).map(([x, y]) => ({
    side: 'f2',
    x: r1(left + x),
    y: r1(wallY + y),
    d: FRONT_SCREW_FRONT_D,
    depth: FRONT_SCREW_FRONT_DEPTH,
  }));
}
