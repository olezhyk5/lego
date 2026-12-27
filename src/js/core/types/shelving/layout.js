import { T } from '../../../config/constants.js';
import { carcass, plinthZ, rearPlinthFace } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { layoutSections, sectionLegRows } from '../../common/sections.js';
import { legsLowWarning, legsDepthWarning } from '../../common/legs.js';
import { SIDE_FOOT_OUT } from '../../common/side-feet.js';

// Розраховує фактичні розміри секцій і зон + помилки/попередження.
// Корпус — як у шафи (кришка між боковинами, цоколь або ніжки), наповнення на всю глибину D.
export function computeLayout(s) {
  const errs = [],
    warns = [];
  if (s.W < 300 || s.H < 300 || s.D < 200) errs.push(msg('check.tooSmall'));

  const C = carcass(s, SIDE_FOOT_OUT); // боковини на ніжках у торці (core/common/side-feet.js)
  const inD = s.D;
  const y0 = C.bottomY + T,
    yTop = s.H - C.topT,
    Hin = yTop - y0;
  const { secs, innerW, secH } = layoutSections(s, { y0, secTop: yTop, inD }, errs, warns);
  const legs = C.base === 'legs' && s.plinth > 0 ? sectionLegRows(s.W, secs) : [];
  if (C.base === 'legs') {
    const low = legsLowWarning(s.plinth);
    if (low) warns.push(low);
    const deep = legs.length ? legsDepthWarning(plinthZ(s), rearPlinthFace(s, C)) : null;
    if (deep) warns.push(deep);
  }
  const bounds = { W: s.W, H: s.H, D: s.D };
  return { secs, innerW, Hin, y0, yTop, secH, inD, carcass: C, legs, bounds, errs, warns };
}
