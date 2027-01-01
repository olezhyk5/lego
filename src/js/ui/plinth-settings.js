import { LEGS_MIN_H, LEGS_MAX_H } from '../core/common/legs.js';
import { DEFAULT_PLINTH_SETBACK, SPLIT_W } from '../config/constants.js';
import { isSplit } from '../core/common/split.js';
import { plinthSettingsForm } from './templates/settings.js';

// Розділ «Цоколь» попапу «Налаштування» (ui/settings.js) для типів з основою (шафа, стелаж):
// висота, втоплення й регульовані опори — поля проєкту plinth, plinthSetback і base.

const MAX_H = 200;
const MAX_SETBACK = 200;

/**
 * @param {import('./app.js').App} app
 * @returns {import('./templates/settings.js').SettingsSection}
 */
export function plinthSection({ store }) {
  return {
    id: 'plinth',
    titleKey: 'settings.plinth',
    body: () => {
      const { plinth, plinthSetback = DEFAULT_PLINTH_SETBACK, base } = store.state;
      const split = isSplit(store.state);
      return plinthSettingsForm(
        { height: plinth, setback: plinthSetback, legs: base === 'legs' || split, split: split ? SPLIT_W : null },
        { height: MAX_H, setback: MAX_SETBACK },
        { min: LEGS_MIN_H, max: LEGS_MAX_H },
      );
    },
    onOpen: body => {
      // Висота цоколя поза межами — опори недоступні й вимкнені; повернули в межі — повертаємо попередній вибір
      const height = body.querySelector('[data-field="plinth"]');
      const legs = body.querySelector('[data-field="baseLegs"]');
      // поділений виріб стоїть лише на ніжках: прапорець позначений і не змінюється, поле base не чіпаємо
      if (isSplit(store.state)) {
        legs.disabled = true;
        return;
      }
      let wanted = legs.checked;
      const sync = () => {
        const h = Number(height.value);
        const off = !(h >= LEGS_MIN_H && h <= LEGS_MAX_H);
        legs.disabled = off;
        legs.checked = !off && wanted;
        body.querySelector('[data-legs-hint]').hidden = !off;
      };
      legs.addEventListener('change', () => (wanted = legs.checked));
      height.addEventListener('input', sync);
      sync();
    },
    save: body => {
      const s = store.state;
      const v = Number(body.querySelector('[data-field="plinth"]').value) || 0;
      s.plinth = Math.min(MAX_H, Math.max(0, v));
      // порожнє поле й значення за замовчуванням не записуються
      const { value } = body.querySelector('[data-field="plinthSetback"]');
      const setback = value === '' ? DEFAULT_PLINTH_SETBACK : Math.min(MAX_SETBACK, Math.max(0, Number(value) || 0));
      if (setback === DEFAULT_PLINTH_SETBACK) delete s.plinthSetback;
      else s.plinthSetback = setback;
      // без галочки поля base немає (= цоколь), щоб проєкт збігався з пресетами без нього
      if (isSplit(s)) return;
      if (body.querySelector('[data-field="baseLegs"]').checked) s.base = 'legs';
      else if (s.base === 'legs') delete s.base;
    },
  };
}
