import { t } from '../i18n/index.js';
import { ZONE_DOORS } from '../core/common/doors.js';

// Попап налаштувань зони (кнопка-шестерня в рядку зони): поля виду зони (полиці, штанга, шухляди) і двері зони.
// Двері зони діють, лише коли двері не задано для всього виробу (doors). У зони шухляд поле дверей є лише з вкладними фасадами: шухляди тоді стоять за дверима.

/**
 * @typedef {{ body: string, save: (root: Element) => void }} ZoneFields поля виду зони в попапі
 * @typedef {{ titleKey: string, fields: (zone: any, state: any) => ZoneFields }} ZoneSettings
 */

// «Разом із зоною вище» — лише коли в зоні вище є двері
const canJoin = prev => Boolean(prev?.door) && !(prev.type === 'drawers' && prev.overlay);

function doorField(zone, prev) {
  const current = zone.door === 'up' && !canJoin(prev) ? 'own' : (zone.door ?? '');
  const options = ['', ...ZONE_DOORS.filter(v => v !== 'up' || canJoin(prev))];
  return `<div class="field-grid field-grid--single" data-door-field${zone.type === 'drawers' && zone.overlay ? ' hidden' : ''}>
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
  // у шухляд за дверима на весь виріб чи купе пояснення вже дає drawersFields
  let door = '';
  if (!global) door = doorField(zone, zones[j - 1]);
  else if (zone.type !== 'drawers') door = `<p class="hint">${t('zone.doorGlobal')}</p>`;
  openModal({
    title: t(own?.titleKey ?? 'zone.doorSettings'),
    body: (fields?.body ?? '') + door,
    // з накладними фасадами двері перед шухлядами не ставлять
    onOpen: body => {
      const front = body.querySelector('[data-field="zoneFront"]');
      const field = body.querySelector('[data-door-field]');
      front?.addEventListener('change', () => {
        if (field) field.hidden = front.value === 'overlay';
      });
    },
    onSave: body => {
      fields?.save(body);
      // прихований вибір дверей (накладні фасади) не застосовуємо
      const value = zone.type === 'drawers' && zone.overlay ? '' : body.querySelector('[data-field="zoneDoor"]')?.value;
      if (value) zone.door = value;
      else if (value === '') delete zone.door;
      // структура сайдбару не змінюється; update перераховує звіт і 3D та зберігає проєкт
      update(false);
    },
  });
}
