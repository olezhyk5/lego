import { CARCASS_BASES } from '../../../config/constants.js';
import { runValidation } from '../../validate.js';
import { normalizeSections } from '../../common/section-format.js';
import { HINGED_STYLES } from '../../common/doors.js';
import { ZONE_TYPES, COUNTABLE_ZONES } from './constants.js';

// Межі навмисно широкі: це перевірка формату, а не конструкції (її робить check.* у layout)
const MAX_MM = 10000;
const MAX_SMALL_MM = 1000; // цоколь

const field = name => ({ key: `validate.field.${name}` });

/**
 * Поля стелажа: перевірка + нормалізація (невідомі поля відкидаються).
 * @param {any} s
 * @param {import('../../validate.js').Checker} check
 */
export function normalizeShelving(s, check) {
  const out = {};
  for (const k of ['W', 'H', 'D']) if (check.number(s[k], [k], field(k), 1, MAX_MM)) out[k] = s[k];
  if (check.number(s.plinth, ['plinth'], field('plinth'), 0, MAX_SMALL_MM)) out.plinth = s.plinth;
  if (
    s.plinthSetback !== undefined &&
    check.number(s.plinthSetback, ['plinthSetback'], field('plinthSetback'), 0, MAX_SMALL_MM)
  )
    out.plinthSetback = s.plinthSetback;
  if (s.base !== undefined && check.oneOf(s.base, CARCASS_BASES, ['base'], field('base'))) out.base = s.base;
  if (s.hingedStyle !== undefined && check.oneOf(s.hingedStyle, HINGED_STYLES, ['hingedStyle'], field('hingedStyle')))
    out.hingedStyle = s.hingedStyle;
  const sections = normalizeSections(s.sections, check, { zoneTypes: ZONE_TYPES, countable: COUNTABLE_ZONES });
  if (sections) out.sections = sections;
  return out;
}

/** @param {import('../../types.js').Project} project */
export const validateShelving = project => runValidation(project, normalizeShelving);
