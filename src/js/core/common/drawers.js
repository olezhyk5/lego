import { T } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { thickness } from './geometry-builder.js';
import { msg } from './msg.js';
import {
  drawerSideHoles,
  drawerWallHoles,
  drawerFrontHoles as frontHoles,
  confirmatLevels,
  frontScrewPoints,
} from './drawer-holes.js';

// Шухляди на напрямних — спільне для типів з шухлядами. Межі стартові: погодити з технологом.
export const DRAWER_DEPTH_GAP = 50; // шухляда коротша за глибину корпусу, мм
const MIN_DEPTH = 250; // коротших напрямних не буває
const MAX_DEPTH = 550; // найдовша напрямна стандартного ряду
const DEPTH_STEP = 50; // крок довжин напрямних
const MIN_FRONT_W = 200;
const MAX_FRONT_W = 1000; // ширше — дно прогинається, напрямні не тримають
const RUNNER_GAP = 13; // зазор під напрямну на бік, мм
// Телескопічна напрямна повного висування в зазорі RUNNER_GAP (лише для моделі): три частини поруч по ширині,
// [ширина, висота] мм — від боковини корпусу до боковини шухляди. Широка — на корпусі, нерухома;
// середня висувається на половину ходу; вузька — на боковині шухляди, їде з нею.
const RUNNER_H = 45;
const RUNNER_RAILS = { outer: [5, 45], middle: [4, 38], inner: [4, 31] };
const BODY_H_GAP = 40; // стінки корпусу нижчі за фасад
const BODY_BOTTOM_GAP = 10; // дно корпусу вище за низ фасаду
// Шурупи 3,5 × 16 мм дна шухляди (як у задньої стінки): один на кожні DRAWER_BOTTOM_SCREW_STEP мм периметра дна
export const DRAWER_BOTTOM_SCREW_STEP = 100;
// Корпус шухляди збирають на конфірмати 6,3 × 50 мм: на кожен з 4 кутів по 2, а якщо стінки вищі за
// DRAWER_TALL_H мм — по 3 (отвори — core/common/drawer-holes.js)
export const DRAWER_TALL_H = 200;
// Фасад шухляди кріпиться до передньої стінки корпусу шухляди шурупами 3,5 × 30 мм зсередини:
// по кутах, 30–50 мм від країв стінки (отвори — core/common/drawer-holes.js)

// Глибина шухляди в корпусі глибиною D = довжина напрямної: найближча менша зі стандартного ряду
export const drawerDepth = D =>
  Math.min(Math.max(Math.floor((D - DRAWER_DEPTH_GAP) / DEPTH_STEP) * DEPTH_STEP, 0), MAX_DEPTH);

/**
 * Розміри корпусу шухляди: w — зовнішня ширина, h — висота стінок, depth — глибина
 * @param {number} openingW ширина прорізу між боковинами, мм
 * @param {number} frontH висота фасаду, мм
 * @param {number} D глибина корпусу меблів, мм
 */
export const drawerBox = (openingW, frontH, D) => ({
  w: Math.max(openingW - 2 * RUNNER_GAP, 2 * T),
  h: Math.max(frontH - BODY_H_GAP, 0),
  depth: drawerDepth(D),
});

// Конфірмати однієї шухляди: 4 кути × висоти конфірматів у стінці h (2 або 3; в дуже низькій — 1)
export const drawerConfirmatCount = ({ h }) => 4 * confirmatLevels(h, DRAWER_TALL_H).length;

// Шурупи фасаду однієї шухляди: по кутах передньої стінки, 4 (у дуже малої стінки ряди зливаються)
export const drawerFrontScrewCount = ({ w, h }) => frontScrewPoints(w - 2 * T, h).length;

// Шурупи дна однієї шухляди: периметр 2 × (w + depth) / DRAWER_BOTTOM_SCREW_STEP, вгору до цілого
export const drawerBottomScrewCount = ({ w, depth }) => Math.ceil((2 * (w + depth)) / DRAWER_BOTTOM_SCREW_STEP);

// Низ стінок корпусу шухляди над низом фасаду: зазор + дно з ДВП під стінками
const wallBottom = () => BODY_BOTTOM_GAP + thickness('hardboard');

/**
 * Отвори фасаду шухляди під шурупи до передньої стінки корпусу box; корпус — посередині фасаду шириною frontW.
 * @param {number} frontW
 * @param {ReturnType<typeof drawerBox>} box
 */
export const drawerFrontHoles = (frontW, box) => frontHoles(frontW, box, wallBottom());

