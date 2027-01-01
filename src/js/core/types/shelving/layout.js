import { T, GAP } from '../../../config/constants.js';
import { carcass, plinthZ, rearPlinthFace } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { fitInnerDrawers } from '../../common/inner-drawers.js';
import { hingedDoors } from '../../common/door-layout.js';
import { doorMode, HINGED_RECESS, OVERLAY_REVEAL, DEFAULT_HINGED_STYLE } from '../../common/doors.js';
import { layoutSections, sectionLegRows } from '../../common/sections.js';
import { isSplit, splitProject } from '../../common/split.js';
import { legsLowWarning, legsDepthWarning } from '../../common/legs.js';
import { SIDE_FOOT_OUT } from '../../common/side-feet.js';

// Розраховує фактичні розміри секцій і зон + помилки/попередження.
// Корпус — як у шафи (кришка між боковинами, цоколь або ніжки), наповнення на всю глибину D; з дверима
// на зонах воно відступає, як у шафи.
export function computeLayout(s) {
  const errs = [],
    warns = [];
  if (s.W < 300 || s.H < 300 || s.D < 200) errs.push(msg('check.tooSmall'));

  const mode = doorMode(s);
  const framed = mode !== null && (s.hingedStyle ?? DEFAULT_HINGED_STYLE) === 'visible';
  const base = splitProject(s, warns); // ширший за лист — на ніжках
  // за прихованими боковинами двері стоять перед корпусом: він мілкіший, а разом із дверима — глибина D
  const shell = mode && !framed ? { ...base, D: s.D - HINGED_RECESS } : base;
  // боковини на ніжках у торці (core/common/side-feet.js)
  const C = carcass(shell, SIDE_FOOT_OUT, framed ? HINGED_RECESS : 0);
  const inD = mode ? s.D - HINGED_RECESS : s.D;
  const y0 = C.bottomY + T,
    yTop = s.H - C.topT,
    Hin = yTop - y0;
  // накладні фасади шухляд — у площині D, вкладні — біля переднього краю боковин
  const fronts = { drawerD: s.D, insetD: shell.D, overlayAll: mode === 'all' };
  const opts = { y0, secTop: yTop, inD, ...fronts, split: isSplit(s) };
  const { secs, innerW, secH, seam } = layoutSections(s, opts, errs, warns);
  if (seam) C.seam = seam.x;
  const legs = C.base === 'legs' && shell.plinth > 0 ? sectionLegRows(s.W, secs, seam) : [];
  if (C.base === 'legs') {
    const low = legsLowWarning(shell.plinth);
    if (low) warns.push(low);
    const deep = legs.length ? legsDepthWarning(plinthZ(shell), rearPlinthFace(shell, C)) : null;
    if (deep) warns.push(deep);
  }
  const doors = mode
    ? hingedDoors(
        secs,
        {
          W: s.W,
          bottomY: C.bottomY,
          topY: framed ? s.H - C.topT - GAP : s.H - OVERLAY_REVEAL,
          framed,
          inD,
          sideFront: shell.D,
          mode,
          seam: seam?.x,
        },
        warns,
      )
    : [];
  if (mode === 'zones') fitInnerDrawers(s, secs, doors, warns);
  const bounds = { W: s.W, H: s.H, D: s.D };
  return { shell, doors, secs, innerW, Hin, y0, yTop, secH, inD, carcass: C, legs, seam, bounds, errs, warns };
}
