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
// Отвір під задній гачок направляючої прихованого монтажу в задній стінці: від внутрішньої площини боковини
// та над нижньою пластю дна, мм
export const HOOK_D = 6;
export const HOOK_DEPTH = 10;
export const HOOK_X = 7;
export const HOOK_Y = 11;
// Найнижча вісь конфірмата задньої стінки — над отвором під гачок
const OVER_HOOK = 18;
// Конфірмати крізь боковини в торці дна ДСП (прихований монтаж): відступ від кінців дна; довше за BOTTOM_LONG —
// ще один посередині
const BOTTOM_FROM_END = 64;
const BOTTOM_LONG = 400;
// Дно ДСП між стінками (прихований монтаж) і шуруп фасаду над ним: відстань від верху дна до осі, мм
const OVER_BOTTOM = 5;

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
 * Висота задньої стінки: під прихований монтаж її низ — на рівні низу дна (під ним напрямна)
 * @param {{ h: number, under: boolean }} box
 */
export const backWallH = ({ h, under }) => (under ? Math.max(h - BOTTOM_RECESS, 0) : h);

/**
 * Осі конфірматів передньої й задньої стінок, кожна — від низу своєї стінки
 * @param {{ h: number, wallH?: number, under: boolean }} box wallH — висота передньої стінки, якщо вона нижча за боковини
 * @param {number} tallH
 */
export const wallLevels = (box, tallH) => ({
  front: confirmatLevels(box.wallH ?? box.h, tallH),
  back: confirmatLevels(backWallH(box), tallH, box.under ? OVER_HOOK : 0),
});

/**
 * Осі конфірматів дна ДСП уздовж його довжини, від заднього торця дна
 * @param {{ depth: number, under: boolean }} box
 * @returns {number[]}
 */
export function bottomLevels({ depth, under }) {
  if (!under) return [];
  const len = depth - 2 * T;
  const e = Math.min(BOTTOM_FROM_END, len / 4);
  return mergeClose(len > BOTTOM_LONG ? [e, len / 2, len - e] : [e, len - e], CONFIRMAT_BODY_D);
}

/**
 * Боковина шухляди a = depth (уздовж глибини, x = 0 — задній торець) × b = h: наскрізні отвори під конфірмати
 * по осях задньої й передньої стінок (T / 2 від торців) і дна ДСП (прихований монтаж).
 * @param {{ h: number, depth: number, under: boolean }} box
 * @param {number} tallH
 * @returns {Hole[]}
 */
export function drawerSideHoles(box, tallH) {
  const { front, back } = wallLevels(box, tallH);
  const lift = box.h - backWallH(box); // низ задньої стінки над низом боковини
  const bottom = bottomLevels(box).map(u => ({ x: T + u, levels: [BOTTOM_RECESS + T / 2] }));
  return [{ x: T / 2, levels: back.map(y => y + lift) }, ...bottom, { x: box.depth - T / 2, levels: front }].flatMap(
    ({ x, levels }) =>
      levels.map(y => ({ side: 'f1', x: r1(x), y: r1(y), d: CONFIRMAT_BODY_D, depth: T, use: 'confirmat' })),
  );
}

// Глибина отвору під різьбу конфірмата в торці
const THREAD_DEPTH = CONFIRMAT_L - T + CONFIRMAT_DEPTH_RESERVE;

/**
 * Отвори під конфірмати в торцях b2 (x = 0) і b1 (x = a) деталі, яку тримають боковини
 * @param {number} a
 * @param {number[]} levels осі вздовж сторони b
 * @returns {Hole[]}
 */
const endHoles = (a, levels) =>
  [/** @type {const} */ (['b2', 0]), /** @type {const} */ (['b1', a])].flatMap(([side, x]) =>
    levels.map(y => ({
      side,
      x: r1(x),
      y: r1(y),
      z: T / 2,
      d: CONFIRMAT_THREAD_D,
      depth: THREAD_DEPTH,
      use: 'confirmatThread',
    })),
  );

