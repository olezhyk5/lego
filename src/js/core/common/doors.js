import { T, GAP } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import { GRIP_GAP } from './drawer-handles.js';
import { frontBounds, covered, OVERLAY_REVEAL } from './overlay-fronts.js';
export { OVERLAY_REVEAL };
import { addHandleParts, addHandleBores, HANDLE_LEN } from './opening.js';

// Розпашні двері секцій (core/common/sections.js) і накладні фасади шухляд. Двері або на весь
// виріб (doors: 'hinged' — двері кожної секції стоять над і під її рядами шухляд, фасади шухляд накладні), або на
// окремі зони (поле зони door; фасади шухляд накладні лише в зонах з overlay: true, краї тих і тих —
// core/common/overlay-fronts.js). Сусідні фасади ділять перегородку чи полицю навпіл, між ними — GAP.
//
// Петлі — Blum CLIP top BLUMOTION 110° (71B3550 / 71B3650 / 71B3750) на хрестоподібній планці 0 мм (175H7100).
// Чашка й шурупи чашки та відстань TB — за технічним листом Blum TD-032. Розміри планки (37 мм від переднього краю,
// 32 мм між шурупами) і пілотні отвори — стартові, не з паспорта (TODO.md).

export const DOOR_MAX_W = 600; // двері ширші — незручні: ставимо двоє, мм
export const DOOR_MAX_H = 2400; // вищі двері з ДСП веде, мм (погодити з технологом)
export const DOOR_MIN_H = 200; // у нижчі не стануть дві петлі, мм (погодити з технологом)
// Межі вибору кількості дверей (поле doorCount): поза ними ставимо інакшу кількість, мм (погодити з технологом)
export const SINGLE_DOOR_MAX_W = 900; // ширших одних дверей не робимо
export const DOOR_LEAF_MIN_W = 250; // вужчих дверей із пари не робимо

// Скільки дверей на прорізі (поле doorCount секції чи верхньої зони); немає поля → за шириною (DOOR_MAX_W)
export const DOOR_COUNTS = [1, 2];

// Тип розпашних дверей: чи видно боковини й кришку (поле проєкту hingedStyle); немає поля → DEFAULT_HINGED_STYLE
export const HINGED_STYLES = ['visible', 'hidden'];
export const DEFAULT_HINGED_STYLE = 'hidden';

// Наповнення за розпашними дверима відступає на товщину фасаду і зазор за ним, мм
export const HINGED_RECESS = T + GAP;

// Значення поля зони door: власні двері / одні двері разом із зоною вище
export const ZONE_DOORS = ['own', 'up'];

// Сторона петель одинарних дверей (поле hinge секції, верхньої зони чи модуля кухні); немає поля → за розміщенням
export const HINGE_SIDES = ['left', 'right'];

/**
 * Чи є в проєкті двері й які: 'all' — на весь виріб, 'zones' — на окремі зони, null — без розпашних.
 * @param {any} s проєкт
 * @returns {'all' | 'zones' | null}
 */
export function doorMode(s) {
  if (s.doors === 'hinged') return 'all';
  if (s.doors === 'sliding') return null;
  const zoned = s.sections.some(c => c.zones.some(covered));
  return zoned || s.topZone?.door ? 'zones' : null;
}

// Зони кожних дверей секції [перша, остання]; 'up' без дверей у зоні вище — власні двері
function doorGroups(zones) {
  const groups = [];
  zones.forEach((z, j) => {
    if (!z.door || (z.type === 'drawers' && z.overlay)) return;
    const prev = groups.at(-1);
    if (z.door === 'up' && prev?.[1] === j - 1) prev[1] = j;
    else groups.push([j, j]);
  });
  return groups;
}

// Петель на двері за висотою, мм (пороги погодити з технологом)
export const hingesFor = h => (h <= 1000 ? 2 : h <= 1600 ? 3 : h <= 2200 ? 4 : 5);

