import { round } from '../../../utils/helpers.js';
import { msg } from '../../common/msg.js';
import { holesClash, slideClear } from '../../common/hole-fit.js';

// Штанга для одягу (зона rod): овальна (колір — поле зони rodColor), поперек секції між боковинами (перегородками),
// на двох торцевих тримачах — фланець на стінці секції з овальною чашкою, у яку заходить кінець штанги.

/** Кольори штанги (зони rod і pulloutRod, поле зони rodColor). Назви — у словнику: color.<id>. */
export const ROD_COLORS = ['white', 'black', 'chrome'];
/** Колір, коли поля rodColor у зоні немає */
export const DEFAULT_ROD_COLOR = 'chrome';
// Роль 3D за кольором
/** @type {Record<string, string>} */
export const ROD_LOOKS = { white: 'rodWhite', black: 'rodBlack', chrome: 'rodChrome' };

/** Тримачів на одну штангу */
export const ROD_HOLDERS = 2;
/** Штанга коротша за ширину секції у світлі, мм: по 4 мм з кожного боку на фланці тримачів і зазор */
export const ROD_CUT = 8;

/** Довша штанга може провисати (попередження check.rodLong), мм */
export const ROD_MAX_LEN = 900;

// Кріплення тримача: 3 шурупи 3,5 × 16 мм по вертикалі на осі штанги. Тримач заввишки 44 мм, отвори — від його верху
export const HOLDER_H = 44;
export const HOLDER_SCREWS = [5, 15, 37]; // 5; + 10; + 22; до низу 7
// Верх тримача нижче верху зони: гніздо ексцентрика перегородки чи боковини (Ø 15, 34 мм від торця) і перший
// шуруп не перетинаються (34 + 15/2 + 2,5/2 + перемичка 2 = 44,75 → 45 = 40 + 5), гачку плічок вистачає місця
export const HOLDER_DROP = 40;
// Глухий отвір під шуруп: Ø 2,5 — найменше свердло для пласті на верстатах ДАСК (docs/ifurn-settings-24.md, xnc)
export const HOLDER_HOLE_D = 2.5;
export const HOLDER_HOLE_DEPTH = 12;

/** Довжина штанги для секції шириною w, мм */
export const rodLength = w => Math.max(round(w) - ROD_CUT, 0);

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const ROD_DROP = HOLDER_DROP + HOLDER_H / 2; // вісь штанги — посередині тримача
const ROD_RZ = 7.5; // овал 15 × 30: півширина (уздовж глибини)
const ROD_RY = 15; // піввисота
const FLANGE_T = 3; // товщина фланця тримача
const FLANGE_RZ = 13; // овальний фланець 26 × 44
const FLANGE_RY = HOLDER_H / 2;
const CUP_L = 12; // довжина чашки від фланця
const CUP_WALL = 2; // стінка чашки

/** Висоти отворів тримача для зони з верхом top, мм */
const screwLevels = top => HOLDER_SCREWS.map(v => top - HOLDER_DROP - v);

/**
 * Штанга й тримачі в специфікації
 * @param {import('../../common/parts-builder.js').PartsBuilder} P
 * @param {number} w ширина секції у світлі, мм
 * @param {string} [color] колір із ROD_COLORS
 */
export function addRodParts(P, w, color = DEFAULT_ROD_COLOR) {
  P.item('part.rod', msg('itemSize.rod', { w: rodLength(w) }), 1, color);
  P.item('part.rodHolder', msg('itemSize.rodHolder'), ROD_HOLDERS, color);
  P.item('part.rodScrew', msg('itemSize.rodScrew'), ROD_HOLDERS * HOLDER_SCREWS.length);
}

/**
 * Відстань осі кожної штанги від задньої площини: посередині глибини, а якщо отвори тримача припадають навпроти
 * отворів тримача сусідньої секції (спільна перегородка, глибини разом більші за її товщину) — зі зсувом
 * за загальним правилом core/common/hole-fit.js.
 * @template {{ type: string, top: number }} Z
 * @param {{ zones: Z[] }[]} secs
 * @param {number} inD глибина наповнення
 * @returns {Map<Z, number>}
 */
export function rodDepths(secs, inD) {
  /** @type {Map<Z, number>} */
  const out = new Map();
  /** @type {{ z: number, ys: number[] }[]} */
  let prev = [];
  secs.forEach(c => {
    prev = c.zones
      .filter(zone => zone.type === 'rod')
      .map(zone => {
        const ys = screwLevels(zone.top);
        const free = q =>
          !prev.some(p =>
            p.ys.some(a => ys.some(b => holesClash(Math.hypot(p.z - q, a - b), HOLDER_HOLE_D, HOLDER_HOLE_D))),
          );
        const z = slideClear(inD / 2, { lo: FLANGE_RZ, hi: inD - FLANGE_RZ, gap: 0, placed: [], free });
        out.set(zone, z);
        return { z, ys };
      });
  });
  return out;
}

/**
 * Штанга довжиною rodLength посередині секції, на ROD_DROP нижче верху зони;
 * тримачі на обох стінках секції й отвори під їхні шурупи в стінках
 * @param {import('../../common/geometry-builder.js').GeometryBuilder} G
 * @param {{ x: number, w: number }} section
 * @param {number} top верх зони
 * @param {number} z вісь штанги від задньої площини (rodDepths)
 * @param {string} [color] колір із ROD_COLORS
 */
export function addRodGeometry(G, { x, w }, top, z, color = DEFAULT_ROD_COLOR) {
  if (w <= 0) return;
  const look = ROD_LOOKS[color];
  const y = top - ROD_DROP;
  const len = rodLength(w);
  G.rod('part.rod', look, x + (w - len) / 2, y, z, len, ROD_RZ, 'x', ROD_RY);
  // лівий тримач від стінки вправо, правий — дзеркально
  [
    [x, x + FLANGE_T],
    [x + w - FLANGE_T, x + w - FLANGE_T - CUP_L],
  ].forEach(([flange, cup]) => {
    G.rod('part.rodHolder', look, flange, y, z, FLANGE_T, FLANGE_RZ, 'x', FLANGE_RY);
    G.rod('part.rodHolder', look, cup, y, z, CUP_L, ROD_RZ + CUP_WALL, 'x', ROD_RY + CUP_WALL);
  });
  screwLevels(top).forEach(sy => {
    const hole = { y: sy, z, axis: /** @type {const} */ ('x'), d: HOLDER_HOLE_D, depth: HOLDER_HOLE_DEPTH };
    const use = /** @type {const} */ ('rodHolder');
    G.bore({ ...hole, use, x, dir: -1 });
    G.bore({ ...hole, use, x: x + w, dir: 1 });
  });
}
