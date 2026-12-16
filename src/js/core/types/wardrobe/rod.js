import { round } from '../../../utils/helpers.js';
import { msg } from '../../common/msg.js';

// Штанга для одягу (зона rod): овальна хромована, поперек секції між боковинами (перегородками),
// на двох торцевих тримачах — фланець на стінці секції з овальною чашкою, у яку заходить кінець штанги.

/** Тримачів на одну штангу */
export const ROD_HOLDERS = 2;
/** Штанга коротша за ширину секції у світлі, мм: по 4 мм з кожного боку на фланці тримачів і зазор */
export const ROD_CUT = 8;

/** Довжина штанги для секції шириною w, мм */
export const rodLength = w => Math.max(round(w) - ROD_CUT, 0);

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const ROD_DROP = 60; // вісь штанги нижче верху зони
const ROD_RZ = 7.5; // овал 15 × 30: півширина (уздовж глибини)
const ROD_RY = 15; // піввисота
const FLANGE_T = 3; // товщина фланця тримача
const FLANGE_RZ = 13; // овальний фланець 26 × 40
const FLANGE_RY = 20;
const CUP_L = 12; // довжина чашки від фланця
const CUP_WALL = 2; // стінка чашки

/**
 * Штанга й тримачі в специфікації
 * @param {import('../../common/parts-builder.js').PartsBuilder} P
 * @param {number} w ширина секції у світлі, мм
 */
export function addRodParts(P, w) {
  P.item('part.rod', msg('itemSize.rod', { w: rodLength(w) }), 1);
  P.item('part.rodHolder', msg('itemSize.rodHolder'), ROD_HOLDERS);
}

/**
 * Штанга довжиною rodLength посередині секції, на ROD_DROP нижче верху зони посередині глибини;
 * тримачі на обох стінках секції
 * @param {import('../../common/geometry-builder.js').GeometryBuilder} G
 * @param {{ x: number, w: number }} section
 * @param {number} top верх зони
 * @param {number} inD глибина наповнення
 */
export function addRodGeometry(G, { x, w }, top, inD) {
  if (w <= 0) return;
  const y = top - ROD_DROP;
  const z = inD / 2;
  const len = rodLength(w);
  G.rod('part.rod', 'rod', x + (w - len) / 2, y, z, len, ROD_RZ, 'x', ROD_RY);
  // лівий тримач від стінки вправо, правий — дзеркально
  [
    [x, x + FLANGE_T],
    [x + w - FLANGE_T, x + w - FLANGE_T - CUP_L],
  ].forEach(([flange, cup]) => {
    G.rod('part.rodHolder', 'rod', flange, y, z, FLANGE_T, FLANGE_RZ, 'x', FLANGE_RY);
    G.rod('part.rodHolder', 'rod', cup, y, z, CUP_L, ROD_RZ + CUP_WALL, 'x', ROD_RY + CUP_WALL);
  });
}
