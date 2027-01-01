import { TOP_MOUNTS, TOP_OVERHANG_SIDES, CARCASS_BASES } from '../../../config/constants.js';
import { ZONE_TYPES, COUNTABLE_ZONES, DOOR_TYPES, HINGED_STYLES } from './constants.js';
import { runValidation, isPlainObject } from '../../validate.js';
import { normalizeSections } from '../../common/section-format.js';
import { ROD_COLORS } from './rod.js';
import { HINGE_SIDES, DOOR_COUNTS } from '../../common/doors.js';

// Межі навмисно широкі: це перевірка формату, а не конструкції (її робить check.* у layout)
const MAX_MM = 10000;
const MAX_SMALL_MM = 1000; // цоколь, виступи кришки

const field = (name, params) => ({ key: `validate.field.${name}`, params });

// Колір штанги, як і кількість, лишається при зміні виду зони
function rodFields(z, out, path, p, check) {
  const f = field('zoneRodColor', p);
  if (z.rodColor !== undefined && check.oneOf(z.rodColor, ROD_COLORS, [...path, 'rodColor'], f))
    out.rodColor = z.rodColor;
}

/** @param {import('../../validate.js').Checker} check */
function normalizeTop(top, check) {
  if (!check.object(top, ['top'], field('top'))) return undefined;
  const out = {};
  if (top.mount !== undefined && check.oneOf(top.mount, TOP_MOUNTS, ['top', 'mount'], field('topMount')))
    out.mount = top.mount;
  if (top.double !== undefined && check.boolean(top.double, ['top', 'double'], field('topDouble')))
    out.double = top.double;
  if (top.overhang !== undefined && check.object(top.overhang, ['top', 'overhang'], field('topOverhang'))) {
    out.overhang = {};
    TOP_OVERHANG_SIDES.forEach(side => {
      const v = top.overhang[side];
      const f = field('topOverhangSide', { side: { key: `topOverhang.${side}` } });
      if (v !== undefined && check.number(v, ['top', 'overhang', side], f, 0, MAX_SMALL_MM)) out.overhang[side] = v;
    });
  }
  return out;
}

/**
 * Поля шафи: перевірка + нормалізація (невідомі поля відкидаються).
 * @param {any} s
 * @param {import('../../validate.js').Checker} check
 */
export function normalizeWardrobe(s, check) {
  const out = {};
  for (const k of ['W', 'H', 'D']) if (check.number(s[k], [k], field(k), 1, MAX_MM)) out[k] = s[k];
  if (check.number(s.plinth, ['plinth'], field('plinth'), 0, MAX_SMALL_MM)) out.plinth = s.plinth;
  if (
    s.plinthSetback !== undefined &&
    check.number(s.plinthSetback, ['plinthSetback'], field('plinthSetback'), 0, MAX_SMALL_MM)
  )
    out.plinthSetback = s.plinthSetback;
  if (s.base !== undefined && check.oneOf(s.base, CARCASS_BASES, ['base'], field('base'))) out.base = s.base;
  if (s.top !== undefined && isPlainObject(s.top)) out.top = normalizeTop(s.top, check);
  else if (s.top !== undefined) check.object(s.top, ['top'], field('top'));
  if (s.doors !== undefined && check.oneOf(s.doors, DOOR_TYPES, ['doors'], field('doors'))) out.doors = s.doors;
  if (s.hingedStyle !== undefined && check.oneOf(s.hingedStyle, HINGED_STYLES, ['hingedStyle'], field('hingedStyle')))
    out.hingedStyle = s.hingedStyle;
  if (s.topZone !== undefined && check.object(s.topZone, ['topZone'], field('topZone'))) {
    const { height } = s.topZone;
    if (check.number(height, ['topZone', 'height'], field('topZoneHeight'), 1, MAX_MM)) out.topZone = { height };
    const { door } = s.topZone;
    if (door !== undefined && check.boolean(door, ['topZone', 'door'], field('topZoneDoor')) && out.topZone)
      out.topZone.door = door;
    const { hinge } = s.topZone;
    const hingeField = field('topZoneHinge');
    if (hinge !== undefined && check.oneOf(hinge, HINGE_SIDES, ['topZone', 'hinge'], hingeField) && out.topZone)
      out.topZone.hinge = hinge;
    const { doorCount } = s.topZone;
    const countField = field('topZoneDoorCount');
    if (doorCount !== undefined && check.oneOf(doorCount, DOOR_COUNTS, ['topZone', 'doorCount'], countField))
      if (out.topZone) out.topZone.doorCount = doorCount;
  }
  const sections = normalizeSections(s.sections, check, {
    zoneTypes: ZONE_TYPES,
    countable: COUNTABLE_ZONES,
    extraFields: rodFields,
  });
  if (sections) out.sections = sections;
  return out;
}

/** @param {import('../../types.js').Project} project */
export const validateWardrobe = project => runValidation(project, normalizeWardrobe);
