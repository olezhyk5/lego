import { HINGED_STYLES, DEFAULT_HINGED_STYLE } from '../core/common/doors.js';
import { t } from '../i18n/index.js';

// Тип розпашних дверей у налаштуваннях (шафа, стелаж): видимі чи приховані боковини й кришка

export const hingedStyleField = (current = DEFAULT_HINGED_STYLE) => {
  const options = HINGED_STYLES.map(
    k => `<option value="${k}"${k === current ? ' selected' : ''}>${t('hingedStyle.' + k)}</option>`,
  ).join('');
  return `<label class="field">${t('doorSettings.hingedStyle')}
    <select class="select" data-field="hingedStyle">${options}</select>
  </label>`;
};

/** Пише вибір у проєкт; типовий тип не зберігається */
export function saveHingedStyle(state, body) {
  const style = body.querySelector('[data-field="hingedStyle"]').value;
  if (style === DEFAULT_HINGED_STYLE) delete state.hingedStyle;
  else state.hingedStyle = style;
}
