import {
  T,
  TOP_MOUNTS,
  DEFAULT_TOP_MOUNT,
  TOP_OVERHANG_SIDES,
  CARCASS_BASES,
  DEFAULT_BASE,
  DEFAULT_PLINTH_SETBACK,
  PLINTH_GAP,
} from '../../config/constants.js';
import { thickness } from './geometry-builder.js';
import { msg } from './msg.js';
import { LEG, addLegGeometry, addClipGeometry } from './legs.js';
import { spans } from './split.js';

// Корпус (спільний для корпусних типів): боковини, кришка, дно, цоколь, задня стінка.
// s — поля проєкту: W, H, D, plinth, plinthSetback?, base?, top?, settings?

// Шурупи 3,5 × 16 мм задньої стінки: один на кожні BACK_SCREW_STEP мм периметра 2 × (W + H), вгору до цілого
export const BACK_SCREW_STEP = 130;

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const BACK_INSET = 2; // відступ задньої стінки від верху й боків корпусу (у специфікації W - 4); знизу — врівень із дном

// Виступи кришки: невідомі / від'ємні / нечислові значення → 0
function overhangOf(top, mount) {
  const src = mount === 'over' && top.overhang && typeof top.overhang === 'object' ? top.overhang : {};
  return Object.fromEntries(
    TOP_OVERHANG_SIDES.map(k => {
      const v = Number(src[k]);
      return [k, Number.isFinite(v) && v > 0 ? v : 0];
    }),
  );
}

// Кришка та її стик з боковинами.
// mount: between — боковини на всю висоту, кришка між ними; over — кришка на всю ширину, боковини під нею.
// double — кришка з двох плит: товщина topT = 2 × T, у специфікації topQ = 2, у 3D — одна плита товщиною topT.
// overhang (лише over) — виступи кришки за корпус: кришка (topW × topD) зсувається на topX / topZ
// (z = 0 — задня площина корпусу). Виступ ззаду → задня стінка закінчується під кришкою (backH).
// base (CARCASS_BASES) плит корпусу не змінює: на ніжках вони ті самі, додається лише фурнітура.
// lift — на скільки боковини й цокольна планка підняті над підлогою (ніжки в торці боковин): вони коротші
// на lift і починаються з floorY = lift; решта плит — від підлоги, як і без нього (габарит H — з ніжками).
// plinthH — висота цокольної планки: на PLINTH_GAP менша за основу, зазор — знизу, під планкою.
// plinthQ — кількість цокольних планок: без задньої стінки (settings.back) цоколь видно й ззаду, тож є друга
// планка за тими самими правилами, втоплена від заднього краю на стільки ж, що передня — від переднього.
// bottomRecess — на скільки дно відступає від переднього краю боковин (фасади всередині корпусу).
// bottomY — низ дна: на висоті основи, але не нижче низу боковин (без цоколя дно врівень із ними).
// seam — площина стику двох корпусів (core/common/split.js), її задає тип після розрахунку секцій: по ній
// діляться кришка, дно, цоколь і задня стінка.
export function carcass(s, lift = 0, bottomRecess = 0) {
  const top = s.top && typeof s.top === 'object' ? s.top : {};
  const mount = TOP_MOUNTS.includes(top.mount) ? top.mount : DEFAULT_TOP_MOUNT;
  const double = top.double === true;
  const topT = double ? 2 * T : T;
  const overhang = overhangOf(top, mount);
  const base = CARCASS_BASES.includes(s.base) ? s.base : DEFAULT_BASE;
  const plinthH = Math.max(0, s.plinth - lift - PLINTH_GAP);
  const bottomY = Math.max(s.plinth, lift);
  const rear = s.settings?.back?.enabled === false;
  const common = {
    base,
    mount,
    double,
    overhang,
    topT,
    topQ: double ? 2 : 1,
    floorY: lift,
    plinthH,
    plinthQ: plinthH > 0 ? (rear ? 2 : 1) : 0,
    bottomY,
    bottomD: s.D - bottomRecess,
    seam: /** @type {number | undefined} */ (undefined),
  };
  // задня стінка: від низу дна (bottomY) до topY мінус відступ
  const backHTo = topY => topY - BACK_INSET - bottomY;
  if (mount !== 'over')
    return { ...common, sideH: s.H - lift, topW: s.W - 2 * T, topX: T, topD: s.D, topZ: 0, backH: backHTo(s.H) };
  const sideH = s.H - topT - lift;
  return {
    ...common,
    sideH,
    topW: s.W + overhang.left + overhang.right,
    topX: 0 - overhang.left,
    topD: s.D + overhang.back + overhang.front,
    topZ: 0 - overhang.back,
    // при виступі ззаду — лише до верху боковин
    backH: backHTo(overhang.back > 0 ? s.H - topT : s.H),
  };
}

/** @typedef {ReturnType<typeof carcass>} Carcass */

/**
 * Плити корпусу без задньої стінки (її додає addBackPanel — у специфікації вона йде останньою).
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {Carcass} C
 */
