import { deepEqual } from '../../utils/helpers.js';
import { getType } from '../registry.js';
import { settingsOf } from '../settings.js';
import { applyBackParts } from '../common/back.js';
import { panelFrames } from '../common/panel-frames.js';
import { findJoints, sideAt } from '../common/joints.js';
import { jointsOf } from '../common/joint-parts.js';
import { projectGeometry } from '../export.js';

// Бокси геометрії, прив'язані до рядків специфікації звіту, і стики між ними — основа інструкції збирання.

/**
 * @typedef {{ J: number, B: number, cams: number, dowels: number, confirmats: number }} AssemblyJoint
 *   J, B — індекси боксів: торець J лежить на пласті B; кількість кріплень стику
 */

const sameSize = (p, q) => p.key === q.key && p.mat === q.mat && p.a === q.a && p.b === q.b;

/**
 * @param {import('../types.js').Project} s
 * @param {{ L: any, P: import('../types.js').PartsList }} R projectReport(s)
 */
export function assemblyFrames(s, R) {
  const settings = settingsOf(s);
  const G = projectGeometry(s, R.L);
  const base = applyBackParts(getType(s.type).parts(s, R.L), settings.back).panels;
  const { frames, holes } = jointsOf(G, base, settings.sides);
  const index = new Map(G.boxes.map((b, i) => [b, i]));

  // бокс → рядок звіту: за набором отворів (рядки звіту поділені саме за ним), інакше — за розміром
  const left = R.P.panels.map(p => p.q);
  /** @type {Map<number, number>} */
  const rowOf = new Map();
  frames.forEach(f => {
    const own = [...(f.p.holes ?? []), ...(holes.get(f) ?? [])];
    const fits = (p, i) => left[i] > 0 && sameSize(p, f.p);
    let row = R.P.panels.findIndex((p, i) => fits(p, i) && deepEqual(p.holes ?? [], own));
    if (row < 0) row = R.P.panels.findIndex(fits);
    if (row < 0) return;
    left[row] -= f.box.stack ?? 1;
    rowOf.set(/** @type {number} */ (index.get(f.box)), row);
  });

  const byBox = new Map(frames.map(f => [f.box, f]));
  /** @type {AssemblyJoint[]} */
  const joints = findJoints(panelFrames(G, base)).map(({ J, B, n, endMax }) => {
    const f = /** @type {import('../common/panel-frames.js').PanelFrame} */ (byBox.get(J.box));
    const side = sideAt(f, n, endMax);
    const own = (holes.get(f) ?? []).filter(h => h.side === side);
    const count = use => own.filter(h => h.use === use).length;
    return {
      J: /** @type {number} */ (index.get(J.box)),
      B: /** @type {number} */ (index.get(B.box)),
      cams: count('bolt'),
      dowels: count('dowel'),
      confirmats: count('confirmatThread'),
    };
  });
  return { G, rowOf, joints };
}
