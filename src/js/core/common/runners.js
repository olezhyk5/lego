import { T } from '../../config/constants.js';

// Направляючі шухляд (settings.drawers.runner, core/settings.js), однаково для всіх типів. Від моделі залежать
// спосіб монтажу, розміри корпусу шухляди (core/common/drawers.js) і місця шурупів.
// Розміри — з каталогів виробників (GTV «Prowadnice», Hettich Quadro V6, Blum TANDEM 560F); перед серією звірити
// з паспортом партії (TODO.md, «Направляючі: уточнити з технологом»).

export const DEFAULT_RUNNER = 'modernSlide3d';
// Прихований монтаж: дно шухляди підняте над низом боковин на BOTTOM_RECESS і входить у паз
export const BOTTOM_RECESS = 13;

/**
 * under — прихований монтаж (під дном); deduct — на скільки корпус шухляди вужчий за проріз (зовнішня ширина);
 * sklCut — на скільки корпус коротший за номінальну довжину NL; minNL — найкоротша в ряду;
 * screwY — вісь шурупів у корпусі над низом фасаду (під прихований монтаж; бокова — посередині стінки);
 * screws — відступи шурупів від переднього кінця направляючої за NL (ключ — від якої NL), мм;
 * width — ширина направляючої в моделі (прихований монтаж).
 * @typedef {{ under: boolean, deduct: number, sklCut: number, minNL: number, screwY?: number,
 *   screws: Record<number, number[]> }} RunnerSpec
 */

// Прихований монтаж: внутрішня ширина шухляди = проріз − inner, зовнішня — ще мінус дві боковини
const hidden = (inner, sklCut, minNL, screwY, screws) => ({
  under: true,
  deduct: inner - 2 * T,
  sklCut,
  minNL,
  screwY,
  screws,
});

/** @type {Record<string, RunnerSpec>} */
export const RUNNER_SPECS = {
  // бокова кулькова повного висування (PK-L-H45): SKW = LW − 2 × 12,7 (+0,3)
  versalitePlus: {
    under: false,
    deduct: 26,
    sklCut: 0,
    minNL: 250,
    screws: {
      250: [37, 101, 210],
      300: [37, 101, 260],
      350: [37, 197, 310],
      400: [37, 197, 340],
      450: [37, 261, 390],
      500: [37, 261, 440],
      550: [37, 325, 490],
    },
  },
  modernSlide3d: hidden(49, 10, 300, 37, {
    250: [37, 165],
    300: [37, 165, 261],
    550: [37, 261, 389],
  }),
  // Quadro V6 EB 23 — для боковин шухляди до 19 мм
  quadroV6: hidden(46, 0, 250, 38, {
    250: [37, 133, 229],
    300: [37, 165, 261],
    400: [37, 165, 357],
    450: [37, 261, 357],
    500: [37, 261, 453],
    550: [37, 261, 517],
  }),
  blum560f: hidden(49, 10, 250, 37, {
    250: [37, 69, 133],
    300: [37, 69, 197],
    400: [37, 69, 261],
  }),
};

// Відступи шурупів боковини шухляди від її переднього кінця (лише бокова кулькова)
export const drawerMemberScrews = nl => (nl < 300 ? [35, 163] : [35, 227]);

/**
 * Відступи шурупів у корпусі для направляючої довжини nl: набір найближчої меншої довжини з таблиці
 * @param {RunnerSpec} spec
 * @param {number} nl
 */
export function cabinetScrews({ screws }, nl) {
  const lengths = Object.keys(screws).map(Number);
  const key = Math.max(Math.min(...lengths), ...lengths.filter(l => l <= nl));
  return screws[key].filter(x => x < nl);
}

/**
 * Модель направляючих проєкту
 * @param {{ settings?: { drawers?: { runner?: string } }, [field: string]: any }} s
 */
export const runnerOf = s => s.settings?.drawers?.runner ?? DEFAULT_RUNNER;

// Моделі на вибір, у порядку списку. Назви — у словнику: runner.<id>.
export const RUNNERS = Object.keys(RUNNER_SPECS);

/**
 * Специфікація з моделлю направляючих: у part.runner з'являється model.
 * @param {import('../types.js').PartsList} P
 * @param {string} runner
 * @returns {import('../types.js').PartsList}
 */
export const applyRunnerParts = (P, runner) => ({
  ...P,
  items: P.items.map(i => (i.key === 'part.runner' ? { ...i, model: runner } : i)),
});