// Спосіб встановлення петлі: двері поверх боковини, ділять перегородку із сусідніми, всередині боковин.
// Значення — ключ розміру фурнітури part.hinge у словнику (itemSize.*)
const HINGE_SIZES = { overlay: 'itemSize.hingeOverlay', half: 'itemSize.hingeHalf', inset: 'itemSize.hingeInset' };
// push-to-open: петлі без пружини (двері відштовхує штовхач)
const PUSH_HINGE_SIZES = {
  overlay: 'itemSize.hingeOverlayPush',
  half: 'itemSize.hingeHalfPush',
  inset: 'itemSize.hingeInsetPush',
};

// Відстань від краю дверей до чашки (TB) за способом встановлення, мм
// накладна: за TB = 5 планка 0 мм дає накладання 16 (18 - OVERLAY_REVEAL)
const BORE_DISTANCE = { overlay: 5, half: 6, inset: 4 };
const CUP = { d: 35, depth: 13 };
const CUP_SCREWS = { step: 45, offset: 9.5 }; // крок по висоті й зсув від центра чашки вглиб дверей
const PILOT = { d: 2.5, depth: 12 };
const PLATE_FROM_FRONT = 37;
const PLATE_STEP = 32;
// вкладні двері: планка глибше ще на товщину дверей і 1,5 мм
const INSET_PLATE_BACK = T + 1.5;
export const HINGE_SCREWS = 4; // 2 у чашку й 2 у планку

// Розміри петлі, потрібні лише для моделі, мм: фланець чашки (радіус і товщина), планка, плече й ланка на дверях
const HINGE_MODEL = {
  flange: 20,
  t: 2,
  plate: { w: 6, h: 44, d: 24 },
  arm: { w: 8, h: 14 },
  link: { w: 14, h: 14, d: 10 },
};

const HINGE_FROM_END = 100; // крайні петлі від верху й низу дверей
const HINGE_CLEAR = 40; // від осі петлі до полиці чи осі петлі сусідніх дверей на тій самій перегородці
const HINGE_NUDGE = 8;
const HINGE_MAX_NUDGE = 96;

/**
 * @typedef {{ x: number, y: number, w: number, h: number, side: 'left' | 'right',
 *   mount: keyof typeof HINGE_SIZES, hinges: number[], wall?: { x: number, front: number }, cup?: number, sec?: number }} Door
 * hinges — висоти петель; wall — площина боковини чи перегородки під планки та її передній край (z);
 * cup — відстань від краю дверей до чашки (TB), якщо не типова для способу встановлення; sec — номер секції
 */

// Низ і верх кожної полиці секції, об які вперлася б петля
function shelfSpans(c) {
  return c.zones.flatMap(z => {
    const under = z.shelfBelow ? [[z.bottom - T, z.bottom]] : [];
    if (z.type !== 'shelves') return under;
    const gap = (z.h - z.cnt * T) / (z.cnt + 1);
    return [
      ...under,
      ...Array.from({ length: z.cnt }, (_, k) => z.bottom + gap * (k + 1) + T * k).map(y => [y, y + T]),
    ];
  });
}

/**
 * Висоти петель дверей: крайні — HINGE_FROM_END від кінців, решта рівномірно; петля, що впирається в полицю
 * (spans) чи в петлю з другого боку перегородки (taken), зсувається — спершу до середини дверей.
 * @param {{ y: number, h: number }} door
 * @param {number[][]} spans
 * @param {number[]} taken
 * @returns {{ ys: number[], blocked: boolean }}
 */
export function hingeLevels({ y, h }, spans, taken) {
  const n = hingesFor(h);
  const end = Math.min(HINGE_FROM_END, h / 4);
  const free = q =>
    spans.every(([lo, hi]) => q <= lo - HINGE_CLEAR || q >= hi + HINGE_CLEAR) &&
    taken.every(o => Math.abs(o - q) >= HINGE_CLEAR);
  let blocked = false;
  const ys = Array.from({ length: n }, (_, k) => {
    const at = y + end + ((h - 2 * end) * k) / (n - 1);
    const inward = at < y + h / 2 ? 1 : -1;
    for (let d = 0; d <= HINGE_MAX_NUDGE; d += HINGE_NUDGE) {
      const q = [at + inward * d, at - inward * d].find(v => v >= y + end / 2 && v <= y + h - end / 2 && free(v));
      if (q !== undefined) return q;
    }
    blocked = true;
    return at;
  });
  return { ys, blocked };
}

