import { T } from '../../config/constants.js';
import { addHandleParts, addHandleBores, HANDLE_LEN } from './opening.js';
import { addHingeParts, addHingeCups, addHingeArms, addHingeBores } from './hinges.js';

/** @typedef {import('./doors.js').Door} Door */

// Двері в специфікацію й модель: плити, петлі, ручки

/**
 * Двері, петлі й ручки (чи штовхачі) в специфікацію
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {Door[]} doors
 * @param {boolean} [push]
 */
export function addDoorParts(P, doors, push = false) {
  doors.forEach(d => P.panel('part.door', d.w, d.h, 1));
  addHingeParts(
    P,
    doors.map(d => ({ mount: d.mount, count: d.hinges.length })),
    push,
  );
  if (!push) addHandleParts(P, doors.length);
}

// Кут відчинення дверей у моделі, градуси (клік відчиняє на 90% — viewer/moves.js)
export const OPEN_ANGLE = 100;
// Розміри ручки дверей, потрібні лише для моделі, мм
const HANDLE = { w: 12, h: HANDLE_LEN, d: 18, inset: 40, y: 1050, edge: 100 };

/**
 * Двері з ручками в модель
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {Door[]} doors
 * @param {number} front передня площина дверей
 * @param {boolean} [push] без ручок
 */
export function addDoorGeometry(G, doors, front, push = false) {
  doors.forEach(d => {
    // петлі — по передньому краю дверей з боку side
    const left = d.side === 'left';
    const swing = { x: left ? d.x : d.x + d.w, z: front, angle: left ? -OPEN_ANGLE : OPEN_ANGLE };
    G.swinging(swing, () => {
      addDoor(G, d, front, push);
      addHingeCups(G, d, front);
    });
    addHingeArms(G, d, front);
    addHingeBores(G, d, front);
  });
}

/** @type {(G: import('./geometry-builder.js').GeometryBuilder, d: Door, front: number, push: boolean) => void} */
function addDoor(G, d, front, push) {
  G.panel('part.door', 'wood', d.x, d.y, front - T, d.w, d.h, T);
  if (push) return;
  // ручка — з боку, протилежного петлям, на зручній висоті в межах дверей
  const x = d.side === 'left' ? d.x + d.w - HANDLE.inset - HANDLE.w : d.x + HANDLE.inset;
  const mid = Math.min(Math.max(HANDLE.y, d.y + HANDLE.edge), d.y + d.h - HANDLE.edge);
  G.hardware('part.handle', 'handle', x, mid - HANDLE.h / 2, front, HANDLE.w, HANDLE.h, HANDLE.d);
  addHandleBores(G, x + HANDLE.w / 2, mid, front - T, true);
}
