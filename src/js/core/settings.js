import { EDGES, MATERIALS, DEFAULT_MATERIAL } from '../config/materials.js';
import { deepEqual } from '../utils/helpers.js';

// Налаштування проєкту (поле settings, спільне для всіх типів): впливають на специфікацію, а згодом і на ціну.
// Поки лише кромка: товщина на видимих і невидимих торцях ДСП, мм; 0 — без кромки.
// Немає поля (або частини) → значення за замовчуванням, тобто як без налаштувань.

/**
 * @typedef {{ edges: { visible: number, hidden: number } }} Settings
 */

// Товщини на вибір: без кромки + товщини з EDGES, за зростанням
export const EDGE_THICKNESSES = [0, ...Object.values(EDGES).map(e => e.t)].sort((a, b) => a - b);

/** @type {Settings} */
export const DEFAULT_SETTINGS = {
  edges: { visible: EDGES[MATERIALS[DEFAULT_MATERIAL].edge].t, hidden: 0 },
};

/**
 * Налаштування проєкту з підставленими значеннями за замовчуванням.
 * @param {import('./types.js').Project} s
 * @returns {Settings}
 */
export const settingsOf = s => ({ edges: { ...DEFAULT_SETTINGS.edges, ...s.settings?.edges } });

/**
 * Що записати в поле settings проєкту: undefined, якщо все за замовчуванням (поля тоді немає,
 * і проєкт без змін налаштувань зберігається так само, як до їх появи).
 * @param {Settings} settings
 * @returns {Settings | undefined}
 */
export const compactSettings = settings => (deepEqual(settings, DEFAULT_SETTINGS) ? undefined : settings);

/**
 * Перевірка й нормалізація поля settings (без невідомих полів). Помилки — у check.
 * @param {any} v
 * @param {import('./validate.js').Checker} check
 * @returns {Partial<Settings>}
 */
export function normalizeSettings(v, check) {
  const path = ['settings'];
  if (!check.object(v, path, { key: 'validate.field.settings' })) return {};
  if (!('edges' in v)) return {};
  const e = v.edges;
  if (!check.object(e, [...path, 'edges'], { key: 'validate.field.settingsEdges' })) return {};
  const visible = check.oneOf(e.visible, EDGE_THICKNESSES, [...path, 'edges', 'visible'], {
    key: 'validate.field.edgeVisible',
  });
  const hidden = check.oneOf(e.hidden, EDGE_THICKNESSES, [...path, 'edges', 'hidden'], {
    key: 'validate.field.edgeHidden',
  });
  return visible && hidden ? { edges: { visible: e.visible, hidden: e.hidden } } : {};
}