// Одні або двоє дверей на ширину x0…x1: wanted — вибір користувача. Вибір поза межами не виконується
// (refused — яка межа завадила).
/** @returns {{ count: number, refused?: 'one' | 'two' }} */
function leafCount(width, wanted) {
  const auto = width > DOOR_MAX_W ? 2 : 1;
  if (wanted === 1 && width > SINGLE_DOOR_MAX_W) return { count: 2, refused: 'one' };
  if (wanted === 2 && (width - GAP) / 2 < DOOR_LEAF_MIN_W) return { count: 1, refused: 'two' };
  return { count: wanted ?? auto };
}

// Попередження про вибрану кількість дверей; name — секція чи верхня зона, w — ширина дверей
/**
 * @param {{ refused?: 'one' | 'two' }} fit
 * @param {number | undefined} wanted
 * @param {any} name
 * @param {number} w
 */
function countWarnings(fit, wanted, name, w) {
  const { refused } = fit;
  if (refused === 'one') return [msg('check.singleDoorRefused', { name, max: SINGLE_DOOR_MAX_W })];
  if (refused === 'two') return [msg('check.doubleDoorRefused', { name, min: DOOR_LEAF_MIN_W })];
  return wanted === 1 && w > DOOR_MAX_W ? [msg('check.singleDoorWide', { name, w: round(w) })] : [];
}

// Двері на ширину x0…x1; count — 1 або 2, hinge — сторона петель одних дверей, mount(side) — спосіб їх встановлення
/**
 * @param {number} x0
 * @param {number} x1
 * @param {number} y0
 * @param {number} y1
 * @param {'left' | 'right'} hinge
 * @param {(side: 'left' | 'right') => Door['mount']} mount
 * @param {number} count
 * @returns {Door[]}
 */
function leaves(x0, x1, y0, y1, hinge, mount, count) {
  const two = count === 2;
  const w = two ? (x1 - x0 - GAP) / 2 : x1 - x0;
  /** @type {Door['side'][]} */
  const sides = two ? ['left', 'right'] : [hinge];
  return sides.map((side, k) => ({
    x: x0 + k * (w + GAP),
    y: y0,
    w,
    h: y1 - y0,
    side,
    mount: mount(side),
    hinges: [],
  }));
}

/**
 * Двері секцій і спільної верхньої зони. Фасади накладних зон шухляд (z.fronts, z.front; усіх — за mode 'all',
 * інакше з overlay) замінює на накладні: їхні корпуси шухляд (boxY, boxH) лишаються на місці.
 * @param {any[]} secs секції з layoutSections
 * @param {{ W: number, bottomY: number, topY: number, framed: boolean,
 *   inD: number, sideFront: number, mode: 'all' | 'zones', topZone?: { bottom: number, hingeSide?: string, hasDoors?: boolean, autoSingle?: boolean } | null,
 *   topDoor?: boolean, topHinge?: 'left' | 'right', topCount?: number, seam?: number | null }} o bottomY — низ дна, topY — верх дверей;
 *   framed — двері всередині боковин; inD, sideFront — передні краї перегородок і боковин (z);
 *   mode — doorMode(s), topDoor — двері спільної верхньої зони в режимі 'zones', topHinge — сторона її петель,
 *   topCount — вибрана кількість її дверей; seam — площина стику корпусів (core/common/split.js): двері з обох боків
 *   перекривають кожні свою боковину, верхня зона — двері на кожен корпус.
 *   Секції й topZone з дверима отримують hasDoors і autoSingle (за «Авто» є одинарні двері), з одинарними —
 *   hingeSide, сторону їх петель
 * @param {any[]} warns
 * @returns {Door[]}
 */