/**
 * Дно ДСП a = w − 2T (прихований монтаж): отвори під конфірмати в торцях b1 і b2
 * @param {{ w: number, depth: number, under: boolean }} box
 */
export const drawerBottomEnds = box => endHoles(box.w - 2 * T, bottomLevels(box));

/**
 * Стінка шухляди a = w − 2T: отвори під різьбу конфірматів у торцях b1 і b2 (по осі товщини); передня (front) — ще
 * й наскрізні отвори під шурупи фасаду по кутах; задня під прихований монтаж — глухі під гачки направляючих.
 * @param {{ w: number, h: number, wallH?: number, under: boolean }} box
 * @param {number} tallH
 * @param {boolean} front
 * @returns {Hole[]}
 */
export function drawerWallHoles(box, tallH, front) {
  const a = box.w - 2 * T;
  const ends = endHoles(a, wallLevels(box, tallH)[front ? 'front' : 'back']);
  if (front)
    return [
      ...ends,
      ...frontScrewPoints(a, box.wallH ?? box.h, screwFloor(box)).map(([x, y]) => ({
        side: /** @type {const} */ ('f1'),
        x,
        y,
        d: FRONT_SCREW_WALL_D,
        depth: T,
        use: /** @type {const} */ ('frontScrew'),
      })),
    ];
  if (!box.under) return ends;
  return [
    ...ends,
    ...[HOOK_X, a - HOOK_X].map(x => ({
      side: /** @type {const} */ ('f2'),
      x: r1(x),
      y: HOOK_Y,
      d: HOOK_D,
      depth: HOOK_DEPTH,
      use: /** @type {const} */ ('runnerHook'),
    })),
  ];
}

// Найнижча вісь шурупа фасаду в передній стінці: з дном ДСП — над ним, інакше його головку не закрутити
export const screwFloor = ({ under }) => (under ? BOTTOM_RECESS + T + OVER_BOTTOM : 0);

/**
 * Точки шурупів фасаду в системі передньої стінки a × h: по кутах, FRONT_SCREW_FROM_EDGE від країв
 * (у малої стінки — не більше третини розміру; ряди, отвори яких перетинаються, зливаються в один —
 * загальне правило core/common/hole-fit.js)
 * @param {number} a
 * @param {number} h
 * @param {number} [lo] найнижча дозволена вісь
 * @returns {[number, number][]}
 */
export function frontScrewPoints(a, h, lo = 0) {
  const line = len => {
    const e = Math.min(FRONT_SCREW_FROM_EDGE, len / 3);
    return mergeClose([e, len - e], FRONT_SCREW_WALL_D);
  };
  const rows = mergeClose(
    line(h).map(y => Math.max(y, lo)),
    FRONT_SCREW_WALL_D,
  );
  return rows.flatMap(y => line(a).map(x => /** @type {[number, number]} */ ([r1(x), r1(y)])));
}

/**
 * Фасад шухляди a = frontW × b = frontH: глухі отвори під шурупи з внутрішнього боку (f2) навпроти отворів
 * передньої стінки. Корпус шухляди — посередині фасаду по ширині, низ стінок — на wallY над низом фасаду.
 * @param {number} frontW
 * @param {{ w: number, h: number, wallH?: number, under: boolean }} box
 * @param {number} wallY
 * @param {number} [dx] зсув корпусу від середини фасаду, мм
 * @returns {Hole[]}
 */
export function drawerFrontHoles(frontW, { w, h, wallH = h, under }, wallY, dx = 0) {
  const a = w - 2 * T;
  const left = (frontW - a) / 2 + dx;
  return frontScrewPoints(a, wallH, screwFloor({ under })).map(([x, y]) => ({
    side: 'f2',
    x: r1(left + x),
    y: r1(wallY + y),
    d: FRONT_SCREW_FRONT_D,
    depth: FRONT_SCREW_FRONT_DEPTH,
    use: 'frontScrewPilot',
  }));
}
