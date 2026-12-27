import { parseProject } from '../core/store.js';
import { presetTypes } from '../core/presets.js';

// Публічні методи й події екземпляра для сайту, що вбудовує конфігуратор (кошик, збереження, товар).
// Дані — лише ключі й числа, без перекладених текстів; назовні віддаються копії, а не внутрішній стан.

/**
 * Помилка — повідомлення {key, params}, як у core/.
 * @typedef {{ ok: true } | { ok: false, errors: import('../core/types.js').Msg[] }} LoadResult
 */

const copy = v => JSON.parse(JSON.stringify(v));

/**
 * Звіт без тексту: специфікація, підсумки, перевірки.
 * @param {ReturnType<typeof import('../core/export.js').projectReport>} R
 */
export const reportData = R =>
  copy({
    type: R.type.id,
    errors: R.errs,
    warnings: R.warns,
    panels: R.P.panels,
    items: R.P.items,
    sheets: R.sheets,
    edges: R.edges,
    cut: R.cut,
    summary: R.summary,
    describe: R.describe,
  });

/**
 * Сирий проєкт (об'єкт або JSON-рядок, напр. збережена конфігурація товару) → перевірений проєкт
 * дозволеного екземпляру типу або помилки.
 * @param {unknown} raw
 * @param {string[]} presets дозволені пресети екземпляра
 */
export function acceptProject(raw, presets) {
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, errors: [{ key: 'file.notProject' }] };
    }
  }
  const res = parseProject(data);
  if (!res.ok) return res;
  const { type } = res.project;
  if (!presetTypes(presets).includes(type))
    return { ok: false, errors: [{ key: 'file.typeNotAllowed', params: { type: { key: `type.${type}` } } }] };
  return res;
}

/**
 * Мініатюра для кошика: PNG поточного виду з розмірними лініями. width — ширина в px (висота за пропорцією);
 * без width — розмір в'юпорта. Без WebGL — null.
 * @param {any} viewer
 * @param {{ showDims: boolean }} store
 * @param {{ width?: number }} [options]
 * @returns {Promise<Blob | null>}
 */
export function thumbnail(viewer, store, { width } = {}) {
  if (!viewer) return Promise.resolve(null);
  return new Promise(resolve => {
    viewer.setDimsVisible(true);
    viewer.toBlob(async blob => {
      viewer.setDimsVisible(store.showDims);
      if (!blob || !width) return resolve(blob);
      const img = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width);
      canvas.height = Math.round((img.height * width) / img.width);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      canvas.toBlob(resolve, 'image/png');
    });
  });
}

/**
 * Підписки на події екземпляра. 'change' — після кожної зміни проєкту (форма, пресет, файл, налаштування,
 * loadProject) з { project, report } (копії, без тексту).
 */
export function createEvents() {
  /** @type {Map<string, Set<Function>>} */
  const handlers = new Map();
  return {
    /**
     * @param {'change'} event
     * @param {(data: any) => void} handler
     * @returns {() => void} відписка
     */
    on(event, handler) {
      if (event !== 'change') throw new Error(`lego: невідома подія «${event}»`);
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
      return () => handlers.get(event)?.delete(handler);
    },
    has: event => !!handlers.get(event)?.size,
    emit(event, data) {
      handlers.get(event)?.forEach(h => {
        try {
          h(data);
        } catch (e) {
          console.error(e); // помилка в обробнику сайту не ламає конфігуратор
        }
      });
    },
    clear: () => handlers.clear(),
  };
}
