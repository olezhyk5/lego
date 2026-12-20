import { T } from '../../config/constants.js';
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

/** @typedef {import('../types.js').Hole} Hole */

// Координати отворів — з точністю 0,1 мм
const r1 = v => Math.round(v * 10) / 10;

/**
 * Висоти конфірматів у стінці висотою h: 2 або 3 (з них рахує drawerConfirmatCount у drawers.js).
 * Низька стінка — відступ не більше чверті висоти; якщо отвори Ø 7 однаково перетинаються — один посередині
 * (загальне правило core/common/hole-fit.js).
 * @param {number} h
 * @param {number} tallH поріг третього конфірмата
 */
export function confirmatLevels(h, tallH) {
  const e = Math.min(CONFIRMAT_FROM_EDGE, h / 4);
  return mergeClose(h > tallH ? [e, h / 2, h - e] : [e, h - e], CONFIRMAT_BODY_D);
}

/**
 * Боковина шухляди a = depth (уздовж глибини) × b = h: наскрізні отвори під конфірмати
 * по осях передньої й задньої стінок (T / 2 від торців b1 і b2).
 * @param {{ h: number, depth: number }} box
 * @param {number} tallH
 * @returns {Hole[]}
 */
export function drawerSideHoles({ h, depth }, tallH) {
  return [T / 2, depth - T / 2].flatMap(x =>
    confirmatLevels(h, tallH).map(y => ({ side: 'f1', x: r1(x), y: r1(y), d: CONFIRMAT_BODY_D, depth: T })),
  );
}

/**
 * Стінка шухляди a = w − 2T × b = h: отвори під різьбу конфірматів у торцях b1 і b2 (по осі товщини);
 * передня (front) — ще й наскрізні отвори під шурупи фасаду по кутах.
 * @param {{ w: number, h: number }} box
 * @param {number} tallH
 * @param {boolean} front
 * @returns {Hole[]}
 */
export function drawerWallHoles({ w, h }, tallH, front) {
  const a = w - 2 * T;
  const depth = CONFIRMAT_L - T + CONFIRMAT_DEPTH_RESERVE;
  /** @type {Hole[]} */
  const ends = [/** @type {const} */ (['b2', 0]), /** @type {const} */ (['b1', a])].flatMap(([side, x]) =>
    confirmatLevels(h, tallH).map(y => ({ side, x: r1(x), y: r1(y), z: T / 2, d: CONFIRMAT_THREAD_D, depth })),
  );
  if (!front) return ends;
  return [
    ...ends,
    ...frontScrewPoints(a, h).map(([x, y]) => ({
      side: /** @type {const} */ ('f1'),
      x,
      y,
      d: FRONT_SCREW_WALL_D,
      depth: T,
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
