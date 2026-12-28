import { t } from '../i18n/index.js';
import { hingeOptions } from './templates.js';

// Налаштування секції (кнопка-шестерня в заголовку картки): сторона петель її одинарних дверей.
// Без одинарних дверей вибирати нічого — поле вимкнене.

/**
 * @param {import('./app.js').App} app
 * @param {{ hinge?: string }} section секція проєкту
 * @param {boolean} single чи є в секції одинарні двері
 * @param {number} i номер секції з нуля
 */
export function openSectionSettings({ openModal, update }, section, single, i) {
  openModal({
    title: t('section.settings', { n: i + 1 }),
    body: `<div class="field-grid field-grid--single">
      <label class="field">${t('section.hinge')}
        <select class="select" data-field="secHinge"${single ? '' : ' disabled'}>${hingeOptions(section.hinge)}</select>
      </label>
    </div>${single ? '' : `<p class="hint">${t('section.hingeSingleOnly')}</p>`}`,
    onSave: body => {
      const select = body.querySelector('[data-field="secHinge"]');
      // вимкнене поле збережену сторону не чіпає: двері можуть знову стати одинарними
      if (select.disabled) return;
      if (select.value) section.hinge = select.value;
      else delete section.hinge;
      update(false);
    },
  });
}
