import { T } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { thickness } from './geometry-builder.js';
import { msg } from './msg.js';
import {
  drawerSideHoles,
  drawerWallHoles,
  drawerFrontHoles as frontHoles,
  frontScrewPoints,
  backWallH,
  wallLevels,
  bottomGroove,
  GROOVE_DEPTH,
} from './drawer-holes.js';
import { RUNNER_SPECS, DEFAULT_RUNNER, BOTTOM_RECESS, cabinetScrews, drawerMemberScrews } from './runners.js';

// Шухляди на напрямних — спільне для типів з шухлядами. Межі стартові: погодити з технологом.
export const DRAWER_DEPTH_GAP = 50; // шухляда коротша за глибину корпусу, мм
const MAX_DEPTH = 550; // найдовша напрямна стандартного ряду
const DEPTH_STEP = 50; // крок довжин напрямних
const MIN_FRONT_W = 200;
const MAX_FRONT_W = 1000; // ширше — дно прогинається, напрямні не тримають
// Бокова телескопічна напрямна повного висування в зазорі 13 мм (лише для моделі): три частини поруч по ширині,
// [ширина, висота] мм — від боковини корпусу до боковини шухляди. Широка — на корпусі, нерухома;
// середня висувається на половину ходу; вузька — на боковині шухляди, їде з нею.
const RUNNER_H = 45;
const RUNNER_RAILS = { outer: [5, 45], middle: [4, 38], inner: [4, 31] };
const BODY_H_GAP = 40; // стінки корпусу нижчі за фасад
const BODY_BOTTOM_GAP = 10; // дно корпусу вище за низ фасаду (бокова напрямна)
// Прихований монтаж: низ боковин шухляди над низом фасаду — під дном (вище на BOTTOM_RECESS) поміщається напрямна
const UNDER_SIDE_GAP = 15;
// Направляюча прихованого монтажу в моделі (під дном біля боковини): ширина каналу й висоти над низом фасаду
const CHANNEL_W = 20;
const UNDER_RAILS = { fixed: [3, 11], middle: [11, 19], moving: [19, 28] };
const FLANGE = { w: 2, y: 14, h: 32 };
// Шурупи направляючих 3,5 × 16 мм: у корпус і (бокова) в боковину шухляди; під прихований монтаж — ще по 2 на кожен
// з двох фіксаторів під дном шухляди
const CLIP_SCREWS = 4;
const RUNNER_HOLE_D = 2.5;
const CABINET_HOLE_DEPTH = 8; // мілко: у перегородці напрямні стоять з обох боків
const DRAWER_HOLE_DEPTH = 10;
// крок отворів у самій напрямній: на перегородці, де навпроти вже є шуруп, беремо сусідній
const RUNNER_HOLE_STEP = 9;
// Шурупи 3,5 × 16 мм дна шухляди (як у задньої стінки): один на кожні DRAWER_BOTTOM_SCREW_STEP мм периметра дна
export const DRAWER_BOTTOM_SCREW_STEP = 100;
// Корпус шухляди збирають на конфірмати 6,3 × 50 мм: на кожен з 4 кутів по 2, а якщо стінки вищі за
// DRAWER_TALL_H мм — по 3 (отвори — core/common/drawer-holes.js)
export const DRAWER_TALL_H = 200;
// Фасад шухляди кріпиться до передньої стінки корпусу шухляди шурупами 3,5 × 30 мм зсередини:
// по кутах, 30–50 мм від країв стінки (отвори — core/common/drawer-holes.js)

// Номінальна довжина напрямної NL у корпусі глибиною D: найближча менша зі стандартного ряду
export const drawerDepth = D =>
  Math.min(Math.max(Math.floor((D - DRAWER_DEPTH_GAP) / DEPTH_STEP) * DEPTH_STEP, 0), MAX_DEPTH);

/**
 * Корпус шухляди: openingW — проріз, w — зовнішня ширина, h — висота боковин, nl — довжина напрямної,
 * depth — довжина корпусу, under — прихований монтаж
 * @param {number} openingW ширина прорізу між боковинами, мм
 * @param {number} frontH висота фасаду, мм
 * @param {number} D глибина корпусу меблів, мм
 * @param {string} [runner] модель напрямних (RUNNER_SPECS)
 */
export function drawerBox(openingW, frontH, D, runner = DEFAULT_RUNNER) {
  const spec = RUNNER_SPECS[runner];
  const nl = drawerDepth(D);
  return {
    runner,
    under: spec.under,
    openingW,
    w: Math.max(openingW - spec.deduct, 2 * T),
    h: Math.max(frontH - BODY_H_GAP, 0),
    nl,
    depth: Math.max(nl - spec.sklCut, 0),
  };
}

const bottomT = () => thickness('hardboard');

// Низ боковин шухляди над низом фасаду
const sideBottom = ({ under }) => (under ? UNDER_SIDE_GAP : BODY_BOTTOM_GAP + bottomT());

