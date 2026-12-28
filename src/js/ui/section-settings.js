import { t } from '../i18n/index.js';
import { hingeOptions, doorCountOptions } from './templates.js';

// Налаштування секції (кнопка-шестерня в заголовку картки): кількість її розпашних дверей і сторона петель
// одинарних. Без дверей (чи одинарних дверей) вибирати нічого — поле вимкнене.

/**
 * @param {import('./app.js').App} app
 * @param {{ hinge?: string, doorCount?: number }} section секція проєкту
 * @param {{ hasDoors?: boolean, autoSingle?: boolean, hingeSide?: string }} doors секція з layout
 * @param {number} i номер секції з нуля
 */
export function openSectionSettings({ openModal, update }, section, { hasDoors, autoSingle, hingeSide }, i) {
  // чи будуть одинарні двері за вибраної кількості; вибір поза межами layout замінює, тому для поточного — факт
  const single = count => {
    if (count === String(section.doorCount ?? '')) return Boolean(hingeSide);
    return Boolean(hasDoors) && (count === '' ? Boolean(autoSingle) : count === '1');
  };
  const current = single(String(section.doorCount ?? ''));
  openModal({
    title: t('section.settings', { n: i + 1 }),
    body: `<div class="field-grid field-grid--single">
      <label class="field">${t('section.doorCount')}
        <select class="select" data-field="secDoorCount"${hasDoors ? '' : ' disabled'}>${doorCountOptions(section.doorCount)}</select>
      </label>
      <label class="field">${t('section.hinge')}
        <select class="select" data-field="secHinge"${current ? '' : ' disabled'}>${hingeOptions(section.hinge)}</select>
      </label>
    </div><p class="hint" data-hint="hinge"${current ? ' hidden' : ''}>${t('section.hingeSingleOnly')}</p>`,
    onOpen: body => {
      const hinge = body.querySelector('[data-field="secHinge"]');
      body.querySelector('[data-field="secDoorCount"]').addEventListener('change', e => {
        hinge.disabled = !single(e.target.value);
        body.querySelector('[data-hint="hinge"]').hidden = !hinge.disabled;
      });
    },
    onSave: body => {
      // вимкнене поле збережене значення не чіпає: двері можуть з'явитися знову
      const save = (field, key, parse) => {
        const select = body.querySelector(`[data-field="${field}"]`);
        if (select.disabled) return;
        if (select.value) section[key] = parse(select.value);
        else delete section[key];
      };
      save('secDoorCount', 'doorCount', Number);
      save('secHinge', 'hinge', String);
      update(false);
    },
  });
}
