import { T, GAP } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { carcass, plinthZ, rearPlinthFace } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { fitInnerDrawers } from '../../common/inner-drawers.js';
import { hingedDoors } from '../../common/door-layout.js';
import { doorMode, OVERLAY_REVEAL } from '../../common/doors.js';
import { layoutSections, sectionLegRows, drawerFront, hasShelfBelow } from '../../common/sections.js';
import { legsLowWarning, legsDepthWarning } from '../../common/legs.js';
import { SIDE_FOOT_OUT } from '../../common/side-feet.js';
import { SLIDING_RECESS, HINGED_RECESS, DEFAULT_HINGED_STYLE } from './constants.js';
import { pulloutRodWarnings } from './pullout-rod.js';
import { rodLength, ROD_MAX_LEN } from './rod.js';
import { topZoneOf, topZoneWarnings, splitTopZone, topZoneSpans } from './top-zone.js';
import { isSplit, splitProject } from '../../common/split.js';

// drawerFront і hasShelfBelow — у core/common/sections.js (реекспорт для тестів і UI)
export { drawerFront, hasShelfBelow };

// Перевірки зон зі штангою (решту видів перевіряє layoutSections)
function rodWarnings({ z, name, h, w, inD }) {
  const out = [];
  if ((z.type === 'rod' || z.type === 'pulloutRod') && h < 900) out.push(msg('check.rodLow', { name, h: round(h) }));
  if (z.type === 'rod' && rodLength(w) > ROD_MAX_LEN) out.push(msg('check.rodLong', { name, w: rodLength(w) }));
  if (z.type === 'pulloutRod') out.push(...pulloutRodWarnings({ name, w, inD }));
  return out;
}

// Розраховує фактичні розміри секцій і зон + помилки/попередження.
export function computeLayout(s) {
  const errs = [],
    warns = [];
  const n = s.sections.length;
  if (s.W < 300 || s.H < 300 || s.D < 200) errs.push(msg('check.tooSmall'));

  const mode = doorMode(s); // двері на весь виріб, на окремі зони або без розпашних
  const hinged = mode !== null;
  const framed = hinged && (s.hingedStyle ?? DEFAULT_HINGED_STYLE) === 'visible';
  const base = splitProject(s, warns); // ширший за лист — на ніжках
  // корпус (боковини, кришка, дно, цоколь, ніжки): за прихованими боковинами двері стоять перед ним,
  // тож він мілкіший, а разом із дверима — глибина D
  const shell = hinged && !framed ? { ...base, D: s.D - HINGED_RECESS } : base;
  // боковини на ніжках у торці (core/common/side-feet.js)
  const C = carcass(shell, SIDE_FOOT_OUT, framed ? HINGED_RECESS : 0);
  // глибина наповнення від задньої площини корпусу
  const recess = s.doors === 'sliding' ? SLIDING_RECESS : hinged ? HINGED_RECESS : 0;
  const inD = s.D - recess;
  // передня площина фасадів шухляд: за розсувними — з наповненням; накладних — D, вкладних — край боковин
  const drawerD = s.doors === 'sliding' ? inD : s.D;
  const insetD = s.doors === 'sliding' ? inD : shell.D;
  const y0 = C.bottomY + T,
    yTop = s.H - C.topT,
    Hin = yTop - y0;
  const topZone = topZoneOf(s, yTop);
  // верх і висота секцій (і перегородок): до кришки або до полиці спільної верхньої зони
  const secTop = topZone ? topZone.bottom - T : yTop;
  const { secs, innerW, secH, seam } = layoutSections(
    s,
    { y0, secTop, inD, drawerD, insetD, overlayAll: mode === 'all', zoneWarnings: rodWarnings, split: isSplit(s) },
    errs,
    warns,
  );
  if (seam) C.seam = seam.x;
  if (topZone) {
    if (seam) splitTopZone(topZone, s.W, seam.x);
    // найширша частина полиці й кількість секцій під нею
    const counts = seam ? [seam.k, n - seam.k] : [n];
    const parts = topZoneSpans(topZone);
    const widest = parts.reduce((m, p, i) => (p.w > parts[m].w ? i : m), 0);
    const { w } = parts[widest];
    warns.push(...topZoneWarnings({ h: topZone.h, w }, { double: C.double, sections: counts[widest] }));
  }
  const legs = C.base === 'legs' && shell.plinth > 0 ? sectionLegRows(s.W, secs, seam) : [];
  if (C.base === 'legs') {
    const low = legsLowWarning(shell.plinth);
    if (low) warns.push(low);
    const deep = legs.length ? legsDepthWarning(plinthZ(shell), rearPlinthFace(shell, C)) : null;
    if (deep) warns.push(deep);
  }
  // двері під кришкою, що виступає вперед, і всередині боковин — нижче за неї
  const under = framed || C.overhang.front > 0;
  const doors = hinged
    ? hingedDoors(
        secs,
        {
          W: s.W,
          bottomY: C.bottomY,
          topY: under ? s.H - C.topT - GAP : s.H - OVERLAY_REVEAL,
          framed,
          inD,
          sideFront: shell.D,
          mode,
          seam: seam?.x,
          topZone,
          topDoor: Boolean(s.topZone?.door),
          topHinge: s.topZone?.hinge,
          topCount: s.topZone?.doorCount,
        },
        warns,
      )
    : [];
  if (mode === 'zones') fitInnerDrawers(s, secs, doors, warns);
  const bounds = { W: s.W, H: s.H, D: s.D };
  return {
    shell,
    doors,
    secs,
    innerW,
    Hin,
    y0,
    yTop,
    secH,
    topZone,
    inD,
    carcass: C,
    legs,
    seam,
    bounds,
    errs,
    warns,
  };
}
