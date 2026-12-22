import { round } from '../../../utils/helpers.js';
import { msg } from '../../common/msg.js';
import { ROD_LOOKS, DEFAULT_ROD_COLOR } from './rod.js';

// Торцева висувна штанга (зона pulloutRod): уздовж глибини, кріпиться під плиту над зоною, висувається вперед.
// Одяг висить фронтом до дверей, тож плечикам потрібна ширина секції, а не глибина шафи.
// Розмірний ряд і межі стартові: погодити з технологом.
const DEPTH_GAP = 20; // штанга коротша за глибину наповнення щонайменше на стільки, мм
const MIN_LEN = 250; // коротших механізмів не буває
const MAX_LEN = 500; // найдовший у стандартному ряду
const LEN_STEP = 50;
const MIN_SECTION_W = 500; // плечики ~450 мм + запас

// Розміри, потрібні лише для моделі, мм
const ROD_R = 12;
const ROD_DROP = 60; // вісь штанги нижче верху зони
const RAIL_W = 30;
const RAIL_H = 15;
const SLIDE_W = 16; // вузька рейка ховається в широкій
const SLIDE_H = 9;
const SLIDE_DROP = 12; // низ вузької рейки нижче верху зони
const SLIDE_OUT = 2; // засунута вузька рейка трохи виступає спереду, щоб її торець було видно
const POST_R = 6;

/** Довжина штанги для глибини наповнення inD: найближча менша зі стандартного ряду */
export const pulloutRodLength = inD =>
  Math.min(Math.max(Math.floor((inD - DEPTH_GAP) / LEN_STEP) * LEN_STEP, 0), MAX_LEN);

/**
 * @param {{ name: import('../../types.js').Msg, w: number, inD: number }} zone назва зони, ширина секції, глибина наповнення
 * @returns {import('../../types.js').Msg[]}
 */
export function pulloutRodWarnings({ name, w, inD }) {
  const warns = [];
  if (w > 0 && w < MIN_SECTION_W) warns.push(msg('check.pulloutRodNarrow', { name, w: round(w), min: MIN_SECTION_W }));
  if (pulloutRodLength(inD) < MIN_LEN)
    warns.push(msg('check.pulloutRodShallow', { name, d: round(inD), min: MIN_LEN + DEPTH_GAP }));
  return warns;
}

/**
 * Нерухома широка рейка під плитою, з неї висувається вузька, на якій на двох стійках висить штанга;
 * усе посередині секції та глибини
 * @param {import('../../common/geometry-builder.js').GeometryBuilder} G
 * @param {{ x: number, w: number }} section
 * @param {number} top верх зони
 * @param {number} inD глибина наповнення
 * @param {string} [color] колір із ROD_COLORS (rod.js): широка рейка, штанга й стійки
 */
export function addPulloutRodGeometry(G, { x, w }, top, inD, color = DEFAULT_ROD_COLOR) {
  const look = ROD_LOOKS[color];
  const len = pulloutRodLength(inD);
  if (w <= 0 || len <= 0) return;
  const key = 'part.pulloutRod';
  const cx = x + w / 2;
  const z = (inD - len) / 2;
  const y = top - ROD_DROP;
  G.hardware(key, look, cx - RAIL_W / 2, top - RAIL_H, z, RAIL_W, RAIL_H, len);
  G.moving([0, 0, 1], len, () => {
    G.hardware(key, 'steel', cx - SLIDE_W / 2, top - SLIDE_DROP, z, SLIDE_W, SLIDE_H, len + SLIDE_OUT);
    G.rod(key, look, cx, y, z, len, ROD_R, 'z');
    [z + ROD_R, z + len - ROD_R].forEach(pz => G.rod(key, look, cx, y, pz, ROD_DROP - SLIDE_DROP, POST_R, 'y'));
  });
}