export function hingedDoors(secs, o, warns) {
  const { W, bottomY, topY, framed, inD, sideFront, mode, topZone = null, topDoor = false, topHinge, topCount } = o;
  const { seam = null } = o;
  const edge = framed ? T + GAP : OVERLAY_REVEAL; // від зовнішньої площини боковини
  const onSide = framed ? 'inset' : 'overlay';
  const lo = bottomY + OVERLAY_REVEAL;
  // верх дверей секцій: під спільною верхньою зоною — половина її полиці
  const hi = topZone ? topZone.bottom - T / 2 - GAP / 2 : topY;
  const last = secs.length - 1;
  const doors = [];
  /** @type {Map<number, { y: number, side: string }[]>} петлі на перегородках: за номером перегородки */
  const onDivider = new Map();
  // боковина чи перегородка під планки дверей секції i з боку side
  const wallOf = (i, side) => {
    const c = secs[i];
    const outer = side === 'left' ? i === 0 : i === last;
    return { x: side === 'left' ? c.x : c.x + c.w, front: outer ? sideFront : inD };
  };
  const place = (door, i, spans, name) => {
    const k = door.side === 'left' ? i - 1 : i;
    const atSeam = door.side === 'left' ? secs[i].seamLeft : secs[i].seamRight;
    const shared = k >= 0 && k < last && !atSeam;
    const taken = shared ? (onDivider.get(k) ?? []).filter(o => o.side !== door.side).map(o => o.y) : [];
    const { ys, blocked } = hingeLevels(door, spans, taken);
    if (blocked) warns.push(msg('check.hingeBlocked', { name }));
    if (shared) onDivider.set(k, [...(onDivider.get(k) ?? []), ...ys.map(y => ({ y, side: door.side }))]);
    door.hinges = ys;
  };

  const bounds = { W, edge, framed, hi, bottomY, topZone, topDoor };

  secs.forEach((c, i) => {
    const x0 = i === 0 ? edge : c.seamLeft ? c.x - T + OVERLAY_REVEAL : c.x - T / 2 + GAP / 2;
    const x1 = i === last ? W - edge : c.x + c.w + (c.seamRight ? T - OVERLAY_REVEAL : T / 2 - GAP / 2);
    const hinge = c.hinge ?? (i === last && i > 0 ? 'right' : 'left');
    const name = msg('section.name', { n: i + 1 });
    // двері на ширину left…right; shared — боки, де перегородку ділять із сусідніми дверима (петля напівнакладна)
    const add = (top, bottom, { left = x0, right = x1, sharedLeft = true, sharedRight = true } = {}) => {
      if (top - bottom < 1) return;
      const mount = side => {
        if (side === 'left' ? i === 0 : i === last) return onSide;
        if (side === 'left' ? c.seamLeft : c.seamRight) return 'overlay';
        return (side === 'left' ? sharedLeft : sharedRight) ? 'half' : 'overlay';
      };
      const fit = leafCount(right - left, c.doorCount);
      const added = leaves(left, right, bottom, top, hinge, mount, fit.count);
      c.hasDoors = true;
      c.autoSingle ||= right - left <= DOOR_MAX_W;
      warns.push(...countWarnings(fit, c.doorCount, name, added[0].w));
      if (added[0].h < DOOR_MIN_H) warns.push(msg('check.doorLow', { name, h: round(added[0].h) }));
      if (added[0].h > DOOR_MAX_H) warns.push(msg('check.doorTall', { name, h: round(added[0].h) }));
      // вибрані одні широкі двері мають своє попередження
      if (added[0].w > DOOR_MAX_W && !(c.doorCount === 1 && added.length === 1))
        warns.push(msg('check.sectionDoorWide', { name, w: round(added[0].w) }));
      if (added.length === 1) c.hingeSide = hinge;
      added.forEach(d => {
        d.sec = i;
        d.wall = wallOf(i, d.side);
        place(d, i, shelfSpans(c), name);
      });
      doors.push(...added);
    };

    // верх і низ фасаду накладних шухляд за дверима на весь виріб: до середини полиці або до кришки / дна
    const topOf = j => (j === 0 ? hi : c.zones[j].top + (c.zones[j - 1].shelfBelow ? T / 2 : 0) - GAP / 2);
    const bottomOf = j =>
      j === c.zones.length - 1 ? lo : c.zones[j].bottom - (c.zones[j].shelfBelow ? T / 2 : 0) + GAP / 2;

    let cursor = hi;
    c.zones.forEach((z, j) => {
      if (z.type !== 'drawers' || (mode !== 'all' && !z.overlay)) return;
      // на весь виріб сусідні всюди двері, тож фасад — у їхніх межах
      const b = mode === 'all' ? { x0, x1, top: topOf(j), bottom: bottomOf(j) } : frontBounds(secs, i, j, j, bounds);
      if (mode === 'all') add(cursor, b.top + GAP);
      cursor = b.bottom - GAP;
      // без ручок: під плитою чи фасадом над шухлядами лишається просвіт GRIP_GAP
      const grip = z.handle === 'none';
      const between = grip ? GRIP_GAP : GAP;
      const joined = j > 0 && !c.zones[j - 1].shelfBelow;
      const top = !grip ? b.top : joined ? b.top - (GRIP_GAP - GAP) : z.top - GRIP_GAP;
      const h = (top - b.bottom - (z.cnt - 1) * between) / z.cnt;
      z.fronts = z.fronts.map((f, k) => ({ ...f, x: b.x0, w: b.x1 - b.x0, y: b.bottom + (h + between) * k, h }));
      z.front = h;
    });
    if (mode === 'all') add(cursor, lo);
    else
      doorGroups(c.zones).forEach(([from, to]) => {
        const b = frontBounds(secs, i, from, to, bounds);
        add(b.top, b.bottom, { ...b, left: b.x0, right: b.x1 });
      });
  });

  // верхня зона без перегородок: петлі — лише на боковинах, тож дверей не більше двох
  if (topZone && (mode === 'all' || topDoor)) {
    // під верхніми дверима жодних фасадів — вони перекривають полицю повністю, крім OVERLAY_REVEAL
    const shared = mode === 'all' || secs.some(c => covered(c.zones[0]));
    const y0 = shared ? topZone.bottom - T / 2 + GAP / 2 : topZone.bottom - T + OVERLAY_REVEAL;
    // у поділеному виробі — свої двері на кожен корпус: петлі на зовнішній або на стиковій боковині
    const halves = seam
      ? [
          { x0: edge, x1: seam - OVERLAY_REVEAL, hinge: 'left', left: null, right: seam - T },
          { x0: seam + OVERLAY_REVEAL, x1: W - edge, hinge: 'right', left: seam + T, right: null },
        ]
      : [{ x0: edge, x1: W - edge, hinge: 'left', left: null, right: null }];
    topZone.hasDoors = true;
    halves.forEach(half => {
      const hinge = topHinge ?? /** @type {Door['side']} */ (half.hinge);
      const fit = leafCount(half.x1 - half.x0, topCount);
      const atSeam = side => half[side] !== null;
      const mount = side => (atSeam(side) ? 'overlay' : onSide);
      const added = leaves(half.x0, half.x1, y0, topY, hinge, mount, fit.count);
      topZone.autoSingle ||= half.x1 - half.x0 <= DOOR_MAX_W;
      warns.push(...countWarnings(fit, topCount, msg('sidebar.topZone'), added[0].w));
      if (added.length === 1) topZone.hingeSide = hinge;
      if (added[0].w > DOOR_MAX_W && !(topCount === 1 && added.length === 1))
        warns.push(msg('check.topDoorWide', { w: round(added[0].w) }));
      added.forEach(d => {
        const inner = half[d.side];
        d.wall = inner === null ? { x: d.side === 'left' ? T : W - T, front: sideFront } : { x: inner, front: inD };
        d.hinges = hingeLevels(d, [], []).ys;
      });
      doors.push(...added);
    });
  }
  return doors;
}

