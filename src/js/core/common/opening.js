// Спосіб відкривання фасадів (settings.opening.type, core/settings.js), один на весь проєкт: ручки-скоби чи
// натискне відкривання (push-to-open). Типи читають його під час побудови специфікації й геометрії: з ручками —
// ручки, гвинти й отвори під них у фасадах; з push-to-open — петлі без пружини, штовхачі дверей і механізми шухляд.
// Техніка (посудомийка, холодильник) відкривається лише за ручку.

import { T } from '../../config/constants.js';
import { msg } from './msg.js';

export const OPENINGS = ['handle', 'push'];
export const DEFAULT_OPENING = 'handle';

/** @param {any} s проєкт */
export const openingOf = s => s.settings?.opening?.type ?? DEFAULT_OPENING;

/** @param {any} s проєкт */
export const isPush = s => openingOf(s) === 'push';

// Ручка-скоба: міжцентрова відстань, отвір під гвинт і довжина в моделі, мм
export const HANDLE_SPACING = 128;
export const HANDLE_HOLE_D = 5;
export const HANDLE_LEN = 160;
const SCREWS = 2;

/**
 * Ручки з гвинтами
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {number} q кількість ручок
 * @param {{ drawer?: boolean }} [o] drawer — гвинт крізь фасад і стінку корпусу шухляди, тож довший
 */
export function addHandleParts(P, q, { drawer = false } = {}) {
  P.item('part.handle', msg('itemSize.handle'), q);
  P.item('part.handleScrew', msg(drawer ? 'itemSize.handleScrewLong' : 'itemSize.handleScrew'), q * SCREWS);
}

/**
 * Наскрізні отвори під гвинти ручки в плиті товщиною T: (cx, cy, z) — середина ручки на внутрішній пласті плити,
 * що дивиться в −z; vertical — ручка вздовж висоти
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {number} cx
 * @param {number} cy
 * @param {number} z
 * @param {boolean} [vertical]
 */
export function addHandleBores(G, cx, cy, z, vertical = false) {
  [-HANDLE_SPACING / 2, HANDLE_SPACING / 2].forEach(k =>
    G.bore({
      x: vertical ? cx : cx + k,
      y: vertical ? cy + k : cy,
      z,
      axis: 'z',
      dir: 1,
      d: HANDLE_HOLE_D,
      depth: T,
      use: 'handle',
    }),
  );
}
