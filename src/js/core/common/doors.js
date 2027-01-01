import { T, GAP } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import { covered, OVERLAY_REVEAL } from './overlay-fronts.js';
export { OVERLAY_REVEAL };

// Розпашні двері секцій (core/common/sections.js) і накладні фасади шухляд: межі, типи, вибір і кількість
// дверей. Двері або на весь виріб (doors: 'hinged' — двері кожної секції стоять над і під її рядами шухляд,
// фасади шухляд накладні), або на окремі зони (поле зони door; фасади шухляд накладні лише в зонах з
// overlay: true, краї тих і тих — core/common/overlay-fronts.js). Сусідні фасади ділять перегородку чи полицю
// навпіл, між ними — GAP. Розкладка — door-layout.js, петлі — hinges.js, специфікація й модель — door-build.js.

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
export function doorGroups(zones) {
  const groups = [];
  zones.forEach((z, j) => {
    if (!z.door || (z.type === 'drawers' && z.overlay)) return;
    const prev = groups.at(-1);
    if (z.door === 'up' && prev?.[1] === j - 1) prev[1] = j;
    else groups.push([j, j]);
  });
  return groups;
}

/**
 * @typedef {{ x: number, y: number, w: number, h: number, side: 'left' | 'right',
 *   mount: 'overlay' | 'half' | 'inset', hinges: number[], wall?: { x: number, front: number }, cup?: number, sec?: number }} Door
 * hinges — висоти петель; wall — площина боковини чи перегородки під планки та її передній край (z);
 * cup — відстань від краю дверей до чашки (TB), якщо не типова для способу встановлення; sec — номер секції
 */

// Одні або двоє дверей на ширину x0…x1: wanted — вибір користувача. Вибір поза межами не виконується
// (refused — яка межа завадила).
/** @returns {{ count: number, refused?: 'one' | 'two' }} */
export function leafCount(width, wanted) {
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
export function countWarnings(fit, wanted, name, w) {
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
export function leaves(x0, x1, y0, y1, hinge, mount, count) {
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
