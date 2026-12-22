import { t } from '../../../i18n/index.js';
import { capitalize } from '../../../utils/helpers.js';
import { ROD_COLORS, DEFAULT_ROD_COLOR } from '../../../core/types/wardrobe/rod.js';

// Попап налаштувань зон «Штанга» й «Торцева штанга» (кнопка-шестерня в рядку зони): колір штанги.
// Колір за замовчуванням у зону не записується.

const colorOption = (color, current) =>
  `<option value="${color}"${color === current ? ' selected' : ''}>${capitalize(t('color.' + color))}</option>`;

/**
 * @param {import('../../app.js').App} app
 * @param {{ rodColor?: string }} zone зона проєкту
 */
export function openRodSettings({ openModal, update }, zone) {
  const current = zone.rodColor ?? DEFAULT_ROD_COLOR;
  openModal({
    title: t('zone.rodSettings'),
    body: `<div class="field-grid field-grid--single">
      <label class="field">${t('zone.rodColor')}
        <select class="select" data-field="rodColor">${ROD_COLORS.map(c => colorOption(c, current)).join('')}</select>
      </label>
    </div>`,
    onSave: body => {
      const color = body.querySelector('[data-field="rodColor"]').value;
      if (color === DEFAULT_ROD_COLOR) delete zone.rodColor;
      else zone.rodColor = color;
      // структура сайдбару не змінюється; update перераховує звіт і 3D та зберігає проєкт
      update(false);
    },
  });
}