// Конфірмати однієї шухляди: 2 кінці × 2 боки × осі передньої й задньої стінок
export const drawerConfirmatCount = box => {
  const { front, back } = wallLevels(box, DRAWER_TALL_H, bottomT());
  return 2 * (front.length + back.length);
};

// Шурупи фасаду однієї шухляди: по кутах передньої стінки, 4 (у дуже малої стінки ряди зливаються)
export const drawerFrontScrewCount = ({ w, h }) => frontScrewPoints(w - 2 * T, h).length;

// Шурупи дна однієї шухляди: бокова напрямна — по периметру; прихована — дно в пазах, лише в задню стінку
export const drawerBottomScrewCount = ({ w, depth, under }) =>
  Math.ceil((under ? w - 2 * T : 2 * (w + depth)) / DRAWER_BOTTOM_SCREW_STEP);

// Дно ДВП: бокова напрямна — під стінками на всю ширину; прихована — в пазах боковин і передньої стінки
const bottomSize = ({ w, depth, under }) =>
  under ? { a: w - 2 * T + 2 * (GROOVE_DEPTH - 1), b: depth - T + GROOVE_DEPTH - 1 } : { a: w, b: depth };

// Шурупи напрямних однієї шухляди (пара)
export const drawerRunnerScrewCount = ({ runner, nl, under }) => {
  const cabinet = cabinetScrews(RUNNER_SPECS[runner], nl).length;
  return 2 * cabinet + (under ? CLIP_SCREWS : 2 * drawerMemberScrews(nl).length);
};

/**
 * Отвори фасаду шухляди під шурупи до передньої стінки корпусу box; корпус — посередині фасаду шириною frontW.
 * @param {number} frontW
 * @param {ReturnType<typeof drawerBox>} box
 */
export const drawerFrontHoles = (frontW, box) => frontHoles(frontW, box, sideBottom(box));

/**
 * Плити корпусу з отворами присадки й пазами, напрямні, конфірмати, шурупи напрямних, дна й фасаду q однакових
 * шухляд. Передня й задня стінки — між боковинами (передня — ще з отворами під шурупи фасаду). Отвори під шурупи
 * напрямних задає геометрія (G.bore).
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {ReturnType<typeof drawerBox>} box
 * @param {number} q
 */
export function addDrawerParts(P, box, q) {
  const { w, h, nl, depth, under } = box;
  const t = bottomT();
  const grooves = side => (under ? [bottomGroove(side)] : []);
  const inner = w - 2 * T;
  P.drilledPanel('part.drawerSide', depth, h, 2 * q, drawerSideHoles(box, DRAWER_TALL_H, t), grooves('f1'));
  P.drilledPanel('part.drawerWallFront', inner, h, q, drawerWallHoles(box, DRAWER_TALL_H, t, true), grooves('f2'));
  P.drilledPanel('part.drawerWall', inner, backWallH(box, t), q, drawerWallHoles(box, DRAWER_TALL_H, t, false));
  const bottom = bottomSize(box);
  P.panel('part.drawerBottom', bottom.a, bottom.b, q, 'hardboard');
  P.item('part.runner', msg('itemSize.runner', { l: nl }), q); // пара на шухляду
  P.item('part.runnerScrew', msg('itemSize.runnerScrew'), drawerRunnerScrewCount(box) * q);
  P.item('part.drawerConfirmat', msg('itemSize.drawerConfirmat'), drawerConfirmatCount(box) * q);
  P.item('part.drawerBottomScrew', msg('itemSize.drawerBottomScrew'), drawerBottomScrewCount(box) * q);
  P.item('part.drawerFrontScrew', msg('itemSize.drawerFrontScrew'), drawerFrontScrewCount(box) * q);
}

// Отвори під шурупи напрямних: у стінках прорізу й (бокова напрямна) у боковинах шухляди
function addRunnerBores(G, box, x, y, zFront) {
  const spec = RUNNER_SPECS[box.runner];
  const sideY = y + sideBottom(box);
  const cabinetY = spec.under ? y + spec.screwY : sideY + box.h / 2;
  const bore = (bx, by, pos, dir, depth, alt) =>
    G.bore({ x: bx, y: by, z: zFront - pos, axis: 'x', dir, d: RUNNER_HOLE_D, depth }, alt);
  cabinetScrews(spec, box.nl).forEach(pos => {
    const alt = { z: zFront - pos - RUNNER_HOLE_STEP };
    bore(x, cabinetY, pos, -1, CABINET_HOLE_DEPTH, alt);
    bore(x + box.openingW, cabinetY, pos, 1, CABINET_HOLE_DEPTH, alt);
  });
  if (spec.under) return;
  const left = x + (box.openingW - box.w) / 2;
  drawerMemberScrews(box.nl)
    .filter(pos => pos < box.depth)
    .forEach(pos => {
      bore(left, sideY + box.h / 2, pos, 1, DRAWER_HOLE_DEPTH);
      bore(left + box.w, sideY + box.h / 2, pos, -1, DRAWER_HOLE_DEPTH);
    });
}

