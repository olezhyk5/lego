import { t } from '../i18n/index.js';
import { SHELF_MOUNTS, shelfMount, defaultMount } from '../core/common/removable-shelves.js';

// Налаштування зони «Полиці» (кнопка-шестерня в рядку зони): кріплення кожної полиці.
// Поле зони mounts — знизу вгору; якщо все за замовчуванням, поля немає.

// Рядки згори донизу, як полиці у виробі; номер — знизу
const mountField = (k, mounts) => `<label class="field">${t('shelfMount.shelf', { n: k + 1 })}
    <select class="select" data-field="mount" data-shelf="${k}">${SHELF_MOUNTS.map(
      m => `<option value="${m}"${m === shelfMount(k, mounts) ? ' selected' : ''}>${t('shelfMount.' + m)}</option>`,
    ).join('')}</select>
  </label>`;

/**
 * Поля кріплень у попапі зони (ui/zone-settings.js)
 * @param {{ count?: number, mounts?: string[] }} zone зона проєкту
 * @returns {import('./zone-settings.js').ZoneFields}
 */
export function shelvesFields(zone) {
  const count = zone.count || 1;
  const rows = Array.from({ length: count }, (_, i) => mountField(count - 1 - i, zone.mounts)).join('');
  return {
    body: `<div class="field-grid field-grid--single">${rows}</div>
      <p class="hint">${t('shelfMount.hint')}</p>`,
    save: body => {
      const mounts = [];
      body.querySelectorAll('[data-shelf]').forEach(el => (mounts[+el.dataset.shelf] = el.value));
      if (mounts.every((m, k) => m === defaultMount(k))) delete zone.mounts;
      else zone.mounts = mounts;
    },
  };
}

/**
 * Окремий попап кріплень — для зон без дверей зони (пенал кухні)
 * @param {import('./app.js').App} app
 * @param {{ count?: number, mounts?: string[] }} zone зона проєкту
 */
export function openShelvesSettings({ openModal, update }, zone) {
  const fields = shelvesFields(zone);
  openModal({
    title: t('zone.shelvesSettings'),
    body: fields.body,
    onSave: body => {
      fields.save(body);
      // структура сайдбару не змінюється; update перераховує звіт і 3D та зберігає проєкт
      update(false);
    },
  });
}
