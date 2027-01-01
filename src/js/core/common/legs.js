import { T } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import { HOLE_CLEAR, holesClash, slideClear } from './hole-fit.js';
import { CONFIRMAT_L, CONFIRMAT_DEPTH_RESERVE } from './drawer-holes.js';
import { jointPoints, BOLT_END_D, BOLT_END_DEPTH, CAM_D, CAM_FROM_END, DOWEL_D, DOWEL_END_DEPTH } from './joints.js';

// Регульовані ніжки (спільні для типів), мм. У плані ніжка LEG × LEG, відступ LEG_INSET від задньої стінки.
export const LEG = 40;
export const LEG_INSET = 40;
export const LEG_MAX_SPAN = 700; // найбільший крок між рядами ніжок (між осями)
// Висота цоколя з регульованими опорами: поза межами UI не дає їх увімкнути; нижче мінімуму в проєкті — попередження
export const LEGS_MIN_H = 90;
export const LEGS_MAX_H = 100;
const FRONT_GAP = 10; // передня ніжка — за цокольною планкою (кріпиться до неї кліпсою)

// Кріплення ніжки: 4 шурупи 3,5 × 16 мм крізь пластину (4 мм) у дно знизу, по кутах, LEG_SCREW_INSET від країв
// пластини. Глухий отвір Ø 2,5 × 12 — як у тримачів штанги (12 = 16 - 4). Розстановка стартова: за паспортом ніжки.
export const LEG_SCREWS = 4;
export const LEG_SCREW_INSET = 6;
export const LEG_HOLE_D = 2.5;
export const LEG_HOLE_DEPTH = 12;

// Крайні ряди ніжок відступають від боковини так, щоб шурупи були далі за все кріплення в торці дна: шканти,
// шток і гніздо мініфікса, конфірмат (core/common/joints.js). Округлено вгору до 10 мм.
const END_REACH = Math.max(
  DOWEL_END_DEPTH,
  BOLT_END_DEPTH,
  CAM_FROM_END + CAM_D / 2,
  CONFIRMAT_L - T + CONFIRMAT_DEPTH_RESERVE,
);
export const LEG_END_INSET = Math.ceil((END_REACH + HOLE_CLEAR + LEG_HOLE_D / 2 - LEG_SCREW_INSET) / 10) * 10;

// Кліпса цоколя (Linken System, універсальна): планка 37,75 × 29,5 мм на задній пласті цоколя, кільце — на ніжці.
// Два отвори планки Ø 4,2 — по горизонталі, 22,75 мм між осями; шурупи 3,5 × 16 мм, отвори в цоколі — як під ніжку.
export const CLIP_W = 37.75;
export const CLIP_SCREWS = 2;
export const CLIP_SCREW_STEP = 22.75;
// Розміри, потрібні лише для моделі (з того самого креслення), мм
const CLIP_H = 29.5;
const CLIP_BASE_T = 5; // товщина планки
const CLIP_DEPTH = 11.3; // планка з бортиками
const CLIP_LIP_H = 3.75; // (29,5 - 22) / 2
const CLIP_RING_H = 7;
const CLIP_RING_R = 33.25 / 2; // зовнішній радіус кільця
const CLIP_NECK_W = 17.3;

// Відступ крайньої ніжки від боковини в прорізі inner між боковинами; у вузькому — менший, щоб ліва й права не наклалися
export const legInset = inner => Math.max(0, Math.min(LEG_END_INSET, (inner - 2 * LEG) / 2));

/**
 * Ряди ніжок по ширині: обов'язкові ряди (під боковинами, перегородками) + проміжні,
 * щоб крок між сусідніми рядами не перевищував maxSpan. У кожному ряду дві ніжки: спереду й ззаду.
 * @param {number[]} required ліві краї ніжок обов'язкових рядів, за зростанням
 * @returns {number[]} ліві краї ніжок усіх рядів
 */
export function legRows(required, maxSpan = LEG_MAX_SPAN) {
  return required.flatMap((x, k) => {
    if (k === required.length - 1) return [x];
    const span = required[k + 1] - x;
    const n = Math.max(1, Math.ceil(span / maxSpan));
    return Array.from({ length: n }, (_, j) => x + (span * j) / n);
  });
}

