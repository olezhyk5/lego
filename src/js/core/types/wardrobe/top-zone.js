import { T } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { msg } from '../../common/msg.js';

// Спільна верхня зона (topZone): вільний простір під кришкою на всю ширину шафи. Під нею — суцільна полиця
// від боковини до боковини, перегородки доходять лише до неї, а зони секцій рахуються від її низу.
// Пороги стартові: погодити з технологом.
const MIN_H = 200; // у нижчу зону коробка не стане
const MAX_H = 600;
const TOP_SPAN = 1000; // кришка без перегородок під нею: одна плита
const TOP_SPAN_DOUBLE = 1500; // потовщена

const DEFAULT_H = 400;

/**
 * spans — лише в поділеному виробі (splitTopZone): частини суцільної полиці, по одній на корпус
 * @typedef {{ h: number, top: number, bottom: number, x: number, w: number,
 *   spans?: { x: number, w: number }[] }} TopZone
 */

/**
 * Розміри зони; bottom — верх суцільної полиці. Немає поля → null.
 * @param {import('../../types.js').Project} s
 * @param {number} yTop низ кришки
 * @returns {TopZone | null}
 */
export function topZoneOf(s, yTop) {
  if (!s.topZone) return null;
  const h = +s.topZone.height || 0;
  return { h, top: yTop, bottom: yTop - h, x: T, w: s.W - 2 * T };
}

/**
 * Частини суцільної полиці: одна або по одній на корпус
 * @param {TopZone} zone
 */
export const topZoneSpans = zone => zone.spans ?? [{ x: zone.x, w: zone.w }];

/**
 * Полиця верхньої зони двох корпусів: між зовнішньою й стиковою боковиною кожного (змінює zone)
 * @param {TopZone} zone
 * @param {number} W
 * @param {number} seam площина стику
 */
export function splitTopZone(zone, W, seam) {
  zone.spans = [
    { x: T, w: seam - 2 * T },
    { x: seam + T, w: W - seam - 2 * T },
  ];
}

/**
 * @param {{ h: number, w: number }} zone
 * @param {{ double: boolean, sections: number }} opts double — потовщена кришка
 * @returns {import('../../types.js').Msg[]}
 */
export function topZoneWarnings({ h, w }, { double, sections }) {
  const warns = [];
  if (h < MIN_H) warns.push(msg('check.topZoneLow', { h: round(h), min: MIN_H }));
  if (h > MAX_H) warns.push(msg('check.topZoneHigh', { h: round(h), max: MAX_H }));
  // з однією секцією перегородок немає і без зони: про ширину скаже check.wideSection
  const max = double ? TOP_SPAN_DOUBLE : TOP_SPAN;
  if (sections > 1 && w > max) warns.push(msg('check.topZoneSag', { w: round(w), max }));
  return warns;
}

// Висота порожньої верхньої зони секції, яку забирає спільна; 0 — забирати нічого
function mergeableHeight(zones, layoutZones) {
  const { h } = layoutZones[0];
  return zones.length > 1 && zones[0].type === 'empty' && h > 0 && h <= MAX_H ? h : 0;
}

/**
 * Вмикає зону в проєкті (змінює s): порожні верхні зони секцій переходять у спільну, її висота — найбільша з них.
 * Якщо після цього фіксовані висоти секції не сходяться, її верхня зона стає «авто».
 * @param {import('../../types.js').Project} s
 * @param {import('../../types.js').Layout} L розрахунок проєкту до зміни
 */
export function enableTopZone(s, L) {
  const merged = s.sections.map((c, i) => mergeableHeight(c.zones, L.secs[i].zones));
  const height = Math.round(Math.max(...merged)) || DEFAULT_H;
  s.topZone = { height };
  s.sections.forEach((c, i) => {
    if (merged[i]) c.zones.shift();
    const fits = Math.abs(merged[i] - height) <= 1;
    if (!fits && c.zones.every(z => z.height !== 'auto')) c.zones[0].height = 'auto';
  });
}

/**
 * Вимикає зону (змінює s): кожна секція отримує зверху порожню зону тієї ж висоти; двері спільної зони
 * переходять у ці зони (власні двері кожної).
 * @param {import('../../types.js').Project} s
 */
export function disableTopZone(s) {
  const { height, door } = s.topZone;
  delete s.topZone;
  s.sections.forEach(c => c.zones.unshift(door ? { type: 'empty', height, door: 'own' } : { type: 'empty', height }));
}