/**
 * Петлі (за способом встановлення), планки й шурупи петель
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {{ mount: Door['mount'], count: number }[]} hinged петлі кожних дверей
 * @param {boolean} [push] push-to-open: петлі без пружини й штовхач на кожні двері
 */
export function addHingeParts(P, hinged, push = false) {
  const sizes = push ? PUSH_HINGE_SIZES : HINGE_SIZES;
  hinged.forEach(h => P.item('part.hinge', msg(sizes[h.mount]), h.count));
  const hinges = hinged.reduce((n, h) => n + h.count, 0);
  P.item('part.hingePlate', msg('itemSize.hingePlate'), hinges);
  P.item('part.hingeScrew', msg('itemSize.hingeScrew'), hinges * HINGE_SCREWS);
  if (push) P.item('part.pushLatch', msg('itemSize.pushLatch'), hinged.length);
}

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

// Де стоїть петля дверей: inward — від петель усередину (±1), cupX — вісь чашки, plateZ — вісь шурупів планки
/** @param {Door} d */
function hingePlace(d) {
  const inward = d.side === 'left' ? 1 : -1;
  const edge = d.side === 'left' ? d.x : d.x + d.w;
  const cupX = edge + inward * ((d.cup ?? BORE_DISTANCE[d.mount]) + CUP.d / 2);
  const wall = /** @type {NonNullable<Door['wall']>} */ (d.wall);
  const plateZ = wall.front - PLATE_FROM_FRONT - (d.mount === 'inset' ? INSET_PLATE_BACK : 0);
  return { inward, cupX, wall, plateZ };
}

