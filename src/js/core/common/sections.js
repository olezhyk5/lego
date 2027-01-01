import { T, GAP } from '../../config/constants.js';
import { isAuto, round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import { drawerWarnings, drawerDepth } from './drawers.js';
import { runnerOf } from './runners.js';
import { seamCount, seamLegRows } from './split.js';
import { LEG, legInset, legRows } from './legs.js';
import { isBehindDoor, innerRecess } from './overlay-fronts.js';
import { drawerHandleOf, GRIP_GAP } from './drawer-handles.js';

// Секції зліва направо із зонами зверху вниз (шафа, стелаж): розкладка. Спільні види зон — порожня, полиці,
// шухляди; інші види (штанга тощо) тип додає сам через параметри-обробники. Поля проєкту: W, sections.
// Специфікація й модель — section-build.js, опис і підписи — section-view.js, перевірка формату — section-format.js.

// Види зон, які знає цей блок; у яких є поле «кількість»
export const SECTION_ZONES = ['empty', 'shelves', 'drawers'];
export const SECTION_COUNTABLE = ['shelves', 'drawers'];

// Висота фасаду шухляди в зоні h: edges — зазори зверху й знизу зони разом, між фасадами — GAP
export function drawerFront(h, cnt, edges = 2 * GAP, between = GAP) {
  return (h - edges - (cnt - 1) * between) / cnt;
}

// Чи стоїть плита під зоною j: між двома зонами шухляд її немає — фасади йдуть суцільним рядом
export function hasShelfBelow(zones, j) {
  return j < zones.length - 1 && !(zones[j].type === 'drawers' && zones[j + 1].type === 'drawers');
}

/**
 * Ширини секцій і висоти зон + помилки/попередження (у errs / warns).
 * y0 — низ простору секцій (верх дна), secTop — верх (низ кришки або полиці над секціями),
 * inD — глибина наповнення, drawerD — передня площина накладних фасадів шухляд, insetD — вкладних (між
 * боковинами); зона шухляд отримує свою (z.drawerD), за overlayAll усі накладні. zoneWarnings({ z, name, h, w, inD }) — перевірки видів зон типу (напр. штанга).
 * @param {{ W: number, sections: any[], doors?: string }} s
 * @param {{ y0: number, secTop: number, inD: number, drawerD?: number, insetD?: number, overlayAll?: boolean,
 *   zoneWarnings?: (zone: any) => any[], split?: boolean }} opts split — два корпуси (core/common/split.js):
 *   на межі секцій дві стикові боковини; повертається seam — { k: секцій ліворуч, x: площина стику }
 * @param {any[]} errs
 * @param {any[]} warns
 */
export function layoutSections(s, opts, errs, warns) {
  const { y0, secTop, inD, drawerD = inD, insetD = drawerD, overlayAll = false, zoneWarnings = () => [] } = opts;
  const { split = false } = opts;
  const n = s.sections.length;
  const innerW = s.W - 2 * T - Math.max(0, n - 1) * T - (split ? T : 0);
  let fW = 0,
    aW = 0;
  s.sections.forEach(c => (isAuto(c.width) ? aW++ : (fW += +c.width || 0)));
  const autoW = aW ? (innerW - fW) / aW : 0;
  if (aW && autoW < 100) errs.push(msg('check.widthsOverflow', { auto: round(autoW) }));
  if (!aW && Math.abs(fW - innerW) > 1)
    errs.push(msg('check.widthsMismatch', { sum: round(fW), avail: round(innerW) }));

  const secH = secTop - y0;
  const k = split
    ? seamCount(
        s.W,
        s.sections.map(c => (isAuto(c.width) ? autoW : +c.width || 0)),
      )
    : null;
  /** @type {{ k: number, x: number } | null} */
  let seam = null;
  let x = T;
  const secs = s.sections.map((c, i) => {
    const name = msg('section.name', { n: i + 1 });
    const w = isAuto(c.width) ? autoW : +c.width || 0;
    let fH = 0,
      aH = 0;
    c.zones.forEach(z => (isAuto(z.height) ? aH++ : (fH += +z.height || 0)));
    const shelves = c.zones.filter((_, j) => hasShelfBelow(c.zones, j)).length;
    const avail = secH - shelves * T;
    const autoH = aH ? (avail - fH) / aH : 0;
    if (aH && autoH < 60) errs.push(msg('check.heightsOverflow', { name, auto: round(autoH) }));
    if (!aH && c.zones.length && Math.abs(fH - avail) > 1)
      errs.push(msg('check.heightsMismatch', { name, sum: round(fH), avail: round(avail) }));
    if (w > 0 && w < 250) warns.push(msg('check.narrowSection', { name, w: round(w) }));
    if (w > 1000) warns.push(msg('check.wideSection', { name, w: round(w) }));

    let y = secTop;
    const zones = c.zones.map((z, j) => {
      const h = isAuto(z.height) ? autoH : +z.height || 0;
      const top = y,
        bottom = y - h;
      const shelfBelow = hasShelfBelow(c.zones, j);
      y = bottom - (shelfBelow ? T : 0);
      const zn = msg('zone.name', { n: i + 1, z: j + 1 });
      const cnt = Math.max(1, +z.count || 1);
      // на стику із сусідньою зоною шухляд — половина зазору з кожного боку, разом GAP
      // без ручок над кожним фасадом — GRIP_GAP, тож зона над такою своїм нижнім зазором його не збільшує
      const grip = z.type === 'drawers' && drawerHandleOf(s, z) === 'none';
      const next = c.zones[j + 1];
      const gripNext = !shelfBelow && next?.type === 'drawers' && drawerHandleOf(s, next) === 'none';
      const gapTop = grip ? GRIP_GAP : j > 0 && !hasShelfBelow(c.zones, j - 1) ? GAP / 2 : GAP;
      const gapBottom = gripNext ? 0 : j < c.zones.length - 1 && !shelfBelow ? GAP / 2 : GAP;
      const between = grip ? GRIP_GAP : GAP;
      const front = z.type === 'drawers' ? drawerFront(h, cnt, gapTop + gapBottom, between) : 0;
      // за дверима: фасад утоплений від наповнення під ручку; ширину й попередження дає fitInnerDrawers
      const behind = !overlayAll && s.doors !== 'sliding' && isBehindDoor(z);
      const zoneD = behind ? inD - innerRecess(drawerHandleOf(s, z)) : overlayAll || z.overlay ? drawerD : insetD;
      warns.push(...zoneWarnings({ z, name: zn, h, w, inD }));
      if (z.type === 'drawers') {
        if (front < 100) warns.push(msg('check.drawerSmall', { name: zn, h: round(front) }));
        if (front > 350) warns.push(msg('check.drawerLarge', { name: zn, h: round(front) }));
        if (top > 1300) warns.push(msg('check.drawersHigh', { name: zn, top: round(top) }));
        if (!behind)
          warns.push(
            ...drawerWarnings({ name: zn, frontW: w - 2 * GAP, depth: drawerDepth(zoneD), runner: runnerOf(s) }),
          );
      }
      if (z.type === 'shelves') {
        const gap = (h - cnt * T) / (cnt + 1);
        if (gap < 150) warns.push(msg('check.shelvesTight', { name: zn, gap: round(gap) }));
      }
      const runner = z.type === 'drawers' ? { runner: runnerOf(s), drawerD: zoneD, handle: drawerHandleOf(s, z) } : {};
      // фасади шухляд між боковинами / перегородками; накладні замість них ставить core/common/door-layout.js.
      // boxY, boxH — за ними стоїть корпус шухляди
      const fronts =
        z.type === 'drawers'
          ? {
              fronts: Array.from({ length: cnt }, (_, k) => {
                const fy = bottom + gapBottom + (front + between) * k;
                return { x: x + GAP, y: fy, w: w - 2 * GAP, h: front, boxY: fy, boxH: front };
              }),
            }
          : {};
      return Object.assign({}, z, { h, top, bottom, cnt, shelfBelow, front, gapBottom }, runner, fronts);
    });
    const out = { i, x, w, zones, hinge: c.hinge, doorCount: c.doorCount };
    x += w + T;
    if (i + 1 === k) {
      // стикова боковина цієї секції, площина стику й боковина наступної
      seam = { k, x };
      Object.assign(out, { seamRight: true });
      x += T;
    }
    if (i === k) Object.assign(out, { seamLeft: true });
    return out;
  });
  return { secs, innerW, secH, seam: /** @type {{ k: number, x: number } | null} */ (seam) };
}

/**
 * Ряди ніжок під секціями (ліві краї): обов'язкові — на LEG_END_INSET від боковин (вузький корпус — ближче),
 * по осях перегородок і по боках стику корпусів, між ними — проміжні (legRows)
 */
export function sectionLegRows(W, secs, /** @type {{ x: number } | null} */ seam = null) {
  const inner = secs
    .slice(0, -1)
    .flatMap(c => (c.seamRight && seam ? seamLegRows(seam.x) : [c.x + c.w + T / 2 - LEG / 2]));
  const inset = legInset(W - 2 * T);
  return legRows([T + inset, ...inner, W - T - LEG - inset]);
}

/**
 * Ряди зон шухляд секції: зони шухляд підряд без полиці між ними — один ряд. [{ top, bottom }], мм:
 * верх (низ полиці чи кришки над рядом) і низ (верх полиці чи дна під ним); opening — звужений проріз за дверима.
 */
export function drawerRuns(c) {
  const runs = [];
  c.zones.forEach((z, j) => {
    if (z.type !== 'drawers') return;
    const prev = c.zones[j - 1];
    if (prev?.type === 'drawers' && !prev.shelfBelow) runs[runs.length - 1].bottom = z.bottom;
    else runs.push({ top: z.top, bottom: z.bottom, ...(z.opening ? { opening: z.opening } : {}) });
  });
  return runs;
}
