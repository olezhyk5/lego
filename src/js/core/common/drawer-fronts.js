// Колір фасадів шухляд (settings.drawers.front, core/settings.js), однаково для всіх типів: типи завжди будують
// фасади (part.drawerFront), колір застосовується поверх — до специфікації (projectReport) і до геометрії
// (projectGeometry) в core/export.js.

// carcass — у колір корпусу (плита без color, як решта корпусу), white — білий. Назви — у словнику: color.<id>.
export const FRONT_COLORS = ['carcass', 'white'];
export const DEFAULT_FRONT_COLOR = 'carcass';

const FRONT = 'part.drawerFront';

// Роль 3D фасаду за кольором: у колір корпусу — як плити корпусу
/** @type {Record<string, string>} */
const FRONT_LOOKS = { carcass: 'wood', white: 'frontWhite' };

/**
 * Специфікація за кольором фасадів: білі плити part.drawerFront отримують color (окремий рядок у підсумку листів).
 * @param {import('../types.js').PartsList} P
 * @param {string} color
 * @returns {import('../types.js').PartsList}
 */
export const applyFrontParts = (P, color) =>
  color === DEFAULT_FRONT_COLOR ? P : { ...P, panels: P.panels.map(p => (p.key === FRONT ? { ...p, color } : p)) };

/**
 * Геометрія за кольором фасадів: роль 3D боксів part.drawerFront.
 * @param {import('../types.js').Geometry} G
 * @param {string} color
 * @returns {import('../types.js').Geometry}
 */
export const applyFrontGeometry = (G, color) => ({
  ...G,
  boxes: G.boxes.map(b => (b.key === FRONT ? { ...b, look: FRONT_LOOKS[color] } : b)),
});
