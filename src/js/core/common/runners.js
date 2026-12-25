import { T } from '../../config/constants.js';

// Направляючі шухляд (settings.drawers.runner, core/settings.js), однаково для всіх типів. Від моделі залежать
// спосіб монтажу, розміри корпусу шухляди (core/common/drawers.js) і місця шурупів.
// Розміри — з каталогів виробників (GTV «Prowadnice», Hettich Quadro V6); перед серією звірити
// з паспортом партії (TODO.md, «Направляючі: уточнити з технологом»).

export const DEFAULT_RUNNER = 'quadroV6';
// Прихований монтаж: низ дна шухляди піднятий над низом боковин на BOTTOM_RECESS — під ним напрямна
export const BOTTOM_RECESS = 13;

/**
 * under — прихований монтаж (під дном); deduct — на скільки корпус шухляди вужчий за проріз (зовнішня ширина);
 * sklCut — на скільки корпус коротший за номінальну довжину NL; minNL — найкоротша в ряду;
 * screwY — вісь шурупів у корпусі над низом фасаду (під прихований монтаж; бокова — посередині стінки);
 * screws — відступи шурупів від переднього кінця направляючої за NL (ключ — від якої NL), мм;
 * lock — фіксатор під дном (лише прихований монтаж).
 * @typedef {{ under: boolean, deduct: number, sklCut: number, minNL: number, screwY?: number,
 *   screws: Record<number, number[]>, lock?: LockSpec }} RunnerSpec
 * @typedef {{ w: number, d: number, screws: number[], front: number }} LockSpec
 */

// Фіксатор під дном, упритул до боковини й передньої стінки: ширина від боковини й довжина від передньої стінки.
// screws — пілотні отвори в нижній пласті дна: відстані від внутрішньої пласті боковини; front — від задньої
// пласті передньої стінки. Hettich, інструкція монтажу Quadro V6 (910080400), шурупи Ø 3,5
const HETTICH_LOCK = { w: 79, d: 20, screws: [25, 73], front: 7.5 };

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
  // Quadro V6 EB 23 — для боковин шухляди до 19 мм: внутрішня ширина шухляди = проріз − 46
  quadroV6: {
    under: true,
    deduct: 46 - 2 * T,
    sklCut: 0,
    minNL: 250,
    screwY: 38,
    screws: {
      250: [37, 133, 229],
      300: [37, 165, 261],
      400: [37, 165, 357],
      450: [37, 261, 357],
      500: [37, 261, 453],
      550: [37, 261, 517],
    },
    lock: HETTICH_LOCK,
  },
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
