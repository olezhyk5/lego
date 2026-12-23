import { LEGS_MIN_H, LEGS_DEFAULT_H } from '../core/common/legs.js';
import { plinthSettingsForm } from './templates/settings.js';

// Розділ «Цоколь» попапу «Налаштування» (ui/settings.js) для типів з основою (шафа, стелаж):
// висота й регульовані опори — поля проєкту plinth і base.

const MAX_H = 200;

/**
 * @param {import('./app.js').App} app
 * @returns {import('./templates/settings.js').SettingsSection}
 */
export function plinthSection({ store }) {
  return {
    id: 'plinth',
    titleKey: 'settings.plinth',
    body: () => plinthSettingsForm(store.state.plinth, store.state.base === 'legs', MAX_H),
    onOpen: body => {
      // Ніжки нижчі за мінімум не вмикаємо: піднімаємо основу до типової висоти
      body.addEventListener('change', e => {
        if (!e.target.matches('[data-field="baseLegs"]') || !e.target.checked) return;
        const height = body.querySelector('[data-field="plinth"]');
        if (!(Number(height.value) >= LEGS_MIN_H)) height.value = LEGS_DEFAULT_H;
      });
    },
    save: body => {
      const s = store.state;
      const v = Number(body.querySelector('[data-field="plinth"]').value) || 0;
      s.plinth = Math.min(MAX_H, Math.max(0, v));
      // без галочки поля base немає (= цоколь), щоб проєкт збігався з пресетами без нього
      if (body.querySelector('[data-field="baseLegs"]').checked) s.base = 'legs';
      else if (s.base === 'legs') delete s.base;
    },
  };
}
