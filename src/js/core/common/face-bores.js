import { AXES } from './panel-frames.js';
import { holeAt, sideAt } from './joints.js';

// Отвори під фурнітуру, яку кріплять до пласті (тримачі штанги…) чи торця плити (ніжки боковин): тип задає їх у геометрії точками моделі
// (Geometry.bores), а плиту, у якій вони лежать, знаходимо тут. Система координат отворів — Hole у core/types.js.

const EPS = 0.5;
const SIZES = /** @type {const} */ (['w', 'h', 'd']);

/** @typedef {import('./panel-frames.js').PanelFrame} PanelFrame */

/**
 * Отвори Geometry.bores для плит: у системі боксу (holes) і — лише ті, що в пластях, — точками моделі (points),
 * щоб стики їх оминали, а торцеві (ends) — щоб їх оминали шканти цоколя. Точка на пласті однієї плити й торці
 * іншої — отвір у пласті.
 * @param {import('../types.js').Geometry} G
 * @param {PanelFrame[]} frames
 * @returns {{ holes: Map<PanelFrame, import('../types.js').Hole[]>, points: Map<PanelFrame, { p: number[], d: number }[]>,
 *   ends: Map<PanelFrame, { p: number[], d: number, depth: number, axis: number, dir: number }[]> }}
 */
export function faceBores(G, frames) {
  const holes = new Map();
  const points = new Map();
  const ends = new Map();
  (G.bores ?? []).forEach(({ x, y, z, axis, dir, d, depth, use }) => {
    const p = [x, y, z];
    const n = AXES.indexOf(axis);
    const isFace = ({ box }) => {
      const size = SIZES.map(k => box[k]);
      return size.indexOf(Math.min(...size)) === n;
    };
    const hit = frames.filter(({ box }) => {
      const size = SIZES.map(k => box[k]);
      return AXES.every((k, i) => {
        const [lo, hi] = [box[k], box[k] + size[i]];
        // поверхня, з якої свердлять: більший кінець осі, якщо свердло йде в менший бік, і навпаки
        return i === n ? Math.abs(p[i] - (dir < 0 ? hi : lo)) < EPS : p[i] > lo && p[i] < hi;
      });
    });
    const f = hit.find(isFace) ?? hit[0];
    if (!f) return;
    holes.set(f, [...(holes.get(f) ?? []), holeAt(f, sideAt(f, n, dir < 0), p, d, depth, use)]);
    if (isFace(f)) points.set(f, [...(points.get(f) ?? []), { p, d }]);
    else ends.set(f, [...(ends.get(f) ?? []), { p, d, depth, axis: n, dir }]);
  });
  return { holes, points, ends };
}
