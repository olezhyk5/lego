import { MATERIALS } from '../../config/materials.js';

// Задня стінка за налаштуваннями проєкту (settings.back, core/settings.js), однаково для всіх типів:
// типи завжди будують задню стінку (part.back) і її шурупи (part.backScrew), а із зонами шухляд — ще й плиту за ними
// (part.drawerZoneBack); це застосовується поверх —
// до специфікації (projectReport) і до геометрії (projectGeometry) в core/export.js.

// Кольори задньої стінки: white — біла ДВП, carcass — ДВП у колір корпусу. Назви — у словнику: color.<id>.
export const BACK_COLORS = ['white', 'carcass'];

const BACK = 'part.back';
const BACK_SCREW = 'part.backScrew';
// Плита ДСП, що закриває ззаду ряд зон шухляд, коли задньої стінки немає (будує core/common/section-build.js)
export const DRAWER_ZONE_BACK = 'part.drawerZoneBack';

// Роль 3D задньої стінки за кольором: у колір корпусу — як плити корпусу
/** @type {Record<string, string>} */
const BACK_LOOKS = { white: 'backWhite', carcass: 'wood' };

// Деталі, чий задній торець (a2, сторони — core/common/edges.js) без задньої стінки стає видимим
const BACK_EDGE_KEYS = [
  'part.side',
  'part.top',
  'part.bottom',
  'part.divider',
  'part.joinSide',
  'part.drawerSpacer',
  'part.topZoneShelf',
  'part.zoneShelf',
  'part.shelf',
  'part.removableShelf',
];

/** @typedef {{ enabled: boolean, color: string }} BackSettings */

/**
 * Специфікація за налаштуваннями задньої стінки.
 * Є стінка → у плит part.back з'являється color, плит за шухлядами немає. Немає → без part.back і шурупів, але з
 * плитами за шухлядами, а задні торці деталей з BACK_EDGE_KEYS кромкуються як видимі (кромкою матеріалу;
 * товщину потім задає applyEdgeSettings).
 * @param {import('../types.js').PartsList} P
 * @param {BackSettings} back
 * @returns {import('../types.js').PartsList}
 */
export function applyBackParts(P, { enabled, color }) {
  if (enabled)
    return {
      ...P,
      panels: P.panels.filter(p => p.key !== DRAWER_ZONE_BACK).map(p => (p.key === BACK ? { ...p, color } : p)),
    };
  return {
    panels: P.panels
      .filter(p => p.key !== BACK)
      .map(p => {
        const edge = MATERIALS[p.mat].edge;
        if (!edge || !BACK_EDGE_KEYS.includes(p.key) || p.edges.a2) return p;
        return { ...p, edges: { ...p.edges, a2: edge } };
      }),
    items: P.items.filter(i => i.key !== BACK_SCREW),
  };
}

/**
 * Геометрія за налаштуваннями задньої стінки: без неї — без боксів part.back, з нею — роль 3D за кольором
 * і без плит за шухлядами.
 * @param {import('../types.js').Geometry} G
 * @param {BackSettings} back
 * @returns {import('../types.js').Geometry}
 */
export function applyBackGeometry(G, { enabled, color }) {
  const boxes = enabled
    ? G.boxes.filter(b => b.key !== DRAWER_ZONE_BACK).map(b => (b.key === BACK ? { ...b, look: BACK_LOOKS[color] } : b))
    : G.boxes.filter(b => b.key !== BACK);
  return { ...G, boxes };
}
