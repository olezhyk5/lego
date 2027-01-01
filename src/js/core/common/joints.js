import { DEFAULT_MATERIAL } from '../../config/materials.js';
import { worldAxis } from './panel-frames.js';
import { HOLE_CLEAR, holesClash, slideClear } from './hole-fit.js';
import { CONFIRMAT_L, CONFIRMAT_BODY_D, CONFIRMAT_THREAD_D, CONFIRMAT_DEPTH_RESERVE } from './drawer-holes.js';

// З'єднання корпусу й полиць на мініфікс (ексцентрикова стяжка) + меблевий шкант, спільне для всіх типів.
// З'єднання шукаємо в геометрії: торець плити J (полиця, дно, кришка…) впирається в пласть плити B (боковина,
// перегородка…). У J — ексцентрик у пласті й отвори в торці під шток і шканти, у B — отвори в пласті під
// різьбу штока й шканти. Система координат отворів — Hole у core/types.js. Значення — від технолога (грудень 2026).
// Невидима зовнішня боковина (settings.sides, бокс з outer у геометрії): замість мініфікса — конфірмат 6,3 × 50
// через боковину (головка зовні): у пласті B — наскрізний Ø 7, у торці J — Ø 4,5 під різьбу; шканти ті самі.
// Так само — боковина, впритул до якої стоїть боковина сусіднього корпусу (стик поділеного виробу, модулі кухні):
// її зовнішню пласть не видно за будь-яких налаштувань.

// Плити з GeometryBox.doweled (цокольна планка без регульованих опор) — лише на 2 шканти з кожного боку,
// а в невидиму боковину — замість них на 2 конфірмати.

// Деталі, які з'єднуються мініфіксами (царги, плити за шухлядами — поки ні: див. TODO.md)
export const JOINT_KEYS = [
  'part.side',
  'part.top',
  'part.bottom',
  'part.divider',
  'part.joinSide',
  'part.drawerSpacer',
  'part.topZoneShelf',
  'part.zoneShelf',
  'part.shelf',
];

// Ексцентрик: свердло Форстнера Ø 15 у пласть J, 34 мм від торця (під шток 34 мм), глибина 14
export const CAM_D = 15;
export const CAM_DEPTH = 14;
export const CAM_FROM_END = 34;
// Вхід штока в торець J: Ø 8 по осі товщини, глибина 34 (до центру гнізда ексцентрика)
export const BOLT_END_D = 8;
export const BOLT_END_DEPTH = 34;
// Шток-єврогвинт у пласті B: Ø 5, глибина 12, по осі товщини J
export const BOLT_FACE_D = 5;
export const BOLT_FACE_DEPTH = 12;
// Шкант 8 × 30: у торці J — Ø 8 × 21 (20–22), у пласті B — Ø 8 × 12 (11–12)
export const DOWEL_D = 8;
export const DOWEL_END_DEPTH = 21;
export const DOWEL_FACE_DEPTH = 12;

// Розстановка вздовж з'єднання: мініфікси EDGE від країв, шканти — STEP углиб від мініфіксів.
// Якщо стики є на обох пластях B (полиці ліворуч і праворуч від перегородки), то стики на її більшій пласті
// зсунуті на SHIFT, щоб отвори з двох боків плити не стояли один навпроти одного (сума глибин більша за товщину).
// Якщо отвір усе одно перетинається з іншим отвором плити B (стики з двох боків не збігаються, гніздо ексцентрика,
// коли перегородка сама кріпиться до кришки чи дна), його зсуває загальне правило core/common/hole-fit.js.
const EDGE = 50;
const MIN_EDGE = 20;
const STEP = 32;
const SHIFT = 16;
// Довгий ряд (2 мініфікси + 2 шканти) потребує 2 × відступ + 160 мм; коротший — 1 мініфікс + 2 шканти;
// з'єднання коротші за MIN_JOINT не кріпимо
const LONG_SPAN = 160;
const MIN_JOINT = 120;
const EPS = 0.5;
// Шканти без мініфікса (doweled): по одному на чверті довжини, але не далі EDGE від країв; коротше — не кріпимо
const MIN_DOWELED = 40;

