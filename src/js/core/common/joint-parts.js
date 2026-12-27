import { deepEqual } from '../../utils/helpers.js';
import { panelFrames } from './panel-frames.js';
import { jointHoles, holesByPlate } from './joints.js';
import { faceBores } from './face-bores.js';
import { msg } from './msg.js';

// З'єднання на мініфікс + шкант (core/common/joints.js) поверх специфікації типу: отвори в плитах і фурнітура.
// Застосовується в core/export.js до специфікації (projectReport) і до отворів у 3D (projectHoleMarks)
// (разом з отворами під фурнітуру — Geometry.bores, core/common/face-bores.js)
// за тією самою геометрією, тож плита специфікації й бокс у моделі мають однакові отвори.

export const MINIFIX = 'part.minifix';
export const DOWEL = 'part.dowel';
export const CONFIRMAT = 'part.confirmat';

// Невидимі зовнішні боковини за налаштуванням sides (core/settings.js)
const hiddenSides = sides => /** @type {const} */ (['left', 'right']).filter(k => sides?.[k] === false);

/**
 * Отвори стиків і фурнітури (Geometry.bores) для кожного боксу геометрії (у системі боксу) і кількість фурнітури.
 * @param {import('../types.js').Geometry} G
 * @param {import('../types.js').Panel[]} panels специфікація для цієї геометрії (з урахуванням задньої стінки)
 * @param {{ left: boolean, right: boolean }} [sides] видимість зовнішніх боковин (settings.sides): до невидимої —
 *   конфірмати замість мініфіксів
 */
export function jointsOf(G, panels, sides) {
  const frames = panelFrames(G, panels);
  const bores = faceBores(G, frames);
  const joints = jointHoles(frames, bores.points, hiddenSides(sides), bores.ends);
  bores.holes.forEach((own, f) => joints.holes.set(f, [...(joints.holes.get(f) ?? []), ...own]));
  return { frames, ...joints };
}

/**
 * Специфікація з отворами стиків і фурнітурою: рядок плити ділиться за наборами отворів (ліва й права боковини,
 * полиці біля перегородки…), загальна кількість та сама.
 * @param {import('../types.js').PartsList} P
 * @param {import('../types.js').Geometry} G
 * @param {{ left: boolean, right: boolean }} [sides] видимість зовнішніх боковин (settings.sides)
 * @returns {import('../types.js').PartsList}
 */
export function applyJointParts(P, G, sides) {
  const { frames, holes, minifix, dowels, confirmats } = jointsOf(G, P.panels, sides);
  /** @type {Map<import('../types.js').Panel, import('../types.js').Hole[][]>} */
  const pieces = new Map();
  frames.forEach(f => {
    const own = holes.get(f);
    if (!own) return;
    pieces.set(f.p, [...(pieces.get(f.p) ?? []), ...holesByPlate(f, own)]);
  });
  const panels = P.panels.flatMap(p => {
    const list = pieces.get(p);
    if (!list) return [p];
    /** @type {{ holes: import('../types.js').Hole[], q: number }[]} */
    const groups = [];
    const rest = Array.from({ length: Math.max(0, p.q - list.length) }, () => []);
    [...list, ...rest].forEach(h => {
      const g = groups.find(e => deepEqual(e.holes, h));
      g ? g.q++ : groups.push({ holes: h, q: 1 });
    });
    return groups.map(({ holes: h, q }) => {
      const all = [...(p.holes ?? []), ...h];
      const row = { ...p, q };
      delete row.holes;
      return all.length ? { ...row, holes: all } : row;
    });
  });
  const items = [...P.items];
  if (minifix) items.push({ key: MINIFIX, size: msg('itemSize.minifix'), q: minifix });
  if (confirmats) items.push({ key: CONFIRMAT, size: msg('itemSize.confirmat'), q: confirmats });
  if (dowels) items.push({ key: DOWEL, size: msg('itemSize.dowel'), q: dowels });
  return { panels, items };
}