/**
 * Частини напрямних обох боків: бокові — три поруч по ширині в зазорі, приховані — одна під одною під дном.
 * Повертає функції, що додають нерухому, середню (на половину ходу) і рухому частини.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {ReturnType<typeof drawerBox>} box
 */
function runnerRails(G, box, x, y, zFront) {
  const { openingW, w, h, nl } = box;
  const gap = (openingW - w) / 2;
  const z = zFront - nl;
  // деталь на відстані dx від стінки прорізу, дзеркально з обох боків
  const pair = (look, dx, ry, rw, rh) => {
    G.hardware('part.runner', look, x + dx, ry, z, rw, rh, nl);
    G.hardware('part.runner', look, x + openingW - dx - rw, ry, z, rw, rh, nl);
  };
  if (box.under) {
    const level = (part, look) => {
      const [lo, hi] = UNDER_RAILS[part];
      pair(look, gap + T, y + lo, CHANNEL_W, hi - lo);
    };
    return {
      fixed: () => {
        pair('steel', 0, y + FLANGE.y, FLANGE.w, FLANGE.h);
        // перемичка під боковиною шухляди від полиці на стінці до каналу
        pair('steel', FLANGE.w, y + UNDER_RAILS.fixed[1], gap + T - FLANGE.w, FLANGE.y - UNDER_RAILS.fixed[1]);
        level('fixed', 'steel');
      },
      middle: () => level('middle', 'handle'),
      moving: () => level('moving', 'steel'),
    };
  }
  // бокова: по центру боковини, висота не більша за неї
  const k = Math.min(RUNNER_H, h) / RUNNER_H;
  const rail = (part, look) => () => {
    const [rw, rh] = RUNNER_RAILS[part];
    const dx = part === 'outer' ? 0 : part === 'middle' ? RUNNER_RAILS.outer[0] : gap - rw;
    pair(look, dx, y + sideBottom(box) + (h - rh * k) / 2, rw, rh * k);
  };
  return { fixed: rail('outer', 'steel'), middle: rail('middle', 'handle'), moving: rail('inner', 'steel') };
}

/**
 * Шухляда в моделі: рухома група з фасадом (addFront), корпусом і рухомими частинами напрямних,
 * середні частини напрямних — група, що висувається на половину ходу, нерухомі — на корпусі.
 * Тут же — отвори під шурупи напрямних.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {ReturnType<typeof drawerBox>} box
 * @param {number} x лівий край прорізу
 * @param {number} y низ фасаду
 * @param {number} zFront передня площина корпусу шухляди (задня площина фасаду)
 * @param {() => void} addFront фасад, ручка — висуваються разом з корпусом
 */
export function addDrawerGeometry(G, box, x, y, zFront, addFront) {
  const { w, h, nl, depth, under } = box;
  const t = bottomT();
  const left = x + (box.openingW - w) / 2;
  const z = zFront - depth;
  const wallY = y + sideBottom(box);
  const backH = backWallH(box, t);
  const bottom = bottomSize(box);
  const rails = runnerRails(G, box, x, y, zFront);
  const drawer = G.moving([0, 0, 1], nl, () => {
    addFront();
    if (under)
      G.panel(
        'part.drawerBottom',
        'back',
        left + T - (bottom.a - (w - 2 * T)) / 2,
        wallY + BOTTOM_RECESS,
        z,
        bottom.a,
        t,
        bottom.b,
        'hardboard',
      );
    else G.panel('part.drawerBottom', 'back', left, y + BODY_BOTTOM_GAP, z, w, t, depth, 'hardboard');
    G.panel('part.drawerSide', 'wood', left, wallY, z, T, h, depth);
    G.panel('part.drawerSide', 'wood', left + w - T, wallY, z, T, h, depth);
    G.panel('part.drawerWall', 'wood', left + T, wallY + h - backH, z, w - 2 * T, backH, T);
    G.panel('part.drawerWallFront', 'wood', left + T, wallY, zFront - T, w - 2 * T, h, T);
    rails.moving();
  });
  G.moving([0, 0, 1], nl / 2, rails.middle, drawer);
  rails.fixed();
  addRunnerBores(G, box, x, y, zFront);
}

/**
 * Попередження для шухляд однієї зони / модуля; depth — номінальна довжина напрямної
 * @param {{ name: import('../types.js').Msg, frontW: number, depth: number, runner?: string }} p
 * @returns {import('../types.js').Msg[]}
 */
export function drawerWarnings({ name, frontW, depth, runner = DEFAULT_RUNNER }) {
  const out = [];
  const min = RUNNER_SPECS[runner].minNL;
  if (depth < min) out.push(msg('check.drawerShallow', { name, d: round(depth), min }));
  if (frontW < MIN_FRONT_W) out.push(msg('check.drawerNarrow', { name, w: round(frontW), min: MIN_FRONT_W }));
  if (frontW > MAX_FRONT_W) out.push(msg('check.drawerWide', { name, w: round(frontW), max: MAX_FRONT_W }));
  return out;
}
