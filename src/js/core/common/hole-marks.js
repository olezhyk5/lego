import { panelFrames, worldAxis, worldCoord, AXES } from './panel-frames.js';

// Отвори присадки в 3D: циліндри в координатах моделі для отворів плит специфікації (Panel.holes).
// Чиста функція без Three.js: viewer лише малює готові циліндри.

/**
 * Циліндр отвору: від точки (x, y, z) на len уздовж axis у додатний бік (як GeometryRod), r — радіус;
 * move — рухома група (шухляда), щоб отвір висувався разом з плитою.
 * @typedef {{ x: number, y: number, z: number, len: number, r: number, axis: 'x' | 'y' | 'z', move?: number }} HoleMark
 */

/**
 * Циліндри отворів для геометрії.
 * @param {import('../types.js').Geometry} G
 * @param {import('../types.js').Panel[]} panels специфікація (з урахуванням задньої стінки)
 * @param {(f: import('./panel-frames.js').PanelFrame) => import('../types.js').Hole[]} [extra] ще отвори боксу
 *   в його системі (стики на мініфіксах, core/common/joints.js)
 * @returns {HoleMark[]}
 */
export function holeMarks(G, panels, extra = () => []) {
  /** @type {HoleMark[]} */
  const out = [];
  panelFrames(G, panels).forEach(f => {
    const { box, local, aAxis, bAxis, tAxis } = f;
    [...(f.p.holes ?? []), ...extra(f)].forEach(hole => {
      const z = hole.z ?? local[tAxis] / 2;
      // вісь отвору в координатах стіни: пласть — товщина, торці b1, b2 — вісь a, торці a1, a2 — вісь b;
      // «1» — свердлять від більшого кінця осі
      const face = hole.side === 'f1' || hole.side === 'f2';
      const axis = face ? tAxis : hole.side[0] === 'b' ? aAxis : bAxis;
      const fromEnd = hole.side.endsWith('1');
      // точка отвору у двох інших осях: { вісь стіни: відстань від її меншого кінця }
      const at = new Map([
        [aAxis, hole.x],
        [bAxis, hole.y],
        [tAxis, z],
      ]);
      at.delete(axis);
      const [u0, u1] = fromEnd ? [local[axis] - hole.depth, local[axis]] : [0, hole.depth];
      const m = { x: 0, y: 0, z: 0 };
      at.forEach((u, i) => (m[AXES[worldAxis(f.turn, i).k]] = worldCoord(f, i, u)));
      const k = worldAxis(f.turn, axis).k;
      m[AXES[k]] = Math.min(worldCoord(f, axis, u0), worldCoord(f, axis, u1));
      out.push({
        ...m,
        len: hole.depth,
        r: hole.d / 2,
        axis: AXES[k],
        ...(box.move === undefined ? {} : { move: box.move }),
      });
    });
  });
  return out;
}
