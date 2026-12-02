import { T, GAP } from '../../../config/constants.js';
import { isAuto, round } from '../../../utils/helpers.js';
import { carcass } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { drawerWarnings, drawerDepth } from '../../common/drawers.js';
import { LEG, legRows, legsLowWarning } from '../../common/legs.js';
import { SIDE_FOOT_OUT } from '../../common/side-feet.js';
import { SLIDING_RECESS } from './constants.js';
import { pulloutRodWarnings } from './pullout-rod.js';
import { topZoneOf, topZoneWarnings } from './top-zone.js';

// Висота фасаду шухляди в зоні h: edges — зазори зверху й знизу зони разом, між фасадами — GAP
export function drawerFront(h, cnt, edges = 2 * GAP) {
  return (h - edges - (cnt - 1) * GAP) / cnt;
}

// Чи стоїть плита під зоною j: між двома зонами шухляд її немає — фасади йдуть суцільним рядом
export function hasShelfBelow(zones, j) {
  return j < zones.length - 1 && !(zones[j].type === 'drawers' && zones[j + 1].type === 'drawers');
}

// Розраховує фактичні розміри секцій і зон + помилки/попередження.
export function computeLayout(s) {
  const errs = [],
    warns = [];
  const n = s.sections.length;
  if (s.W < 300 || s.H < 300 || s.D < 200) errs.push(msg('check.tooSmall'));
  const innerW = s.W - 2 * T - Math.max(0, n - 1) * T;
  let fW = 0,
    aW = 0;
  s.sections.forEach(c => (isAuto(c.width) ? aW++ : (fW += +c.width || 0)));
  const autoW = aW ? (innerW - fW) / aW : 0;
  if (aW && autoW < 100) errs.push(msg('check.widthsOverflow', { auto: round(autoW) }));
  if (!aW && Math.abs(fW - innerW) > 1)
    errs.push(msg('check.widthsMismatch', { sum: round(fW), avail: round(innerW) }));

  const C = carcass(s, SIDE_FOOT_OUT); // боковини на ніжках у торці (core/common/side-feet.js)
  // глибина наповнення від задньої площини корпусу; корпус завжди на всю глибину D
  const inD = s.D - (s.doors === 'sliding' ? SLIDING_RECESS : 0);
  const y0 = C.bottomY + T,
    yTop = s.H - C.topT,
    Hin = yTop - y0;
  const topZone = topZoneOf(s, yTop);
  if (topZone) warns.push(...topZoneWarnings(topZone, { double: C.double, sections: n }));
  // верх і висота секцій (і перегородок): до кришки або до полиці спільної верхньої зони
  const secTop = topZone ? topZone.bottom - T : yTop;
  const secH = secTop - y0;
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
      const gapTop = j > 0 && !hasShelfBelow(c.zones, j - 1) ? GAP / 2 : GAP;
      const gapBottom = j < c.zones.length - 1 && !shelfBelow ? GAP / 2 : GAP;
      const front = z.type === 'drawers' ? drawerFront(h, cnt, gapTop + gapBottom) : 0;
      if ((z.type === 'rod' || z.type === 'pulloutRod') && h < 900)
        warns.push(msg('check.rodLow', { name: zn, h: round(h) }));
      if (z.type === 'rod' && w > 1000) warns.push(msg('check.rodLong', { name: zn, w: round(w) }));
      if (z.type === 'pulloutRod') warns.push(...pulloutRodWarnings({ name: zn, w, inD }));
      if (z.type === 'drawers') {
        if (front < 100) warns.push(msg('check.drawerSmall', { name: zn, h: round(front) }));
        if (front > 350) warns.push(msg('check.drawerLarge', { name: zn, h: round(front) }));
        if (top > 1300) warns.push(msg('check.drawersHigh', { name: zn, top: round(top) }));
        warns.push(...drawerWarnings({ name: zn, frontW: w - 2 * GAP, depth: drawerDepth(inD) }));
      }
      if (z.type === 'shelves') {
        const gap = (h - cnt * T) / (cnt + 1);
        if (gap < 150) warns.push(msg('check.shelvesTight', { name: zn, gap: round(gap) }));
      }
      return Object.assign({}, z, { h, top, bottom, cnt, shelfBelow, front, gapBottom });
    });
    const out = { i, x, w, zones };
    x += w + T;
    return out;
  });
  const legs = C.base === 'legs' && s.plinth > 0 ? legRowsOf(s, secs) : [];
  if (C.base === 'legs') {
    const low = legsLowWarning(s.plinth);
    if (low) warns.push(low);
  }
  const bounds = { W: s.W, H: s.H, D: s.D };
  return { secs, innerW, Hin, y0, yTop, secH, topZone, inD, carcass: C, legs, bounds, errs, warns };
}

// Ряди ніжок (ліві краї): обов'язкові — впритул до боковин (ті йдуть до підлоги) і по осях перегородок,
// між ними — проміжні (legRows)
function legRowsOf(s, secs) {
  const dividers = secs.slice(0, -1).map(c => c.x + c.w + T / 2 - LEG / 2);
  return legRows([T, ...dividers, s.W - T - LEG]);
}
