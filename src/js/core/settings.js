import { EDGES, MATERIALS, DEFAULT_MATERIAL } from '../config/materials.js';
import { deepEqual } from '../utils/helpers.js';
import { BACK_COLORS } from './common/back.js';
import { RUNNERS, DEFAULT_RUNNER } from './common/runners.js';
import { FRONT_COLORS, DEFAULT_FRONT_COLOR } from './common/drawer-fronts.js';
import { OPENINGS, DEFAULT_OPENING } from './common/opening.js';
import { DRAWER_HANDLES, DEFAULT_DRAWER_HANDLE } from './common/drawer-handles.js';

// Налаштування проєкту (поле settings, спільне для всіх типів): впливають на специфікацію, а згодом і на ціну.
// edges — товщина кромки на видимих і невидимих торцях ДСП, мм; 0 — без кромки.
// back — задня стінка: enabled — чи є вона, color — колір (BACK_COLORS); застосовує core/common/back.js.
// sides — чи видима ліва й права боковина виробу (left, right): до невидимої стики кріпляться конфірматами
// замість мініфіксів (core/common/joints.js; боковину позначає тип — GeometryBox.outer).
// drawers — шухляди: runner — модель направляючих (RUNNERS); застосовує core/common/runners.js;
// front — колір фасадів (FRONT_COLORS); застосовує core/common/drawer-fronts.js; handle — ручки шухляд
// (DRAWER_HANDLES, core/common/drawer-handles.js).
// opening — спосіб відкривання дверей: type — ручки чи push-to-open (OPENINGS, core/common/opening.js).
// Немає поля (або розділу) → значення за замовчуванням, тобто як без налаштувань.

/**
 * @typedef {{ edges: { visible: number, hidden: number }, back: import('./common/back.js').BackSettings, sides: { left: boolean, right: boolean }, drawers: { runner: string, front: string, handle: string }, opening: { type: string } }} Settings
 */

// Товщини на вибір: без кромки + товщини з EDGES, за зростанням
export const EDGE_THICKNESSES = [0, ...Object.values(EDGES).map(e => e.t)].sort((a, b) => a - b);

/** @type {Settings} */
export const DEFAULT_SETTINGS = {
  edges: { visible: EDGES[MATERIALS[DEFAULT_MATERIAL].edge].t, hidden: 0 },
  back: { enabled: true, color: 'white' },
  sides: { left: true, right: true },
  drawers: { runner: DEFAULT_RUNNER, front: DEFAULT_FRONT_COLOR, handle: DEFAULT_DRAWER_HANDLE },
  opening: { type: DEFAULT_OPENING },
};

/**
 * Налаштування проєкту з підставленими значеннями за замовчуванням.
 * @param {import('./types.js').Project} s
 * @returns {Settings}
 */
export const settingsOf = s => ({
  edges: { ...DEFAULT_SETTINGS.edges, ...s.settings?.edges },
  back: { ...DEFAULT_SETTINGS.back, ...s.settings?.back },
  sides: { ...DEFAULT_SETTINGS.sides, ...s.settings?.sides },
  drawers: { ...DEFAULT_SETTINGS.drawers, ...s.settings?.drawers },
  opening: { ...DEFAULT_SETTINGS.opening, ...s.settings?.opening },
});

/**
 * Що записати в поле settings проєкту: undefined, якщо все за замовчуванням (поля тоді немає,
 * і проєкт без змін налаштувань зберігається так само, як до їх появи).
 * @param {Settings} settings
 * @returns {Settings | undefined}
 */
export function compactSettings(settings) {
  if (deepEqual(settings, DEFAULT_SETTINGS)) return undefined;
  // ручки шухляд за замовчуванням не записуються: проєкти, де їх не чіпали, зберігаються як раніше
  const { handle, ...drawers } = settings.drawers;
  return handle === DEFAULT_DRAWER_HANDLE ? { ...settings, drawers: /** @type {any} */ (drawers) } : settings;
}