// Отвір під різьбу конфірмата в торці J: довжина конфірмата за боковиною + запас (50 - 18 + 3)
const confirmatEndDepth = bT => CONFIRMAT_L - bT + CONFIRMAT_DEPTH_RESERVE;

/** @typedef {import('../types.js').Hole} Hole */
/** @typedef {import('./panel-frames.js').PanelFrame} PanelFrame */
/** @typedef {{ u: number, kind: 'minifix' | 'dowel' }} JointPoint */

const r1 = v => Math.round(v * 10) / 10;

/**
 * Точки кріплення вздовж з'єднання довжиною len (від його початку); shifted — друга пласть B.
 * @param {number} len
 * @param {boolean} shifted
 * @returns {JointPoint[]}
 */
export function jointPoints(len, shifted) {
  if (len < MIN_JOINT) return [];
  const s = shifted ? SHIFT : 0;
  const m = u => ({ u, kind: /** @type {const} */ ('minifix') });
  const d = u => ({ u, kind: /** @type {const} */ ('dowel') });
  if (len < 2 * MIN_EDGE + LONG_SPAN) return [d(len / 2 - STEP + s), m(len / 2 + s), d(len / 2 + STEP + s)];
  const e = Math.min(EDGE, (len - LONG_SPAN) / 2);
  return [m(e + s), d(e + STEP + s), d(len - e - STEP - s), m(len - e - s)];
}

/**
 * Два шканти вздовж стику без мініфікса довжиною len (цокольна планка)
 * @param {number} len
 * @returns {JointPoint[]}
 */
export function dowelPoints(len) {
  if (len < MIN_DOWELED) return [];
  const e = Math.min(EDGE, len / 4);
  return [e, len - e].map(u => ({ u, kind: /** @type {const} */ ('dowel') }));
}

const lo = (b, k) => [b.x, b.y, b.z][k];
const hi = (b, k) => [b.x + b.w, b.y + b.h, b.z + b.d][k];
const thickAxis = b => {
  const s = [b.w, b.h, b.d];
  return s.indexOf(Math.min(...s));
};
const near = (a, b) => Math.abs(a - b) < EPS;

/**
 * Стик: торець J (на осі n, з боку endMax) лежить на пласті B. tJ — вісь товщини J, u — вісь уздовж з'єднання
 * (від u0 на довжину len).
 * @typedef {{ J: PanelFrame, B: PanelFrame, n: number, tJ: number, u: number, plane: number, endMax: boolean,
 *   u0: number, len: number }} Joint
 */

const SIDE_KEYS = ['part.side', 'part.joinSide'];

// Чи закрита протилежна від стику пласть боковини B іншою боковиною — на всій довжині стику
function isCovered(frames, { B, n, tJ, u, endMax, u0, len }, v) {
  if (!SIDE_KEYS.includes(B.box.key)) return false;
  const face = endMax ? hi(B.box, n) : lo(B.box, n);
  return frames.some(
    ({ box }) =>
      box !== B.box &&
      SIDE_KEYS.includes(box.key) &&
      thickAxis(box) === n &&
      near(endMax ? lo(box, n) : hi(box, n), face) &&
      lo(box, u) <= u0 + EPS &&
      hi(box, u) >= u0 + len - EPS &&
      lo(box, tJ) <= v &&
      hi(box, tJ) >= v,
  );
}

/**
 * Усі стики між плитами ДСП з JOINT_KEYS (без рухомих).
 * @param {PanelFrame[]} frames
 * @returns {Joint[]}
 */
