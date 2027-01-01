import { t } from '../i18n/index.js';
import { DRAWER_HANDLES, drawerHandleOf } from '../core/common/drawer-handles.js';

// Фасади зони шухляд у попапі зони (ui/zone-settings.js): вкладні (між боковинами) чи накладні, як двері.
// За розпашних дверей на весь виріб вони завжди накладні, за розсувних — завжди вкладні.

/**
 * @param {any} zone зона проєкту
 * @param {any} state проєкт
 * @returns {import('./zone-settings.js').ZoneFields}
 */
function frontFields(zone, state) {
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

// Ручки шухляд зони: «Як у налаштуваннях» поля handle не записує
/**
 * @param {any} zone зона проєкту
 * @param {any} state проєкт
 * @returns {import('./zone-settings.js').ZoneFields}
 */
export function handleFields(zone, state) {
  const common = t(`drawerHandle.${drawerHandleOf(state)}`);
  const option = (v, text) => `<option value="${v}"${v === (zone.handle ?? '') ? ' selected' : ''}>${text}</option>`;
  return {
    body: `<div class="field-grid field-grid--single">
    <label class="field">${t('zone.drawerHandle')}
      <select class="select" data-field="zoneHandle">${option('', t('drawerHandle.inherit', { value: common }))}${DRAWER_HANDLES.map(v => option(v, t(`drawerHandle.${v}`))).join('')}</select>
    </label>
  </div>`,
    save: root => {
      const value = root.querySelector('[data-field="zoneHandle"]').value;
      if (value) zone.handle = value;
      else delete zone.handle;
    },
  };
}

/**
 * @param {any} zone зона проєкту
 * @param {any} state проєкт
 * @returns {import('./zone-settings.js').ZoneFields}
 */
export function drawersFields(zone, state) {
  const front = frontFields(zone, state);
  const handle = handleFields(zone, state);
  return {
    body: front.body + handle.body,
    save: root => {
      front.save(root);
      handle.save(root);
    },
  };
}
