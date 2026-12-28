import { t } from '../i18n/index.js';

// Фасади зони шухляд у попапі зони (ui/zone-settings.js): вкладні (між боковинами) чи накладні, як двері.
// За розпашних дверей на весь виріб вони завжди накладні, за розсувних — завжди вкладні.

/**
 * @param {any} zone зона проєкту
 * @param {any} state проєкт
 * @returns {import('./zone-settings.js').ZoneFields}
 */
export function drawersFields(zone, state) {
  const forced = { hinged: 'zone.frontGlobal', sliding: 'zone.frontSliding' }[state.doors];
  if (forced) return { body: `<p class="hint">${t(forced)}</p>`, save: () => {} };
  const option = (v, on) => `<option value="${v}"${on ? ' selected' : ''}>${t(`drawerFront.${v}`)}</option>`;
  return {
    body: `<div class="field-grid field-grid--single">
    <label class="field">${t('zone.drawerFront')}
      <select class="select" data-field="zoneFront">${option('inset', !zone.overlay)}${option('overlay', !!zone.overlay)}</select>
    </label>
  </div>`,
    save: root => {
      if (root.querySelector('[data-field="zoneFront"]').value === 'overlay') zone.overlay = true;
      else delete zone.overlay;
    },
  };
}
