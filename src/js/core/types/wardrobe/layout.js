import { T } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { carcass } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { layoutSections, sectionLegRows, drawerFront, hasShelfBelow } from '../../common/sections.js';
import { legsLowWarning } from '../../common/legs.js';
import { SIDE_FOOT_OUT } from '../../common/side-feet.js';
import { SLIDING_RECESS } from './constants.js';
import { pulloutRodWarnings } from './pullout-rod.js';
import { rodLength, ROD_MAX_LEN } from './rod.js';
import { topZoneOf, topZoneWarnings } from './top-zone.js';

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
  const { secs, innerW, secH } = layoutSections(s, { y0, secTop, inD, zoneWarnings: rodWarnings }, errs, warns);
  const legs = C.base === 'legs' && s.plinth > 0 ? sectionLegRows(s.W, secs) : [];
  if (C.base === 'legs') {
    const low = legsLowWarning(s.plinth);
    if (low) warns.push(low);
  }
  const bounds = { W: s.W, H: s.H, D: s.D };
  return { secs, innerW, Hin, y0, yTop, secH, topZone, inD, carcass: C, legs, bounds, errs, warns };
}
