import { MATERIALS } from '../../config/materials.js';
import { panelFrames, turnDir, AXES, SIZES } from './panel-frames.js';

// Підсвітка кромки в 3D: на які грані боксів геометрії лягають кромковані торці плит специфікації.
// Чиста функція без Three.js: viewer лише малює готові смужки двома кольорами (видимі / невидимі торці).
// Де лежать торці плити в моделі — panelFrames (core/common/panel-frames.js).

/** @typedef {'visible' | 'hidden'} EdgeKind */
/**
 * Смужка підсвітки: бокс (мм, як у геометрії) на грані плити, kind — видимий чи невидимий торець,
 * move — рухома група (шухляда), щоб смужка висувалася разом з плитою.
 * @typedef {{ x: number, y: number, z: number, w: number, h: number, d: number, kind: EdgeKind, move?: number }} EdgeMark
 */

// Товщина смужки, мм: трохи назовні від грані, щоб не зливатися з площиною торця
export const EDGE_MARK_T = 1.5;

/**
 * Вид кожного торця плити: visible — торець, який кромкує специфікація, hidden — решта торців плити матеріалу з кромкою;
 * null — без кромки (матеріал без кромки або товщина 0 у налаштуваннях).
 * @param {import('../types.js').Panel} p плита до applyEdgeSettings
 * @param {{ visible: number, hidden: number }} settings
 * @returns {Record<keyof import('../types.js').Edges, EdgeKind | null>}
 */
export function edgeKinds(p, { visible, hidden }) {
  const has = Boolean(MATERIALS[p.mat].edge);
  /** @param {'a1' | 'a2' | 'b1' | 'b2'} side */
  const kind = side => {
    if (!has) return null;
    if (p.edges[side]) return visible > 0 ? 'visible' : null;
    return hidden > 0 ? 'hidden' : null;
  };
  return { a1: kind('a1'), a2: kind('a2'), b1: kind('b1'), b2: kind('b2') };
}

/**
 * Смужки підсвітки кромки для геометрії.
 * @param {import('../types.js').Geometry} G
 * @param {import('../types.js').Panel[]} panels специфікація до applyEdgeSettings (з урахуванням задньої стінки)
 * @param {{ visible: number, hidden: number }} settings товщини кромки з налаштувань проєкту
 * @returns {EdgeMark[]}
 */
export function edgeMarks(G, panels, settings) {
  /** @type {EdgeMark[]} */
  const out = [];
  panelFrames(G, panels).forEach(({ box, p, turn, aAxis, bAxis }) => {
    const world = [box.w, box.h, box.d];
    const kinds = edgeKinds(p, settings);
    /** @type {[keyof typeof kinds, number, number][]} сторона, вісь, напрямок (+1 — більший кінець) */
    const sides = [
      ['a1', bAxis, 1],
      ['a2', bAxis, -1],
      ['b1', aAxis, 1],
      ['b2', aAxis, -1],
    ];
    sides.forEach(([side, axis, sign]) => {
      const kind = kinds[side];
      if (!kind) return;
      const dir = [0, 0, 0];
      dir[axis] = sign;
      const wd = turnDir(turn, dir);
      const k = wd.findIndex(v => v !== 0);
      const m = { x: box.x, y: box.y, z: box.z, w: box.w, h: box.h, d: box.d };
      const pos = AXES[k];
      const size = SIZES[k];
      m[pos] = wd[k] > 0 ? box[pos] + world[k] : box[pos] - EDGE_MARK_T;
      m[size] = EDGE_MARK_T;
      out.push({ ...m, kind, ...(box.move === undefined ? {} : { move: box.move }) });
    });
  });
  return out;
}