/**
 * Задні краї (z) задньої й передньої ніжки — однакові для всіх рядів. Отвори шурупів не мають зачепити кріплення дна
 * до боковин (отвори в торцях дна й гнізда ексцентриків, core/common/joints.js): тоді ніжка зсувається за загальним
 * правилом core/common/hole-fit.js — передня лише від цоколя.
 * @param {number} depth глибина дна, мм
 * @param {number} plinthZ задня площина цокольної планки
 * @param {number} fromEnd відстань від торця дна до найближчого краю пластини ніжки
 * @param {number | null} [rearPlinth] передня площина задньої цокольної планки: задня ніжка — перед нею, як передня
 * за передньою, і зсувається лише від неї
 * @returns {{ rear: number, front: number }}
 */
export function legDepths(depth, plinthZ, fromEnd, rearPlinth = null) {
  const half = LEG / 2;
  const near = fromEnd + LEG_SCREW_INSET; // найближчий до торця шуруп
  const reach = (len, d) => (near < len || holesClash(near - len, 0, LEG_HOLE_D) ? d : 0);
  // діаметри отворів, які дістають до шурупів: шканти — в торці, мініфікси — шток у торці й гніздо в пласті
  const dowel = reach(DOWEL_END_DEPTH, DOWEL_D);
  const bolt = reach(CAM_FROM_END + CAM_D / 2, Math.max(CAM_D, BOLT_END_D));
  const joints = jointPoints(depth, false).flatMap(({ u, kind }) => {
    const d = kind === 'dowel' ? dowel : bolt;
    return d ? [{ u, d }] : [];
  });
  const s = half - LEG_SCREW_INSET;
  const free = q => [q - s, q + s].every(z => !joints.some(j => holesClash(Math.abs(j.u - z), j.d, LEG_HOLE_D)));
  const frontAt = plinthZ - FRONT_GAP - half;
  const at = (z, lo, hi) => slideClear(z, { lo, hi, gap: 0, placed: [], free }) - half;
  const rearAt = rearPlinth === null ? LEG_INSET + half : rearPlinth + FRONT_GAP + half;
  const rearLo = rearPlinth === null ? half : rearAt;
  return { rear: at(rearAt, rearLo, depth - half), front: at(frontAt, half, frontAt) };
}

/**
 * Ніжки, кліпси цоколя й шурупи до них у специфікацію
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {number} h висота ніжки, мм
 * @param {number} legs кількість ніжок
 * @param {number} clips кліпси: по одній на передню ніжку, перед якою є цокольна планка
 */
export function addLegParts(P, h, legs, clips) {
  P.item('part.leg', msg('itemSize.leg', { h: round(h) }), legs);
  P.item('part.legScrew', msg('itemSize.legScrew'), legs * LEG_SCREWS);
  P.item('part.plinthClip', msg('itemSize.plinthClip'), clips);
  P.item('part.clipScrew', msg('itemSize.clipScrew'), clips * CLIP_SCREWS);
}

/**
 * Кліпси цоколя в модель: планка на пласті цоколя, повернутій до ніжки, (з бортиками зверху й знизу), кільце на передній ніжці
 * й перемичка між ними; у цоколі — отвори під шурупи планки. Усе посередині висоти цоколя.
 * @param {{ bore: (b: import('../types.js').GeometryBore) => void, hardware: Function, rod: Function }} G
 * @param {number[]} xs осі кліпс (ніжок)
 * @param {number} y середина висоти цокольної планки
 * @param {number} plinthZ пласть цоколя з боку ніжки
 * @param {number} legZ вісь ніжки
 */
export function addClipGeometry(G, xs, y, plinthZ, legZ) {
  // k — напрям від цоколя до ніжки вздовж z
  const k = legZ < plinthZ ? -1 : 1;
  const box = (x, cy, from, w, h, d) =>
    G.hardware('part.plinthClip', 'handle', x - w / 2, cy - h / 2, k < 0 ? from - d : from, w, h, d);
  xs.forEach(x => {
    box(x, y, plinthZ, CLIP_W, CLIP_H, CLIP_BASE_T);
    const lip = (CLIP_H - CLIP_LIP_H) / 2;
    [-lip, lip].forEach(dy => box(x, y + dy, plinthZ, CLIP_W, CLIP_LIP_H, CLIP_DEPTH));
    box(x, y, plinthZ + k * CLIP_BASE_T, CLIP_NECK_W, CLIP_RING_H, Math.abs(plinthZ - legZ) - CLIP_BASE_T);
    G.rod('part.plinthClip', 'handle', x, y - CLIP_RING_H / 2, legZ, CLIP_RING_H, CLIP_RING_R, 'y');
    [-1, 1].forEach(side =>
      G.bore({
        x: x + (side * CLIP_SCREW_STEP) / 2,
        y,
        z: plinthZ,
        axis: 'z',
        dir: k < 0 ? 1 : -1,
        d: LEG_HOLE_D,
        depth: LEG_HOLE_DEPTH,
        use: 'plinthClip',
      }),
    );
  });
}

