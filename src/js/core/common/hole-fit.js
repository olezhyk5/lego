// Загальне правило розстановки отворів присадки, щоб вони не перетиналися (для всіх джерел отворів: стики
// на мініфіксах, шухляди…). Отвори кріплення стоять рядами вздовж лінії (стик, висота стінки шухляди):
// 1. точки одного ряду, ближчі одна до одної, ніж дозволяє діаметр, зливаються в одну посередині
//    (мала деталь — менше кріплень; кількість кріплень у специфікації рахується з тих самих точок);
// 2. точку, що перетинається з уже поставленим отвором (на тій самій пласті плити чи навпроти, бо сума
//    глибин більша за товщину), зсуваємо вздовж ряду кроком NUDGE — спершу до середини ряду, — доки між
//    отворами не лишиться HOLE_CLEAR мм; не знайшлося місця в межах MAX_NUDGE — точка лишається, де була.

// Мінімальна перемичка між краями сусідніх отворів, мм
export const HOLE_CLEAR = 2;
export const NUDGE = 8;
export const MAX_NUDGE = 32;

/**
 * Чи перетинаються отвори діаметрів d1 і d2 з центрами на відстані dist (з урахуванням перемички)
 * @param {number} dist
 * @param {number} d1
 * @param {number} d2
 */
export const holesClash = (dist, d1, d2) => dist < (d1 + d2) / 2 + HOLE_CLEAR;

/**
 * Ряд точок (за зростанням) з отворами діаметра d: сусідні, між якими отвори перетинаються, зливаються
 * в одну — посередині злитих.
 * @param {number[]} points
 * @param {number} d
 * @returns {number[]}
 */
export function mergeClose(points, d) {
  /** @type {number[][]} */
  const groups = [];
  points.forEach(p => {
    const last = groups[groups.length - 1];
    if (last && holesClash(p - last[last.length - 1], d, d)) last.push(p);
    else groups.push([p]);
  });
  return groups.map(g => g.reduce((s, p) => s + p, 0) / g.length);
}

/**
 * Точка ряду at у межах [lo, hi], зсунута на найменший крок NUDGE (спершу до середини ряду), щоб її отвір
 * не перетинався з іншими (free) і не підходив до вже поставлених точок цього ряду (placed) ближче за gap.
 * Не знайшлося — at без змін.
 * @param {number} at
 * @param {{ lo: number, hi: number, gap: number, placed: number[], free: (q: number) => boolean }} opts
 * @returns {number}
 */
export function slideClear(at, { lo, hi, gap, placed, free }) {
  const inward = at < (lo + hi) / 2 ? 1 : -1;
  for (let k = 0; k <= MAX_NUDGE / NUDGE; k++) {
    for (const q of k ? [at + inward * k * NUDGE, at - inward * k * NUDGE] : [at]) {
      if (q < lo || q > hi || placed.some(x => Math.abs(x - q) < gap)) continue;
      if (free(q)) return q;
    }
  }
  return at;
}