export function findJoints(frames) {
  const solid = frames.filter(f => f.box.mat === DEFAULT_MATERIAL && f.box.move === undefined);
  const cands = solid.filter(f => JOINT_KEYS.includes(f.box.key));
  /** @type {Joint[]} */
  const out = [];
  // плити на шкантах лише впираються торцями: пластю для інших стиків не служать
  [...cands, ...solid.filter(f => f.box.doweled)].forEach(J => {
    const tJ = thickAxis(J.box);
    cands.forEach(B => {
      const n = thickAxis(B.box);
      if (B === J || n === tJ) return;
      // планка на шкантах кріпиться лише в боковини: дно над нею — без кріплення
      if (J.box.doweled && B.box.key !== 'part.side') return;
      const u = 3 - n - tJ;
      // J уздовж товщини — у межах B
      if (lo(J.box, tJ) < lo(B.box, tJ) - EPS || hi(J.box, tJ) > hi(B.box, tJ) + EPS) return;
      const u0 = Math.max(lo(J.box, u), lo(B.box, u));
      const len = Math.min(hi(J.box, u), hi(B.box, u)) - u0;
      if (len < (J.box.doweled ? MIN_DOWELED : MIN_JOINT)) return;
      // торець J на меншому кінці осі n упирається в пласть B на її більшому кінці, і навпаки
      [false, true].forEach(endMax => {
        const plane = endMax ? hi(J.box, n) : lo(J.box, n);
        if (near(plane, endMax ? lo(B.box, n) : hi(B.box, n))) out.push({ J, B, n, tJ, u, plane, endMax, u0, len });
      });
    });
  });
  return out;
}

// Вісь стіни плити, що відповідає осі моделі k, і знак напрямку
function wallAxis(f, k) {
  // поворот лише переставляє осі, тож відповідна вісь стіни є завжди
  const i = /** @type {number} */ ([0, 1, 2].find(a => worldAxis(f.turn, a).k === k));
  return { i, sign: worldAxis(f.turn, i).sign };
}

// Сторона плити (Hole.side) на кінці осі моделі k: atMax — на більшому кінці
export function sideAt(f, k, atMax) {
  const { i, sign } = wallAxis(f, k);
  const larger = sign > 0 === atMax;
  const names = i === f.aAxis ? ['b2', 'b1'] : i === f.bAxis ? ['a2', 'a1'] : ['f2', 'f1'];
  return /** @type {import('../types.js').HoleSide} */ (names[larger ? 1 : 0]);
}

/**
 * Отвір у системі плити (Hole) з точки моделі p = [x, y, z]
 * @param {PanelFrame} f
 * @param {import('../types.js').HoleSide} side
 * @param {number[]} p
 * @param {import('../types.js').HoleUse} [use]
 * @returns {Hole}
 */
export function holeAt(f, side, p, d, depth, use) {
  const local = [0, 1, 2].map(i => {
    const { k, sign } = worldAxis(f.turn, i);
    const start = lo(f.box, k);
    return sign > 0 ? p[k] - start : start + f.local[i] - p[k];
  });
  const face = side === 'f1' || side === 'f2';
  return {
    side,
    x: r1(local[f.aAxis]),
    y: r1(local[f.bAxis]),
    ...(face ? {} : { z: r1(local[f.tAxis]) }),
    d,
    depth,
    ...(use ? { use } : {}),
  };
}

/**
 * Отвори всіх стиків у системі боксів (для склеєних плит — усього боксу) і кількість фурнітури.
 * @param {PanelFrame[]} frames
 * @param {Map<PanelFrame, { p: number[], d: number }[]>} [taken] уже наявні отвори в пластях (точка моделі, діаметр),
 *   які стики оминають (core/common/face-bores.js)
 * @param {('left' | 'right')[]} [hidden] невидимі зовнішні боковини (GeometryBox.outer): стики до них — на конфірматах
 * @param {Map<PanelFrame, { p: number[], d: number, depth: number, axis: number, dir: number }[]>} [ends] отвори в
 *   торцях плит (муфти ніжок боковин), які оминають шканти без мініфікса
 * @returns {{ holes: Map<PanelFrame, Hole[]>, minifix: number, dowels: number, confirmats: number }}
 */