// Кількість ніжок у специфікації: по дві в ряду
export const legCount = rows => 2 * rows.length;

/**
 * Попередження, коли цоколь втоплений так глибоко, що передні ніжки заходять на задні
 * @param {number} plinthZ задня площина цокольної планки
 * @param {number | null} [rearPlinth] передня площина задньої планки
 */
export const legsDepthWarning = (plinthZ, rearPlinth = null) => {
  const rearEnd = (rearPlinth === null ? LEG_INSET : rearPlinth + FRONT_GAP) + LEG;
  return plinthZ - FRONT_GAP - LEG < rearEnd ? msg('check.plinthDeep') : null;
};

// Попередження про занизькі ніжки (h > 0 — ніжки є)
export const legsLowWarning = h =>
  h > 0 && h < LEGS_MIN_H ? msg('check.legsLow', { h: round(h), min: LEGS_MIN_H }) : null;

// Вигляд ніжки (лише модель), мм: монтажна пластина під дном, корпус (ширший угорі), регулювальний гвинт, п'ята
const PLATE_H = 4;
const FOOT_H = 12;
const FOOT_R = 17;
const BODY_TOP_R = 16;
const BODY_R = 12;
const STEM_R = 5;
const BODY_SHARE = 0.6; // частка корпусу у висоті між пластиною й п'ятою; решта — гвинт
const BODY_TOP_SHARE = 0.3; // частка ширшої верхньої частини корпусу

/**
 * Одна ніжка в геометрію: пластина — бокс у плані LEG × LEG (x, z — його кут), решта — вертикальні циліндри по осі.
 * Низькі ніжки стискаються пропорційно. Над пластиною — отвори під шурупи в дні.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {number} h висота ніжки, мм
 */
export function addLeg(G, x, z, h) {
  const plate = Math.min(PLATE_H, h * 0.1);
  const foot = Math.min(FOOT_H, h * 0.15);
  const rest = h - plate - foot;
  const body = rest * BODY_SHARE;
  const bodyTop = body * BODY_TOP_SHARE;
  const stem = rest - body;
  const [cx, cz] = [x + LEG / 2, z + LEG / 2];
  G.hardware('part.leg', 'handle', x, h - plate, z, LEG, plate, LEG);
  G.rod('part.leg', 'handle', cx, h - plate - bodyTop, cz, bodyTop, BODY_TOP_R, 'y');
  G.rod('part.leg', 'handle', cx, foot + stem, cz, body - bodyTop, BODY_R, 'y');
  G.rod('part.leg', 'rod', cx, foot, cz, stem, STEM_R, 'y');
  G.rod('part.leg', 'handle', cx, 0, cz, foot, FOOT_R, 'y');
  const s = LEG / 2 - LEG_SCREW_INSET;
  [-s, s].forEach(dx =>
    [-s, s].forEach(dz =>
      G.bore({ x: cx + dx, y: h, z: cz + dz, axis: 'y', dir: 1, d: LEG_HOLE_D, depth: LEG_HOLE_DEPTH, use: 'leg' }),
    ),
  );
}

/**
 * Ніжки в геометрію: у кожному ряду задня й передня (за цокольною планкою, що стоїть на plinthZ);
 * bottom — дно, до якого вони кріпляться: від x0 до x1, глибина depth; seam — площина стику поділеного дна
 * (core/common/split.js).
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {number[]} rows ліві краї ніжок
 * @param {number} h
 * @param {number} plinthZ
 * @param {{ x0: number, x1: number, depth: number, rearPlinth?: number | null, seam?: number | null }} bottom
 * @returns {{ rear: number, front: number }} осі задніх і передніх ніжок (z)
 */
export function addLegGeometry(G, rows, h, plinthZ, { x0, x1, depth, rearPlinth = null, seam = null }) {
  // біля стику стоять стикові боковини: їхні отвори в дні ніжки оминають так само, як кріплення в торці
  const fromSeam = x => (seam === null ? Infinity : Math.max(x - seam, seam - x - LEG));
  const fromEnd = Math.min(...rows.flatMap(x => [x - x0, x1 - x - LEG, fromSeam(x)]));
  const { rear, front } = legDepths(depth, plinthZ, fromEnd, rearPlinth);
  rows.forEach(x => [rear, front].forEach(z => addLeg(G, x, z, h)));
  return { rear: rear + LEG / 2, front: front + LEG / 2 };
}