// Чашка на внутрішній пласті дверей і початок важеля — відчиняються разом з дверима
/** @type {(G: import('./geometry-builder.js').GeometryBuilder, d: Door, front: number) => void} */
export function addHingeCups(G, d, front) {
  const { inward, cupX } = hingePlace(d);
  const inner = front - T;
  const { flange, t, link } = HINGE_MODEL;
  d.hinges.forEach(y => {
    G.rod('part.hinge', 'steel', cupX, y, inner - t, t, flange, 'z');
    const x = inward > 0 ? cupX - link.w : cupX;
    G.hardware('part.hinge', 'steel', x, y - link.h / 2, inner - link.d, link.w, link.h, link.d - t);
  });
}

// Монтажна планка на боковині чи перегородці й плече петлі від неї до дверей — нерухомі
/** @type {(G: import('./geometry-builder.js').GeometryBuilder, d: Door, front: number) => void} */
export function addHingeArms(G, d, front) {
  const { inward, wall, plateZ } = hingePlace(d);
  const { plate, arm } = HINGE_MODEL;
  // деталь на відстані from від пласті стінки, товщиною w, убік inward
  const x = (from, w) => (inward > 0 ? wall.x + from : wall.x - from - w);
  d.hinges.forEach(y => {
    const at = plateZ - plate.d / 2;
    G.hardware('part.hingePlate', 'steel', x(0, plate.w), y - plate.h / 2, at, plate.w, plate.h, plate.d);
    const len = front - T - HINGE_MODEL.t - plateZ;
    G.hardware('part.hinge', 'steel', x(plate.w, arm.w), y - arm.h / 2, plateZ, arm.w, arm.h, len);
  });
}

/**
 * Отвори петель дверей: чашка й два шурупи — у внутрішній пласті дверей, два шурупи планки — у боковині
 * чи перегородці
 * @type {(G: import('./geometry-builder.js').GeometryBuilder, d: Door, front: number) => void}
 */
export function addHingeBores(G, d, front) {
  const { inward, cupX, wall, plateZ } = hingePlace(d);
  const onDoor = { z: front - T, axis: /** @type {const} */ ('z'), dir: /** @type {const} */ (1) };
  d.hinges.forEach(y => {
    G.bore({ ...onDoor, x: cupX, y, ...CUP, use: 'hingeCup' });
    [-1, 1].forEach(k => {
      const at = { x: cupX + inward * CUP_SCREWS.offset, y: y + (k * CUP_SCREWS.step) / 2 };
      G.bore({ ...onDoor, ...at, ...PILOT, use: 'hingeScrew' });
    });
    [-1, 1].forEach(k =>
      G.bore({
        x: wall.x,
        y: y + (k * PLATE_STEP) / 2,
        z: plateZ,
        axis: 'x',
        dir: d.side === 'left' ? -1 : 1,
        ...PILOT,
        use: 'hingePlate',
      }),
    );
  });
}
