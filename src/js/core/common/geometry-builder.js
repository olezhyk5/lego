import { MATERIALS, DEFAULT_MATERIAL } from '../../config/materials.js';
import { T } from '../../config/constants.js';
import { holesClash } from './hole-fit.js';

/** @typedef {import('../types.js').Geometry} Geometry */

// Збирач геометрії моделі (мм), формат — Geometry у types.js. look — роль матеріалу в 3D (LOOKS).
// Плита (panel) відповідає рівно одній деталі специфікації: той самий key і mat, два розміри — a × b,
// третій — товщина (t плити специфікації, а якщо її немає — MATERIALS[mat].t). Фурнітура (hardware) у плити не входить.
// stack > 1 — склеєні плити (потовщена кришка): один бокс товщиною stack × t замість stack деталей специфікації.
export function geometryBuilder() {
  /** @type {import('../types.js').GeometryBox[]} */
  const boxes = [];
  /** @type {import('../types.js').GeometryRod[]} */
  const rods = [];
  /** @type {import('../types.js').GeometryMove[]} */
  const moves = [];
  /** @type {import('../types.js').GeometryBore[]} */
  const bores = [];
  /** @type {number | null} */
  let move = null; // індекс рухомої групи, яку зараз заповнюємо
  const tag = () => (move === null ? {} : { move });
  // чи є отвір навпроти b: з іншої пласті тієї ж плити товщиною T
  const opposed = b =>
    bores.some(
      o =>
        o.axis === b.axis &&
        o.dir === -b.dir &&
        Math.abs(o[b.axis] - (b[b.axis] + b.dir * T)) < 0.5 &&
        holesClash(Math.hypot(...['x', 'y', 'z'].filter(k => k !== b.axis).map(k => o[k] - b[k])), o.d, b.d),
    );
  return {
    panel(key, look, x, y, z, w, h, d, mat = DEFAULT_MATERIAL, holes = [], notch = null, stack = 1, turn = 0) {
      boxes.push({
        key,
        kind: 'panel',
        mat,
        look,
        x,
        y,
        z,
        w,
        h,
        d,
        ...(holes.length ? { holes } : {}),
        ...(notch ? { notch } : {}),
        ...(stack > 1 ? { stack } : {}),
        ...(turn ? { turn } : {}),
        ...tag(),
      });
    },
    /**
     * Позначити щойно додану плиту як зовнішню ліву чи праву боковину виробу (GeometryBox.outer)
     * @param {'left' | 'right'} side
     */
    outer(side) {
      boxes[boxes.length - 1].outer = side;
    },
    /** Торці щойно доданої плити кріпляться в пласті сусідніх лише на шканти (GeometryBox.doweled) */
    doweled() {
      boxes[boxes.length - 1].doweled = true;
    },
    hardware(key, look, x, y, z, w, h, d) {
      boxes.push({ key, kind: 'hardware', look, x, y, z, w, h, d, ...tag() });
    },
    /**
     * @param {'x' | 'y' | 'z'} [axis]
     * @param {number} [ry] другий радіус овального перерізу (див. GeometryRod)
     */
    rod(key, look, x, y, z, len, r, axis = 'x', ry = r) {
      /** @type {import('../types.js').GeometryRod} */
      const rod = { key, look, x, y, z, len, r };
      if (axis !== 'x') rod.axis = axis;
      if (ry !== r) rod.ry = ry;
      if (move !== null) rod.move = move;
      rods.push(rod);
    },
    /**
     * Отвір у пласті чи торці плити під фурнітуру (див. GeometryBore)
     * @param {import('../types.js').GeometryBore} b
     * @param {Partial<import('../types.js').GeometryBore>} [alt] інше місце, якщо навпроти вже є отвір
     */
    bore(b, alt) {
      bores.push(alt && opposed(b) ? { ...b, ...alt } : b);
    },
    /**
     * Рухома група (шухляда): усе, що додає fn, у 3D висувається разом у напрямку dir на частку travel.
     * @param {import('../types.js').Vec3} dir одиничний вектор висування
     * @param {number} travel повний хід, мм
     * @param {() => void} fn
     * @param {number} [follow] індекс провідної групи: ця рухається разом з нею (середня частина напрямної)
     * @returns {number} індекс групи
     */
    moving(dir, travel, fn, follow) {
      const prev = move;
      const index = moves.push(follow === undefined ? { dir, travel } : { dir, travel, follow }) - 1;
      move = index;
      try {
        fn();
      } finally {
        move = prev;
      }
      return index;
    },
    /**
     * Рухома група, що повертається (двері): усе, що додає fn, у 3D відчиняється разом.
     * @param {{ x: number, z: number, angle: number }} swing вертикальна вісь петель (x, z) і повний кут, градуси
     * @param {() => void} fn
     */
    swinging(swing, fn) {
      const prev = move;
      move = moves.push({ swing }) - 1;
      try {
        fn();
      } finally {
        move = prev;
      }
    },
    /** @returns {Geometry} */
    result: () => ({ boxes, rods, moves, ...(bores.length ? { bores } : {}) }),
  };
}

/** @typedef {ReturnType<typeof geometryBuilder>} GeometryBuilder */

/** Товщина плити матеріалу, мм */
export const thickness = (mat = DEFAULT_MATERIAL) => MATERIALS[mat].t;
