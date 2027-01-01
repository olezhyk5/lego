import { T } from '../../config/constants.js';
import { holesClash, HOLE_CLEAR } from './hole-fit.js';
import { msg } from './msg.js';
import { JOIN_SIDE } from './split.js';

// Міжсекційні стяжки М4 між двома корпусами поділеного виробу (core/common/split.js): гільза з гвинтом крізь
// обидві стикові боковини, головки Ø 10 — з боку секцій. Розміри — креслення постачальника (стяжка М4, Ø 5:
// гільза 29, гвинт 13, головка Ø 10 × 3, разом на плити 30–40 мм):
// https://meblyar.ua/ua/styazhka-mizhsekcijna-m4-d-=-5mm-hrom
// Розстановка стартова (погодити з технологом): два стовпчики по CONNECTOR_ROWS, від країв боковини.

export const CONNECTOR = 'part.connector';
export const CONNECTOR_D = 5; // наскрізний отвір у кожній боковині
export const CONNECTOR_HEAD_D = 10;
const HEAD_H = 3;
const CONNECTOR_ROWS = 4;
export const CONNECTORS_PER_SEAM = 2 * CONNECTOR_ROWS;

const FROM_FRONT = 50; // від переднього й заднього краю боковини
const FROM_END = 100; // від низу й верху боковини
const STEP = 8; // крок пошуку вільного місця по висоті
const MAX_SHIFT = 240;
const MIN_PITCH = 60; // між стяжками одного стовпчика
const TOUCH = 1.5; // деталь «на пласті», якщо ближче (знімна полиця — із зазором 1 мм)

/**
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {{ seam?: { x: number } | null }} L
 */
export function addConnectorParts(P, L) {
  if (L.seam) P.item(CONNECTOR, msg('itemSize.connector'), CONNECTORS_PER_SEAM);
}

/**
 * Отвори й самі стяжки в модель. Викликати після решти геометрії: стяжки обходять усе, що стоїть на пластях
 * стикових боковин (полиці, напрямні, планки петель, стінки відступу), та їхні отвори.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {{ seam?: { x: number } | null, y0: number, yTop: number }} L
 * @param {number} D глибина боковин
 */
export function addConnectorGeometry(G, L, D) {
  if (!L.seam) return;
  const { boxes, bores = [] } = G.result();
  const X = L.seam.x;
  // пласти боковин, повернуті в секції, і напрям свердла в боковину
  const faces = [
    { x: X - T, dir: /** @type {const} */ (1) },
    { x: X + T, dir: /** @type {const} */ (-1) },
  ];
  const r = CONNECTOR_HEAD_D / 2 + HOLE_CLEAR;
  // деталі й отвори на пластях боковин
  const near = faces.flatMap(({ x, dir }) =>
    boxes.filter(b => b.move === undefined && b.key !== JOIN_SIDE && Math.abs((dir > 0 ? b.x + b.w : b.x) - x) < TOUCH),
  );
  const holes = bores.filter(h => h.axis === 'x' && faces.some(f => Math.abs(h.x - f.x) < TOUCH));
  const free = (y, z) =>
    !near.some(b => y > b.y - r && y < b.y + b.h + r && z > b.z - r && z < b.z + b.d + r) &&
    !holes.some(h => holesClash(Math.hypot(h.y - y, h.z - z), h.d, CONNECTOR_HEAD_D));

  const lo = L.y0 + FROM_END;
  const hi = L.yTop - FROM_END;
  const points = [FROM_FRONT, D - FROM_FRONT].flatMap(z => {
    /** @type {number[]} */
    const placed = [];
    return Array.from({ length: CONNECTOR_ROWS }, (_, k) => {
      const at = Math.round(lo + ((hi - lo) * k) / (CONNECTOR_ROWS - 1));
      const fits = y => y > L.y0 + r && y < L.yTop - r && placed.every(o => Math.abs(o - y) >= MIN_PITCH) && free(y, z);
      let y = at;
      for (let d = 0; d <= MAX_SHIFT; d += STEP) {
        const q = [at + d, at - d].find(fits);
        if (q !== undefined) {
          y = q;
          break;
        }
      }
      placed.push(y);
      return { y, z };
    });
  });

  points.forEach(({ y, z }) => {
    faces.forEach(({ x, dir }) => G.bore({ x, y, z, axis: 'x', dir, d: CONNECTOR_D, depth: T, use: 'connector' }));
    G.rod(CONNECTOR, 'steel', X - T, y, z, 2 * T, CONNECTOR_D / 2);
    [X - T - HEAD_H, X + T].forEach(x => G.rod(CONNECTOR, 'steel', x, y, z, HEAD_H, CONNECTOR_HEAD_D / 2));
  });
}
