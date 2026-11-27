import { T } from '../../config/constants.js';
import { msg } from './msg.js';

// Регульовані ніжки М6 у нижньому торці боковин (Linken System, H = 25 мм, з муфтою), мм.
// Муфта (SLEEVE_H) — в отворі торця, опора (SIDE_FOOT_OUT) виступає під боковиною: на неї корпус піднятий
// над підлогою, габарит H — з ніжками. Отвір під муфту — див. TODO (кріплення).
// Опора в різних виробників 7 або 8 мм — беремо більшу.
export const SIDE_FOOT_H = 25;
export const SIDE_FOOT_OUT = 8;
export const SLEEVE_H = 18; // глибина отвору під муфту
export const SIDE_FEET_WIDE_W = 1400; // від цієї ширини корпусу — три ніжки на боковину, інакше дві
const FOOT_INSET = 50; // вісь крайньої ніжки від переднього й заднього краю боковини
const FOOT_R = 10; // радіус опори (лише для моделі)

/** Кількість ніжок на одну боковину */
export const sideFeetPerSide = W => (W >= SIDE_FEET_WIDE_W ? 3 : 2);

/**
 * Осі ніжок уздовж глибини боковини (z від задньої площини): ззаду, спереду, а в широкого корпусу — ще й посередині
 * @returns {number[]}
 */
export function sideFeetZ(W, D) {
  const ends = [FOOT_INSET, D - FOOT_INSET];
  return sideFeetPerSide(W) === 3 ? [ends[0], D / 2, ends[1]] : ends;
}

/**
 * Ніжки боковин у специфікацію: по sideFeetPerSide(W) на кожну з двох боковин
 * @param {import('./parts-builder.js').PartsBuilder} P
 */
export function addSideFeetParts(P, W) {
  P.item('part.sideFoot', msg('itemSize.sideFoot', { h: SIDE_FOOT_H }), 2 * sideFeetPerSide(W));
}

/**
 * Опори ніжок у модель: циліндр під торцем кожної боковини (муфта всередині плити не видна)
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 */
export function addSideFeetGeometry(G, W, D) {
  [T / 2, W - T / 2].forEach(x =>
    sideFeetZ(W, D).forEach(z => G.rod('part.sideFoot', 'handle', x, 0, z, SIDE_FOOT_OUT, FOOT_R, 'y')),
  );
}