export function addCarcassPanels(P, s, C) {
  // кришка над боковинами закриває їхній верх, а сама видима з усіх боків, крім заднього (і стику корпусів)
  const over = C.mount === 'over';
  P.edgedPanel('part.side', C.sideH, s.D, 2, over ? ['a1'] : ['a1', 'b1']);
  const tops = spans(C.topX, C.topX + C.topW, C.seam);
  tops.forEach(([x0, x1], k) => {
    // b2 — лівий торець, b1 — правий
    /** @type {import('./edges.js').EdgeSide[]} */
    const ends = [];
    if (k === 0) ends.push('b2');
    if (k === tops.length - 1) ends.push('b1');
    P.edgedPanel('part.top', x1 - x0, C.topD, C.topQ, over ? ['a1', ...ends] : ['a1']);
  });
  const inner = spans(T, s.W - T, C.seam);
  inner.forEach(([x0, x1]) => P.panel('part.bottom', x1 - x0, C.bottomD, 1));
  if (C.plinthQ) inner.forEach(([x0, x1]) => P.panel('part.plinth', x1 - x0, C.plinthH, C.plinthQ));
}

// z задньої площини цокольної планки (за нею — передні ніжки)
export const plinthZ = s => s.D - T - (s.plinthSetback ?? DEFAULT_PLINTH_SETBACK);

// z передньої площини задньої цокольної планки (перед нею — задні ніжки); планки немає → null
export const rearPlinthFace = (s, C) => (C.plinthQ > 1 ? (s.plinthSetback ?? DEFAULT_PLINTH_SETBACK) + T : null);

/**
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {Carcass} C
 */
export function addBackPanel(P, s, C) {
  spans(0, s.W, C.seam).forEach(([x0, x1]) => P.panel('part.back', C.backH, x1 - x0 - 4, 1, 'hardboard'));
}

// Шурупи задньої стінки: периметр 2 × (W + H) / BACK_SCREW_STEP, вгору до цілого; у двох корпусів — кожен окремо
export const backScrewCount = (s, /** @type {number | null} */ seam = null) =>
  spans(0, s.W, seam).reduce((n, [x0, x1]) => n + Math.ceil((2 * (x1 - x0 + s.H)) / BACK_SCREW_STEP), 0);

/**
 * Задня стінка разом із шурупами кріплення
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {Carcass} C
 */
export function addBackParts(P, s, C) {
  addBackPanel(P, s, C);
  P.item('part.backScrew', msg('itemSize.backScrew'), backScrewCount(s, C.seam));
}

/**
 * Геометрія корпусу разом із задньою стінкою (без неї — налаштування проєкту, core/common/back.js). Кожна плита — окремий бокс, як у специфікації.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {Carcass} C
 */
export function addCarcassGeometry(G, s, C) {
  const { sideH, topW, topX, topD, topZ, topT, topQ, backH, floorY, plinthH, bottomY, bottomD } = C;
  G.panel('part.side', 'wood', 0, floorY, 0, T, sideH, s.D);
  G.outer('left');
  G.panel('part.side', 'wood', s.W - T, floorY, 0, T, sideH, s.D);
  G.outer('right');
  // потовщена кришка — у 3D одна плита товщиною topT (у специфікації topQ плит)
  spans(topX, topX + topW, C.seam).forEach(([x0, x1]) =>
    G.panel('part.top', 'wood', x0, s.H - topT, topZ, x1 - x0, topT, topD, undefined, [], null, topQ),
  );
  const inner = spans(T, s.W - T, C.seam);
  inner.forEach(([x0, x1]) => G.panel('part.bottom', 'wood', x0, bottomY, 0, x1 - x0, T, bottomD));
  const rearFace = rearPlinthFace(s, C);
  const plinths = rearFace === null ? [plinthZ(s)] : [plinthZ(s), rearFace - T];
  if (plinthH > 0)
    plinths.forEach(z =>
      inner.forEach(([x0, x1]) => {
        G.panel('part.plinth', 'wood', x0, bottomY - plinthH, z, x1 - x0, plinthH, T);
        // без регульованих опор планку тримають шканти в боковинах, на ніжках — кліпси (core/common/legs.js)
        if (C.base !== 'legs') G.doweled();
      }),
    );
  const backT = thickness('hardboard');
  spans(0, s.W, C.seam).forEach(([x0, x1]) =>
    G.panel('part.back', 'back', x0 + BACK_INSET, bottomY, -backT, x1 - x0 - 2 * BACK_INSET, backH, backT, 'hardboard'),
  );
}

/**
 * Ніжки під дном корпусу й кліпси до кожної цокольної планки
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {Carcass} C
 * @param {number[]} rows ліві краї ніжок
 */
export function addCarcassLegs(G, s, C, rows) {
  const rearPlinth = rearPlinthFace(s, C);
  const bottom = { x0: T, x1: s.W - T, depth: s.D, rearPlinth, seam: C.seam };
  const legZ = addLegGeometry(G, rows, s.plinth, plinthZ(s), bottom);
  if (!C.plinthQ) return;
  const xs = rows.map(x => x + LEG / 2);
  const y = C.bottomY - C.plinthH / 2;
  addClipGeometry(G, xs, y, plinthZ(s), legZ.front);
  if (rearPlinth !== null) addClipGeometry(G, xs, y, rearPlinth, legZ.rear);
}
