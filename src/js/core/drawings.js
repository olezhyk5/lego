import { DEFAULT_MATERIAL, MATERIALS } from '../config/materials.js';
import { projectReport, projectGeometry } from './export.js';
import { panelFrames } from './common/panel-frames.js';

// Дані креслень деталей ДСП: номери, види пластей, торці й пронумеровані отвори. Без тексту й без пікселів.

/** @typedef {import('./types.js').Panel} Panel */
/** @typedef {import('./types.js').Hole} Hole */
/** @typedef {'a1' | 'a2' | 'b1' | 'b2'} EndSide */
/** @typedef {Hole & { n: number, through: boolean }} DrawingHole */
/**
 * Вид на пласть: mirrored — вісь x (0 біля торця b2) іде справа наліво.
 * @typedef {{ face: 'f1' | 'f2', mirrored: boolean }} DrawingView
 */
/**
 * @typedef {{ number: number, panel: Panel, t: number, views: DrawingView[],
 *   holes: DrawingHole[] }} PartDrawing
 */

/** @type {EndSide[]} */
export const END_SIDES = ['a1', 'a2', 'b1', 'b2'];
const FACES = /** @type {const} */ (['f1', 'f2']);

/**
 * Номери деталей ДСП — по порядку рядків специфікації; інші матеріали номера не мають.
 * @param {Panel[]} panels
 * @returns {Map<Panel, number>}
 */
export function partNumbers(panels) {
  return new Map(panels.filter(p => p.mat === DEFAULT_MATERIAL).map((p, i) => [p, i + 1]));
}

const pieceId = p => `${p.key}|${p.a}|${p.b}`;

// Чи утворюють осі a, b і товщини плити в моделі праву трійку (a × b дивиться в бік f1)
const rightHanded = ({ aAxis, bAxis }) => (bAxis - aAxis + 3) % 3 === 1;

/**
 * Креслення однієї плити. Отвори нумеруються: спершу пласті (у порядку видів), потім торці a1, a2, b1, b2;
 * усередині — за x, y, z.
 * @param {Panel} panel
 * @param {number} number
 * @param {boolean} right чи права трійка осей плити в моделі
 * @returns {PartDrawing}
 */
export function partDrawing(panel, number, right) {
  const t = panel.t ?? MATERIALS[panel.mat].t;
  const all = panel.holes ?? [];
  const count = face => all.filter(h => h.side === face).length;
  // спершу пласть, де отворів більше; без отворів у пластях — один вид (f1)
  const faces = FACES.filter(count).sort((a, b) => count(b) - count(a));
  const views = (faces.length ? faces : FACES.slice(0, 1)).map(face => ({
    face,
    mirrored: face === 'f1' ? !right : right,
  }));
  const order = [...views.map(v => v.face), ...END_SIDES];
  const holes = [...all]
    .sort((a, b) => order.indexOf(a.side) - order.indexOf(b.side) || a.x - b.x || a.y - b.y || (a.z ?? 0) - (b.z ?? 0))
    .map((h, i) => ({ ...h, n: i + 1, through: (h.side === 'f1' || h.side === 'f2') && h.depth >= t }));
  return { number, panel, t, views, holes };
}

/**
 * Чи права трійка осей плити в моделі — від цього залежить, з якого боку пласті вісь x дзеркальна.
 * @param {import('./types.js').Project} s
 * @param {ReturnType<typeof projectReport>} R
 * @returns {(p: Panel) => boolean}
 */
export function panelHands(s, R) {
  const frames = panelFrames(projectGeometry(s, R.L), R.P.panels);
  const hands = new Map();
  // однакові за ключем і розмірами плити лежать у моделі однаково; запасний варіант — за ключем
  frames.forEach(f => {
    hands.set(f.p.key, rightHanded(f));
    hands.set(pieceId(f.p), rightHanded(f));
  });
  return p => hands.get(pieceId(p)) ?? hands.get(p.key) ?? true;
}

/**
 * Креслення всіх деталей ДСП проєкту.
 * @param {import('./types.js').Project} s
 * @param {ReturnType<typeof projectReport>} [R]
 * @returns {PartDrawing[]}
 */
export function projectDrawings(s, R = projectReport(s)) {
  const right = panelHands(s, R);
  return [...partNumbers(R.P.panels)].map(([p, n]) => partDrawing(p, n, right(p)));
}