export function jointHoles(frames, taken = new Map(), hidden = [], ends = new Map()) {
  /** @type {Map<PanelFrame, Hole[]>} */
  const holes = new Map();
  const add = (f, h) => holes.set(f, [...(holes.get(f) ?? []), h]);
  let minifix = 0,
    dowels = 0,
    confirmats = 0;
  const joints = findJoints(frames);
  // плити B зі стиками на обох пластях (перегородка): стики на пласті f1 зсуваються
  const faces = new Map();
  joints.forEach(({ B, endMax }) => faces.set(B, (faces.get(B) ?? 0) | (endMax ? 1 : 2)));
  const shiftedOf = j => !j.endMax && faces.get(j.B) === 3;
  // уже поставлені отвори в пластях плит (точка моделі, діаметр): отвори пласті B оминають їх з обох боків
  /** @type {Map<PanelFrame, { p: number[], d: number }[]>} */
  const onFaces = new Map(taken);
  const mark = (f, p, d) => onFaces.set(f, [...(onFaces.get(f) ?? []), { p: [...p], d }]);
  // порядок: стики плит, що самі є B (гнізда ексцентриків у їхніх пластях), далі незсунуті, далі зсунуті
  const isB = new Set(joints.map(j => j.B));
  const rank = j => (isB.has(j.J) ? 0 : shiftedOf(j) ? 2 : 1);
  [0, 1, 2]
    .flatMap(r => joints.filter(j => rank(j) === r))
    .forEach(joint => {
      const { J, B, n, tJ, u, plane, endMax, u0, len } = joint;
      // ексцентрик — з боку J, зверненого до середини B (дно — зверху, кришка й полиці у верхній половині — знизу)
      const camMax = (lo(B.box, tJ) + hi(B.box, tJ)) / 2 > (lo(J.box, tJ) + hi(J.box, tJ)) / 2;
      const plate = (hi(J.box, tJ) - lo(J.box, tJ)) / (J.box.stack ?? 1);
      // вісь кріплення — посередині плити J (у склеєної — тієї, де ексцентрик)
      const v = camMax ? hi(J.box, tJ) - plate / 2 : lo(J.box, tJ) + plate / 2;
      const camSide = sideAt(J, tJ, camMax);
      const endSide = sideAt(J, n, endMax);
      const faceSide = sideAt(B, n, !endMax);
      // невидима боковина (зовнішня за налаштуванням або закрита сусідньою): конфірмат свердлять з її
      // зовнішньої пласті наскрізь
      const outer = B.box.outer;
      const confirmat = (outer !== undefined && hidden.includes(outer)) || isCovered(frames, joint, v);
      const bT = hi(B.box, n) - lo(B.box, n);
      const others = onFaces.get(B) ?? [];
      /** @type {number[]} */
      const placed = [];
      const doweled = J.box.doweled === true;
      // отвір у торці B вздовж осі стику (муфта ніжки знизу боковини) проходить під шкантом
      const boreEnd = doweled ? (ends.get(B) ?? []).filter(h => h.axis === u) : [];
      const hitsEnd = (q, d) =>
        boreEnd.some(h => {
          // відстань від кола шканта за дно отвору: дно плоске, тож досить перемички HOLE_CLEAR
          const past = (u0 + q - h.p[u]) * h.dir - h.depth - d / 2;
          return past < HOLE_CLEAR && holesClash(Math.abs(h.p[tJ] - v), h.d, d);
        });
      // цоколь у невидиму боковину — конфірмати на місцях шкантів (далі йдуть тією ж гілкою, що й замість мініфікса)
      const dowelled = () =>
        dowelPoints(len).map(pt => (confirmat ? { ...pt, kind: /** @type {const} */ ('minifix') } : pt));
      const points = doweled ? dowelled() : jointPoints(len, shiftedOf(joint));
      // край ряду: шканти цоколя стоять на чверті довжини, це може бути ближче за MIN_EDGE
      const edge = Math.min(MIN_EDGE, ...points.map(pt => pt.u));
      points.forEach(({ u: at, kind }) => {
        const p = [0, 0, 0];
        p[tJ] = v;
        p[n] = plane;
        const d = kind === 'dowel' ? DOWEL_D : confirmat ? CONFIRMAT_BODY_D : BOLT_FACE_D;
        // гніздо ексцентрика в пласті J теж не має налягати на її отвори під фурнітуру (напрямні шухляд)
        const camN = plane + (endMax ? -CAM_FROM_END : CAM_FROM_END);
        const own = kind === 'minifix' && !confirmat ? (onFaces.get(J) ?? []) : [];
        const free = q =>
          !hitsEnd(q, d) &&
          !others.some(h => holesClash(Math.hypot(h.p[u] - u0 - q, h.p[tJ] - v), h.d, d)) &&
          !own.some(h => holesClash(Math.hypot(h.p[u] - u0 - q, h.p[n] - camN), h.d, CAM_D));
        p[u] = u0 + slideClear(at, { lo: edge, hi: len - edge, gap: STEP / 2, placed, free });
        mark(B, p, d);
        placed.push(p[u] - u0);
        if (kind === 'minifix' && confirmat) {
          confirmats++;
          add(J, holeAt(J, endSide, p, CONFIRMAT_THREAD_D, confirmatEndDepth(bT), 'confirmatThread'));
          add(B, holeAt(B, sideAt(B, n, endMax), p, CONFIRMAT_BODY_D, bT, 'confirmat'));
        } else if (kind === 'minifix') {
          minifix++;
          add(J, holeAt(J, endSide, p, BOLT_END_D, BOLT_END_DEPTH, 'bolt'));
          const cam = [...p];
          cam[n] = plane + (endMax ? -CAM_FROM_END : CAM_FROM_END);
          cam[tJ] = camMax ? hi(J.box, tJ) : lo(J.box, tJ);
          add(J, holeAt(J, camSide, cam, CAM_D, CAM_DEPTH, 'cam'));
          mark(J, cam, CAM_D);
          add(B, holeAt(B, faceSide, p, BOLT_FACE_D, BOLT_FACE_DEPTH, 'boltScrew'));
        } else {
          dowels++;
          add(J, holeAt(J, endSide, p, DOWEL_D, DOWEL_END_DEPTH, 'dowel'));
          add(B, holeAt(B, faceSide, p, DOWEL_D, DOWEL_FACE_DEPTH, 'dowel'));
        }
      });
    });
  return { holes, minifix, dowels, confirmats };
}

/**
 * Отвори боксу по плитах специфікації: у склеєного (stack) — окремо для кожної плити від пласті f2
 * (торцеві — за z, пласть f2 — нижня плита, f1 — верхня), z — від пласті f2 своєї плити.
 * @param {PanelFrame} f
 * @param {Hole[]} holes
 * @returns {Hole[][]}
 */
export function holesByPlate(f, holes) {
  const n = f.box.stack ?? 1;
  if (n === 1) return [holes];
  const t = f.local[f.tAxis] / n;
  /** @type {Hole[][]} */
  const plates = Array.from({ length: n }, () => []);
  holes.forEach(h => {
    if (h.side === 'f2') plates[0].push(h);
    else if (h.side === 'f1') plates[n - 1].push(h);
    else {
      const k = Math.min(n - 1, Math.floor((h.z ?? 0) / t));
      plates[k].push({ ...h, z: r1((h.z ?? 0) - k * t) });
    }
  });
  return plates;
}