// Розділ edges: { visible, hidden } або null, якщо з помилкою
function normalizeEdges(e, path, check) {
  if (!check.object(e, path, { key: 'validate.field.settingsEdges' })) return null;
  const visible = check.oneOf(e.visible, EDGE_THICKNESSES, [...path, 'visible'], { key: 'validate.field.edgeVisible' });
  const hidden = check.oneOf(e.hidden, EDGE_THICKNESSES, [...path, 'hidden'], { key: 'validate.field.edgeHidden' });
  return visible && hidden ? { visible: e.visible, hidden: e.hidden } : null;
}

// Розділ back: { enabled, color } або null, якщо з помилкою
function normalizeBack(b, path, check) {
  if (!check.object(b, path, { key: 'validate.field.settingsBack' })) return null;
  const enabled = check.boolean(b.enabled, [...path, 'enabled'], { key: 'validate.field.backEnabled' });
  const color = check.oneOf(b.color, BACK_COLORS, [...path, 'color'], { key: 'validate.field.backColor' });
  return enabled && color ? { enabled: b.enabled, color: b.color } : null;
}

// Розділ sides: { left, right } або null, якщо з помилкою
function normalizeSides(v, path, check) {
  if (!check.object(v, path, { key: 'validate.field.settingsSides' })) return null;
  const left = check.boolean(v.left, [...path, 'left'], { key: 'validate.field.sideLeft' });
  const right = check.boolean(v.right, [...path, 'right'], { key: 'validate.field.sideRight' });
  return left && right ? { left: v.left, right: v.right } : null;
}

// Прибрані моделі напрямних у старих проєктах читаються як заміна
const REPLACED_RUNNERS = { modernSlide3d: 'quadroV6', blum560f: 'quadroV6' };

// Розділ drawers: { runner, front?, handle? } або null, якщо з помилкою; front і handle з'явилися пізніше,
// тож необов'язкові
function normalizeDrawers(v, path, check) {
  if (!check.object(v, path, { key: 'validate.field.settingsDrawers' })) return null;
  const value = REPLACED_RUNNERS[v.runner] ?? v.runner;
  const runner = check.oneOf(value, RUNNERS, [...path, 'runner'], { key: 'validate.field.runner' });
  const hasFront = 'front' in v;
  const front =
    !hasFront || check.oneOf(v.front, FRONT_COLORS, [...path, 'front'], { key: 'validate.field.frontColor' });
  const hasHandle = 'handle' in v;
  const handle =
    !hasHandle || check.oneOf(v.handle, DRAWER_HANDLES, [...path, 'handle'], { key: 'validate.field.drawerHandle' });
  if (!runner || !front || !handle) return null;
  return { runner: value, ...(hasFront ? { front: v.front } : {}), ...(hasHandle ? { handle: v.handle } : {}) };
}

// Розділ opening: { type } або null, якщо з помилкою
function normalizeOpening(v, path, check) {
  if (!check.object(v, path, { key: 'validate.field.settingsOpening' })) return null;
  const type = check.oneOf(v.type, OPENINGS, [...path, 'type'], { key: 'validate.field.openingType' });
  return type ? { type: v.type } : null;
}

const SECTION_NORMALIZERS = {
  edges: normalizeEdges,
  back: normalizeBack,
  sides: normalizeSides,
  drawers: normalizeDrawers,
  opening: normalizeOpening,
};

/**
 * Перевірка й нормалізація поля settings (без невідомих полів). Помилки — у check.
 * @param {any} v
 * @param {import('./validate.js').Checker} check
 * @returns {Partial<Settings>}
 */
export function normalizeSettings(v, check) {
  const path = ['settings'];
  if (!check.object(v, path, { key: 'validate.field.settings' })) return {};
  /** @type {Partial<Settings>} */
  const out = {};
  Object.entries(SECTION_NORMALIZERS).forEach(([k, normalize]) => {
    if (!(k in v)) return;
    const section = normalize(v[k], [...path, k], check);
    if (section) out[k] = section;
  });
  return out;
}
