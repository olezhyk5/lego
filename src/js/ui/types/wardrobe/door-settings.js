import { doorMode } from '../../../core/common/doors.js';
import { saveHingedStyle } from '../../hinged-style.js';
import { doorSettingsForm } from './templates.js';

// Розділ «Двері» попапу «Налаштування» (ui/settings.js): тип дверей (без / розсувні / розпашні),
// для розпашних — ще й їх тип (видимі / приховані боковини й кришка), також для дверей на окремих зонах.
// Розсувні втоплюють наповнення (core/types/wardrobe).

const hasZoneDoors = state => doorMode({ ...state, doors: 'none' }) === 'zones';

/**
 * @param {import('../../app.js').App} app
 * @returns {import('../../templates/settings.js').SettingsSection}
 */
export function doorSection({ store }) {
  const styled = doors => doors === 'hinged' || (doors === 'none' && hasZoneDoors(store.state));
  return {
    id: 'doors',
    titleKey: 'settings.doors',
    body: () => doorSettingsForm(store.state.doors, store.state.hingedStyle, hasZoneDoors(store.state)),
    onOpen: body => {
      body.addEventListener('change', e => {
        if (!e.target.matches('[data-field="doors"]')) return;
        body.querySelector('[data-hinged]').hidden = !styled(e.target.value);
      });
    },
    save: body => {
      const doors = body.querySelector('[data-field="doors"]:checked').value;
      // незмінений вибір поля в проєкт не додає
      if (doors !== (store.state.doors ?? 'none')) store.state.doors = doors;
      // для інших типів дверей вибір розпашних не чіпаємо
      if (styled(doors)) saveHingedStyle(store.state, body);
    },
  };
}
