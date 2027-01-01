import { T, SPLIT_W } from '../../config/constants.js';
import { LEG, LEGS_MIN_H, LEGS_MAX_H } from './legs.js';
import { msg } from './msg.js';
import { round } from '../../utils/helpers.js';

// Виріб, ширший за лист ДСП (SPLIT_W), — два окремі корпуси, стягнуті міжсекційними стяжками
// (core/common/connectors.js): на одній межі секцій замість перегородки — дві стикові боковини (part.joinSide),
// а кришка, дно, цоколь, задня стінка й верхня зона діляться по площині стику. Такий виріб стоїть лише на
// регульованих ніжках: біля стику дно інакше нічим підперти.

export const JOIN_SIDE = 'part.joinSide';

/**
 * Чи ділиться виріб на два корпуси (з однією секцією ділити нема де)
 * @param {{ W: number, sections: any[] }} s
 */
export const isSplit = s => s.W > SPLIT_W && s.sections.length > 1;

/**
 * Проєкт, за яким будується корпус: поділений — на ніжках, а висота цоколя приведена до їхніх меж.
 * Попередження — у warns. Сам проєкт не змінюється: вужчий виріб знову отримує задане.
 * @template {{ W: number, plinth: number, sections: any[] }} P
 * @param {P} s
 * @param {import('../types.js').Msg[]} warns
 * @returns {P & { base?: string }}
 */
export function splitProject(s, warns) {
  if (!isSplit(s)) {
    if (s.W > SPLIT_W) warns.push(msg('check.splitNoSection', { max: SPLIT_W }));
    return s;
  }
  const plinth = Math.min(LEGS_MAX_H, Math.max(LEGS_MIN_H, s.plinth));
  if (plinth !== s.plinth) warns.push(msg('check.splitPlinth', { h: s.plinth, used: plinth, max: SPLIT_W }));
  return { ...s, base: 'legs', plinth };
}

/**
 * Скільки секцій ліворуч від стику: парна кількість — половина, непарна — межа, найближча до середини виробу.
 * @param {number} W
 * @param {number[]} widths ширини секцій
 */
export function seamCount(W, widths) {
  const n = widths.length;
  if (n % 2 === 0) return n / 2;
  // площина стику після k секцій: зовнішня боковина, k секцій, k - 1 перегородок і ліва стикова боковина
  const at = k => T + widths.slice(0, k).reduce((v, w) => v + w, 0) + k * T;
  let best = 1;
  for (let k = 2; k < n; k++) if (Math.abs(at(k) - W / 2) < Math.abs(at(best) - W / 2)) best = k;
  return best;
}

/**
 * Частини горизонталі x0…x1, поділені площиною стику (без нього — ціла)
 * @param {number} x0
 * @param {number} x1
 * @param {number | null | undefined} seam
 * @returns {[number, number][]}
 */
export const spans = (x0, x1, seam) =>
  seam
    ? [
        [x0, seam],
        [seam, x1],
      ]
    : [[x0, x1]];

/** Рядок шапки звіту з ширинами двох корпусів (без поділу — жодного) */
export const splitSummary = (s, L) =>
  L.seam
    ? [
        {
          label: msg('export.split'),
          value: msg('export.splitValue', { a: round(L.seam.x), b: round(s.W - L.seam.x) }),
        },
      ]
    : [];

/** Ліві краї ніжок по боках стику: по ряду в кожному корпусі, впритул до площини стику */
export const seamLegRows = seam => [seam - LEG, seam];
