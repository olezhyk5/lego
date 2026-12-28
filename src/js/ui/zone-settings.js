import { t } from '../i18n/index.js';
import { ZONE_DOORS } from '../core/common/doors.js';

// Попап налаштувань зони (кнопка-шестерня в рядку зони): поля виду зони (полиці, штанга, шухляди) і двері зони.
// Двері зони діють, лише коли двері не задано для всього виробу (doors). Зона шухляд власних дверей не має (у неї — вибір фасадів).

/**
 * @typedef {{ body: string, save: (root: Element) => void }} ZoneFields поля виду зони в попапі
 * @typedef {{ titleKey: string, fields: (zone: any, state: any) => ZoneFields }} ZoneSettings
 */

// «Разом із зоною вище» — лише коли в зоні вище є двері
const canJoin = prev => Boolean(prev?.door) && prev.type !== 'drawers';

function doorField(zone, prev) {
  const current = zone.door === 'up' && !canJoin(prev) ? 'own' : (zone.door ?? '');
  const options = ['', ...ZONE_DOORS.filter(v => v !== 'up' || canJoin(prev))];
  return `<div class="field-grid field-grid--single">
    <label class="field">${t('zone.door')}
      <select class="select" data-field="zoneDoor">${options
        .map(v => `<option value="${v}"${v === current ? ' selected' : ''}>${t(`zoneDoor.${v || 'none'}`)}</option>`)
        .join('')}</select>
    </label>
  </div>`;
}

/**
 * @param {import('./app.js').App} app
 * @param {any[]} zones зони секції проєкту
 * @param {number} j зона, чию шестерню натиснуто
 * @param {ZoneSettings} [own] налаштування її виду
 */
export function openZoneSettings({ store, openModal, update }, zones, j, own) {
  const zone = zones[j];
  const fields = own?.fields(zone, store.state);
  const global = (store.state.doors ?? 'none') !== 'none';
  let door = '';
  if (zone.type !== 'drawers')
    door = global ? `<p class="hint">${t('zone.doorGlobal')}</p>` : doorField(zone, zones[j - 1]);
  openModal({
    title: t(own?.titleKey ?? 'zone.doorSettings'),
    body: (fields?.body ?? '') + door,
    onSave: body => {
      fields?.save(body);
      const value = body.querySelector('[data-field="zoneDoor"]')?.value;
      if (value) zone.door = value;
      else if (value === '') delete zone.door;
      // структура сайдбару не змінюється; update перераховує звіт і 3D та зберігає проєкт
      update(false);
    },
  });
}
