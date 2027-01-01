import { T } from '../../config/constants.js';
import { msg } from './msg.js';

/** @typedef {import('./doors.js').Door} Door */

// Петлі дверей: кількість і висоти, специфікація, модель та отвори.
// Blum CLIP top BLUMOTION 110° (71B3550 / 71B3650 / 71B3750) на хрестоподібній планці 0 мм (175H7100).
// Чашка й шурупи чашки та відстань TB — за технічним листом Blum TD-032. Розміри планки (37 мм від переднього краю,
// 32 мм між шурупами) і пілотні отвори — стартові, не з паспорта (QUESTIONS.md).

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

// Низ і верх кожної полиці секції, об які вперлася б петля
export function shelfSpans(c) {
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