/**
 * Плити корпусу з отворами присадки, напрямні, конфірмати корпусу, шурупи дна й фасаду q однакових шухляд.
 * Передня й задня стінки — між боковинами (передня — ще з отворами під шурупи фасаду), дно з ДВП — під стінками.
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {ReturnType<typeof drawerBox>} box
 * @param {number} q
 */
export function addDrawerParts(P, box, q) {
  const { w, h, depth } = box;
  P.drilledPanel('part.drawerSide', depth, h, 2 * q, drawerSideHoles(box, DRAWER_TALL_H));
  P.drilledPanel('part.drawerWallFront', w - 2 * T, h, q, drawerWallHoles(box, DRAWER_TALL_H, true));
  P.drilledPanel('part.drawerWall', w - 2 * T, h, q, drawerWallHoles(box, DRAWER_TALL_H, false));
  P.panel('part.drawerBottom', w, depth, q, 'hardboard');
  P.item('part.runner', msg('itemSize.runner', { l: depth }), q); // пара на шухляду
  P.item('part.drawerConfirmat', msg('itemSize.drawerConfirmat'), drawerConfirmatCount({ h }) * q);
  P.item('part.drawerBottomScrew', msg('itemSize.drawerBottomScrew'), drawerBottomScrewCount({ w, depth }) * q);
  P.item('part.drawerFrontScrew', msg('itemSize.drawerFrontScrew'), drawerFrontScrewCount(box) * q);
}

/**
 * Шухляда в моделі: рухома група з фасадом (addFront), корпусом і вузькими частинами напрямних,
 * середні частини напрямних — група, що висувається на половину ходу, широкі — нерухомо на корпусі.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {ReturnType<typeof drawerBox>} box
 * @param {number} x лівий край прорізу
 * @param {number} y низ фасаду
 * @param {number} zFront передня площина корпусу шухляди (задня площина фасаду)
 * @param {() => void} addFront фасад, ручка — висуваються разом з корпусом
 */
export function addDrawerGeometry(G, box, x, y, zFront, addFront) {
  const { w, h, depth } = box;
  const bottomT = thickness('hardboard');
  const left = x + RUNNER_GAP;
  const z = zFront - depth;
  const wallY = y + wallBottom();
  // частина напрямної з обох боків: dx — відступ від боковини корпусу, висота за висотою стінок h, по центру їх
  const k = Math.min(RUNNER_H, h) / RUNNER_H;
  const rails = (/** @type {keyof typeof RUNNER_RAILS} */ part, look) => {
    const [rw, rh] = RUNNER_RAILS[part];
    const dx = part === 'outer' ? 0 : part === 'middle' ? RUNNER_RAILS.outer[0] : RUNNER_GAP - rw;
    const ry = wallY + (h - rh * k) / 2;
    G.hardware('part.runner', look, x + dx, ry, z, rw, rh * k, depth);
    G.hardware('part.runner', look, left + w + RUNNER_GAP - dx - rw, ry, z, rw, rh * k, depth);
  };
  const drawer = G.moving([0, 0, 1], depth, () => {
    addFront();
    G.panel('part.drawerBottom', 'back', left, y + BODY_BOTTOM_GAP, z, w, bottomT, depth, 'hardboard');
    G.panel('part.drawerSide', 'wood', left, wallY, z, T, h, depth);
    G.panel('part.drawerSide', 'wood', left + w - T, wallY, z, T, h, depth);
    G.panel('part.drawerWall', 'wood', left + T, wallY, z, w - 2 * T, h, T);
    G.panel('part.drawerWallFront', 'wood', left + T, wallY, zFront - T, w - 2 * T, h, T);
    rails('inner', 'steel');
  });
  G.moving([0, 0, 1], depth / 2, () => rails('middle', 'handle'), drawer);
  rails('outer', 'steel');
}

/**
 * Попередження для шухляд однієї зони / модуля
 * @param {{ name: import('../types.js').Msg, frontW: number, depth: number }} p
 * @returns {import('../types.js').Msg[]}
 */
export function drawerWarnings({ name, frontW, depth }) {
  const out = [];
  if (depth < MIN_DEPTH) out.push(msg('check.drawerShallow', { name, d: round(depth), min: MIN_DEPTH }));
  if (frontW < MIN_FRONT_W) out.push(msg('check.drawerNarrow', { name, w: round(frontW), min: MIN_FRONT_W }));
  if (frontW > MAX_FRONT_W) out.push(msg('check.drawerWide', { name, w: round(frontW), max: MAX_FRONT_W }));
  return out;
}
