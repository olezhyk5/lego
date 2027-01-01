import { t } from '../../../i18n/index.js';
import { shelvesFields } from '../../shelves-settings.js';
import { handleFields } from '../../drawers-settings.js';

// Попап зони пенала (шестерня в рядку зони): двері зони і, для «Полиць», кріплення полиць; у «Шухляд» — лише ручки.
// Немає поля door → власні двері.

const doorable = z => z?.type === 'shelves' || z?.type === 'empty';

// «Разом із зоною вище» — лише коли в зоні вище є двері
const canJoin = prev => doorable(prev) && prev.door !== 'none';

/**
 * @param {import('../../app.js').App} app
 * @param {any[]} zones зони пенала
 * @param {number} j зона, чию шестерню натиснуто
 */
export function openTallZoneSettings({ store, openModal, update }, zones, j) {
  const zone = zones[j];
  if (zone.type === 'drawers') {
    const handle = handleFields(zone, store.state);
    openModal({
      title: t('zone.drawersSettings'),
      body: handle.body,
      onSave: body => {
        handle.save(body);
        update(false);
      },
    });
    return;
  }
  const shelves = zone.type === 'shelves' ? shelvesFields(zone) : null;
  const join = canJoin(zones[j - 1]);
  const current = zone.door === 'up' && !join ? 'own' : (zone.door ?? 'own');
  const options = ['own', ...(join ? ['up'] : []), 'none']
    .map(v => `<option value="${v}"${v === current ? ' selected' : ''}>${t(`zoneDoor.${v}`)}</option>`)
    .join('');
  openModal({
    title: t(shelves ? 'zone.shelvesSettings' : 'zone.doorSettings'),
    body: `${shelves?.body ?? ''}<div class="field-grid field-grid--single">
      <label class="field">${t('zone.door')}
        <select class="select" data-field="zoneDoor">${options}</select>
      </label>
    </div>`,
    onSave: body => {
      shelves?.save(body);
      const value = body.querySelector('[data-field="zoneDoor"]').value;
      if (value === 'own') delete zone.door;
      else zone.door = value;
      // структура сайдбару не змінюється; update перераховує звіт і 3D та зберігає проєкт
      update(false);
    },
  });
}
