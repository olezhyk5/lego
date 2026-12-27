import { T } from '../../config/constants.js';
import { msg } from './msg.js';

// Знімні полиці зон «Полиці» (шафа, стелаж, пенал кухні) лежать на чотирьох полицетримачах GIFF «бочечка з
// резинкою», решта кріпляться на мініфіксах (core/common/joints.js). Кріплення кожної полиці задає поле зони mounts
// (знизу вгору); без нього — через одну, рахуючи знизу: 1, 3, 5… на тримачах.
// Тримач — за кресленням виробника: штифт Ø 5 на 8 мм у стінку, бортик 0,5 мм, виліт 8 мм із силіконовим
// ковпачком Ø 6,8, на верх якого лягає полиця.

export const REMOVABLE_SHELF = 'part.removableShelf';
export const SHELF_SUPPORT = 'part.shelfSupport';

/** Зазор між знімною полицею і стінкою з кожного боку, мм */
export const SHELF_GAP = 1;
export const SUPPORT_HOLE_D = 5;
export const SUPPORT_HOLE_DEPTH = 8;
/** Відступ тримачів від переднього й заднього країв полиці, мм */
export const SUPPORT_INSET = 50;
export const SUPPORTS_PER_SHELF = 4;

const CAP_R = 3.4; // радіус силіконового ковпачка: вісь отвору на стільки нижче полиці
const PIN_L = 8; // виліт тримача від стінки

/** Кріплення полиці: полицетримачі або мініфікси зі шкантами */
export const SHELF_MOUNTS = ['support', 'minifix'];

/**
 * Кріплення k-ї знизу полиці за замовчуванням (k від 0)
 * @param {number} k
 */
export const defaultMount = k => (k % 2 === 0 ? 'support' : 'minifix');

/**
 * Кріплення k-ї знизу полиці зони
 * @param {number} k
 * @param {string[]} [mounts] поле зони mounts; коротший за кількість полиць — решта за замовчуванням
 */
export const shelfMount = (k, mounts) => mounts?.[k] ?? defaultMount(k);

/** Чи знімна k-та знизу полиця зони */
export const isRemovable = (k, mounts) => shelfMount(k, mounts) === 'support';

/**
 * Кількість знімних полиць серед cnt полиць зони
 * @param {number} cnt
 * @param {string[]} [mounts]
 */
export const removableCount = (cnt, mounts) =>
  Array.from({ length: cnt }, (_, k) => k).filter(k => isRemovable(k, mounts)).length;

/**
 * Перевірка поля зони mounts; повертає копію або undefined (поля немає чи воно з помилкою)
 * @param {any} mounts
 * @param {(string | number)[]} path
 * @param {import('../validate.js').Checker} check
 * @param {{ key: string, params?: object }} field
 * @param {number} max
 */
export function normalizeMounts(mounts, path, check, field, max) {
  if (mounts === undefined || !check.array(mounts, path, field, 1, max)) return undefined;
  const ok = mounts.map((m, k) => check.oneOf(m, SHELF_MOUNTS, [...path, k], field));
  return ok.every(Boolean) ? [...mounts] : undefined;
}

/**
 * Знімні полиці й тримачі в специфікації
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {number} w ширина прорізу, мм
 * @param {number} depth глибина полиці, мм
 * @param {number} q кількість полиць
 */
export function addRemovableShelfParts(P, w, depth, q) {
  P.panel(REMOVABLE_SHELF, w - 2 * SHELF_GAP, depth, q);
  P.item(SHELF_SUPPORT, msg('itemSize.shelfSupport'), q * SUPPORTS_PER_SHELF);
}

/**
 * Знімна полиця в прорізі x…x + w з низом на висоті y, тримачі на обох стінках і отвори під них
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {{ x: number, y: number, w: number, depth: number }} shelf
 */
export function addRemovableShelfGeometry(G, { x, y, w, depth }) {
  G.panel(REMOVABLE_SHELF, 'shelf', x + SHELF_GAP, y, 0, w - 2 * SHELF_GAP, T, depth);
  const inset = Math.min(SUPPORT_INSET, depth / 4);
  const axis = y - CAP_R;
  [inset, depth - inset].forEach(z => {
    G.rod(SHELF_SUPPORT, 'rod', x, axis, z, PIN_L, CAP_R);
    G.rod(SHELF_SUPPORT, 'rod', x + w - PIN_L, axis, z, PIN_L, CAP_R);
    const hole = { y: axis, z, axis: /** @type {const} */ ('x'), d: SUPPORT_HOLE_D, depth: SUPPORT_HOLE_DEPTH };
    const use = /** @type {const} */ ('shelfSupport');
    G.bore({ ...hole, use, x, dir: -1 });
    G.bore({ ...hole, use, x: x + w, dir: 1 });
  });
}
