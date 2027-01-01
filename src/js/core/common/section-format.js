import { normalizeMounts } from './removable-shelves.js';
import { ZONE_DOORS, HINGE_SIDES, DOOR_COUNTS } from './doors.js';
import { DRAWER_HANDLES } from './drawer-handles.js';

// Перевірка й нормалізація поля проєкту sections (формат — скіл project-format)

// Межі формату навмисно широкі: це перевірка формату, а не конструкції (її робить check.* у layout)
const MAX_MM = 10000;
const MAX_ITEMS = 30; // секцій, зон у секції
const MAX_COUNT = 20; // полиць / шухляд у зоні

const field = (name, params) => ({ key: `validate.field.${name}`, params });

/** @param {import('../validate.js').Checker} check */
function normalizeZone(z, i, j, check, { zoneTypes, countable, extraFields }) {
  const path = ['sections', i, 'zones', j];
  const p = { n: i + 1, z: j + 1 };
  if (!check.object(z, path, field('zone', p))) return null;
  const out = {};
  if (check.oneOf(z.type, zoneTypes, [...path, 'type'], field('zoneType', p))) out.type = z.type;
  if (check.autoOrNumber(z.height, [...path, 'height'], field('zoneHeight', p), 1, MAX_MM)) out.height = z.height;
  if (countable.includes(z.type)) {
    if (check.integer(z.count, [...path, 'count'], field('zoneCount', p), 1, MAX_COUNT)) out.count = z.count;
  } else if (Number.isInteger(z.count) && z.count >= 1 && z.count <= MAX_COUNT) {
    // у зоні без кількості поле не перевіряємо: UI зберігає його, щоб не губити при зміні типу
    out.count = z.count;
  }
  // кріплення полиць, як і кількість, лишається при зміні виду зони
  const mounts = normalizeMounts(z.mounts, [...path, 'mounts'], check, field('zoneMounts', p), MAX_COUNT);
  if (mounts) out.mounts = mounts;
  // накладний фасад зони шухляд так само не губиться при зміні виду
  if (z.overlay !== undefined && check.boolean(z.overlay, [...path, 'overlay'], field('zoneOverlay', p)))
    out.overlay = z.overlay;
  // ручки шухляд зони замість налаштувань проєкту; теж не губляться при зміні виду
  if (z.handle !== undefined && check.oneOf(z.handle, DRAWER_HANDLES, [...path, 'handle'], field('zoneHandle', p)))
    out.handle = z.handle;
  // двері зони, як і кріплення, лишаються при зміні її виду
  if (z.door !== undefined && check.oneOf(z.door, ZONE_DOORS, [...path, 'door'], field('zoneDoor', p)))
    out.door = z.door;
  extraFields?.(z, out, path, p, check);
  return out;
}

/** @param {import('../validate.js').Checker} check */
function normalizeSection(c, i, check, kinds) {
  const path = ['sections', i];
  const p = { n: i + 1 };
  if (!check.object(c, path, field('section', p))) return null;
  const out = {};
  if (check.autoOrNumber(c.width, [...path, 'width'], field('sectionWidth', p), 1, MAX_MM)) out.width = c.width;
  if (c.hinge !== undefined && check.oneOf(c.hinge, HINGE_SIDES, [...path, 'hinge'], field('sectionHinge', p)))
    out.hinge = c.hinge;
  const countField = field('sectionDoorCount', p);
  if (c.doorCount !== undefined && check.oneOf(c.doorCount, DOOR_COUNTS, [...path, 'doorCount'], countField))
    out.doorCount = c.doorCount;
  if (check.array(c.zones, [...path, 'zones'], field('zones', p), 1, MAX_ITEMS))
    out.zones = c.zones.map((z, j) => normalizeZone(z, i, j, check, kinds));
  return out;
}

/**
 * Поле sections: перевірка + нормалізація (невідомі поля відкидаються). undefined — поле з помилкою.
 * @param {any} sections
 * @param {import('../validate.js').Checker} check
 * @param {{ zoneTypes: string[], countable: string[], extraFields?: Function }} kinds види зон типу і ті, що мають
 *   кількість; extraFields(zone, out, path, params, check) — власні поля зони типу
 */
export function normalizeSections(sections, check, kinds) {
  if (!check.array(sections, ['sections'], field('sections'), 1, MAX_ITEMS)) return undefined;
  return sections.map((c, i) => normalizeSection(c, i, check, kinds));
}
